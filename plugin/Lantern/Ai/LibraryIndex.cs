using System.Numerics;
using System.Security.Cryptography;
using System.Text;
using Jellyfin.Data.Enums;
using MediaBrowser.Controller.Entities;
using MediaBrowser.Controller.Library;
using Microsoft.Extensions.Logging;
using User = Jellyfin.Database.Implementations.Entities.User;

namespace Jellyfin.Plugin.Lantern.Ai;

/// <summary>What the library's films and shows are about, to search by description.</summary>
public class LibraryIndex : IDisposable
{
    private const int FormatVersion = 2;
    private const int BatchSize = 16;
    private const int MaxTextLength = 2000;

    /// <summary>
    /// How far a match stands out: from 0, like the library's middle title, to 1, the same text. Scores as such differ
    /// per model. Measured with nomic-embed-text and embeddinggemma: what fits is at 0.27 or more, what doesn't at 0.23 or less.
    /// </summary>
    private const float MinDistinction = 0.25f;

    /// <summary>With fewer titles the middle one says little.</summary>
    private const int MinTitles = 5;

    private readonly ILibraryManager _library;
    private readonly AiClient _ai;
    private readonly ILogger<LibraryIndex> _logger;
    private readonly SemaphoreSlim _updating = new(1, 1);
    private volatile Dictionary<Guid, Entry>? _entries;

    /// <summary>Initializes a new instance of the <see cref="LibraryIndex"/> class.</summary>
    /// <param name="library">The library.</param>
    /// <param name="ai">The AI servers.</param>
    /// <param name="logger">The log.</param>
    public LibraryIndex(ILibraryManager library, AiClient ai, ILogger<LibraryIndex> logger)
    {
        _library = library;
        _ai = ai;
        _logger = logger;
    }

    private static string FilePath => Path.Combine(Plugin.Instance!.DataFolderPath, "descriptions.bin");

    private Dictionary<Guid, Entry> Entries => _entries ??= Read();

    /// <summary>Finds the titles a description fits best, among those someone may see.</summary>
    /// <param name="description">The description.</param>
    /// <param name="user">Who is searching.</param>
    /// <param name="limit">How many to find at most.</param>
    /// <param name="cancellationToken">Stops the search.</param>
    /// <returns>Their ids, the best first.</returns>
    public async Task<IReadOnlyList<Guid>> SearchAsync(string description, User user, int limit, CancellationToken cancellationToken)
    {
        if (Entries.Count == 0)
        {
            return [];
        }

        var query = (await _ai.EmbedAsync([description], true, cancellationToken).ConfigureAwait(false))[0];
        var scores = Entries
            .Where(entry => entry.Value.Vector.Length == query.Length)
            .Select(entry => (Id: entry.Key, Score: Dot(entry.Value.Vector, query)))
            .OrderByDescending(match => match.Score)
            .ToList();
        var middle = scores.Count < MinTitles ? 0 : scores[scores.Count / 2].Score;

        var found = new List<Guid>();
        foreach (var (id, score) in scores)
        {
            if (found.Count == limit || score - middle < MinDistinction * (1 - middle))
            {
                break;
            }

            if (_library.GetItemById(id)?.IsVisibleStandalone(user) == true)
            {
                found.Add(id);
            }
        }

        return found;
    }

    /// <summary>Takes in titles that are new or have changed, and drops those that are gone.</summary>
    /// <param name="progress">How far it is.</param>
    /// <param name="cancellationToken">Stops the work; what's done is kept.</param>
    /// <returns>A task.</returns>
    public async Task UpdateAsync(IProgress<double> progress, CancellationToken cancellationToken)
    {
        await _updating.WaitAsync(cancellationToken).ConfigureAwait(false);
        try
        {
            var items = _library.GetItemList(new InternalItemsQuery
            {
                IncludeItemTypes = [BaseItemKind.Movie, BaseItemKind.Series],
                Recursive = true,
                IsVirtualItem = false
            });
            var model = Plugin.Config.EmbeddingModel;
            var next = new Dictionary<Guid, Entry>();
            var changed = new List<(Guid Id, string Text, string Hash)>();
            foreach (var item in items)
            {
                var text = Describe(item);
                var hash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(model + "\n" + text)));
                if (Entries.TryGetValue(item.Id, out var known) && known.Hash == hash)
                {
                    next[item.Id] = known;
                }
                else
                {
                    changed.Add((item.Id, text, hash));
                }
            }

            var done = 0;
            try
            {
                foreach (var batch in changed.Chunk(BatchSize))
                {
                    var vectors = await _ai.EmbedAsync(batch.Select(item => item.Text).ToList(), false, cancellationToken).ConfigureAwait(false);
                    for (var i = 0; i < batch.Length; i++)
                    {
                        next[batch[i].Id] = new Entry(batch[i].Hash, vectors[i]);
                    }

                    done += batch.Length;
                    progress.Report(100.0 * done / changed.Count);
                }
            }
            finally
            {
                Write(next);
                _entries = next;
                _logger.LogInformation("Descriptions of {Done} of {Changed} new or changed titles taken in; {Total} in all", done, changed.Count, next.Count);
            }
        }
        finally
        {
            _updating.Release();
        }
    }

    /// <inheritdoc />
    public void Dispose()
    {
        _updating.Dispose();
        GC.SuppressFinalize(this);
    }

    private static float Dot(float[] a, float[] b)
    {
        var sum = 0f;
        var i = 0;
        for (; i <= a.Length - Vector<float>.Count; i += Vector<float>.Count)
        {
            sum += Vector.Dot(new Vector<float>(a, i), new Vector<float>(b, i));
        }

        for (; i < a.Length; i++)
        {
            sum += a[i] * b[i];
        }

        return sum;
    }

    private static string Describe(BaseItem item)
    {
        var text = new StringBuilder(item.Name);
        if (item.ProductionYear is not null)
        {
            text.Append(" (").Append(item.ProductionYear).Append(')');
        }

        text.Append(item is MediaBrowser.Controller.Entities.TV.Series ? ". TV show. " : ". Film. ");
        text.AppendJoin(", ", item.Genres).Append(". ").Append(item.Tagline).Append(' ').Append(item.Overview).Append(' ').AppendJoin(", ", item.Tags);
        return text.Length > MaxTextLength ? text.ToString(0, MaxTextLength) : text.ToString();
    }

    private static void Write(Dictionary<Guid, Entry> entries)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(FilePath)!);
        var temporary = FilePath + ".new";
        using (var writer = new BinaryWriter(File.Create(temporary)))
        {
            writer.Write(FormatVersion);
            writer.Write(entries.Count);
            foreach (var (id, entry) in entries)
            {
                writer.Write(id.ToByteArray());
                writer.Write(entry.Hash);
                writer.Write(entry.Vector.Length);
                foreach (var value in entry.Vector)
                {
                    writer.Write(value);
                }
            }
        }

        File.Move(temporary, FilePath, true);
    }

    private Dictionary<Guid, Entry> Read()
    {
        var entries = new Dictionary<Guid, Entry>();
        if (!File.Exists(FilePath))
        {
            return entries;
        }

        try
        {
            using var reader = new BinaryReader(File.OpenRead(FilePath));
            if (reader.ReadInt32() != FormatVersion)
            {
                return entries;
            }

            for (var left = reader.ReadInt32(); left > 0; left--)
            {
                var id = new Guid(reader.ReadBytes(16));
                var hash = reader.ReadString();
                var vector = new float[reader.ReadInt32()];
                for (var i = 0; i < vector.Length; i++)
                {
                    vector[i] = reader.ReadSingle();
                }

                entries[id] = new Entry(hash, vector);
            }
        }
        catch (Exception e) when (e is IOException or ArgumentException or OverflowException)
        {
            _logger.LogWarning(e, "The stored descriptions can't be read; they'll be made again");
            entries.Clear();
        }

        return entries;
    }

    private sealed record Entry(string Hash, float[] Vector);
}
