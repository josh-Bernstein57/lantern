import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import type { MediaSourceInfo } from '@jellyfin/sdk/lib/generated-client/models/media-source-info';
import type { MediaStream } from '@jellyfin/sdk/lib/generated-client/models/media-stream';

/** Kinds of item with a Lantern page. The rest (a song on its own, a music genre) keep the existing one. */
const LANTERN_PAGES: string[] = [
    BaseItemKind.Movie, BaseItemKind.Episode, BaseItemKind.Video, BaseItemKind.MusicVideo, BaseItemKind.Trailer,
    BaseItemKind.Series, BaseItemKind.Season, BaseItemKind.MusicAlbum, BaseItemKind.MusicArtist, BaseItemKind.Audio,
    BaseItemKind.Person, BaseItemKind.BoxSet, BaseItemKind.Playlist, BaseItemKind.Book, BaseItemKind.AudioBook,
    BaseItemKind.Photo, BaseItemKind.Program, BaseItemKind.TvChannel, BaseItemKind.Recording,
    BaseItemKind.LiveTvChannel, BaseItemKind.LiveTvProgram
];

/** Albums and artists get the music page. */
export function isMusicPage(item: BaseItemDto) {
    return item.Type === BaseItemKind.MusicAlbum || item.Type === BaseItemKind.MusicArtist;
}

const LIST_PAGES: string[] = [ BaseItemKind.Folder, BaseItemKind.PhotoAlbum, BaseItemKind.CollectionFolder, BaseItemKind.UserView ];

/** Folders open as a list of what's in them. */
export function isListPage(item: BaseItemDto) {
    return LIST_PAGES.includes(item.Type ?? '');
}

/**
 * The season to open a show on: the one asked for (a season's own link), else the one with the next episode to
 * watch, else the first real season (specials, season 0, only when there's nothing else).
 */
export function pickSeason(seasons: BaseItemDto[], requestedId?: string | null, nextEpisode?: BaseItemDto | null) {
    const byId = (id?: string | null) => (id ? seasons.find(season => season.Id === id) : undefined);
    return byId(requestedId)
        ?? byId(nextEpisode?.SeasonId)
        ?? seasons.find(season => season.IndexNumber !== 0)
        ?? seasons[0];
}

export function hasLanternDetails(item: BaseItemDto) {
    return Boolean(item.Type && LANTERN_PAGES.includes(item.Type));
}

/** The order the existing page lists tracks in: the file's own first, then forced, then the default. */
const flag = (value: boolean | null | undefined) => (value ? 1 : 0);

export function sortTracks(a: MediaStream, b: MediaStream) {
    return (flag(a.IsExternal) - flag(b.IsExternal))
        || (flag(b.IsForced) - flag(a.IsForced))
        || (flag(b.IsDefault) - flag(a.IsDefault))
        || ((a.Index ?? 0) - (b.Index ?? 0));
}

export function getTracks(source: MediaSourceInfo | undefined, type: 'Audio' | 'Subtitle') {
    return (source?.MediaStreams ?? []).filter(stream => stream.Type === type).sort(sortTracks);
}

/** What the user picked to play: a version, an audio track and subtitles (-1 is off). */
export interface TrackChoice {
    mediaSourceId?: string;
    audioStreamIndex?: number;
    subtitleStreamIndex?: number;
}

/** The server's defaults for a version, for when the user hasn't picked. */
export function getDefaultChoice(source: MediaSourceInfo | undefined): TrackChoice {
    return {
        mediaSourceId: source?.Id ?? undefined,
        audioStreamIndex: source?.DefaultAudioStreamIndex ?? undefined,
        subtitleStreamIndex: source?.DefaultSubtitleStreamIndex ?? -1
    };
}

const RESOLUTION = [
    { badge: '4K', width: 3800, height: 2000 },
    { badge: 'HD', width: 1200, height: 700 }
];

/** A film or episode in 4K, from the size in its list entry (lists don't carry the tracks). */
export function is4K({ Type, Width, Height }: BaseItemDto) {
    return (Type === BaseItemKind.Movie || Type === BaseItemKind.Episode) && ((Width ?? 0) >= RESOLUTION[0].width || (Height ?? 0) >= RESOLUTION[0].height);
}

/**
 * Short labels for the picture and sound of a version: 4K/HD, HDR or Dolby Vision, and 5.1, 7.1 or Atmos.
 * Standard definition and stereo go unsaid.
 */
export function getMediaBadges(source: MediaSourceInfo | undefined, audioStreamIndex?: number) {
    const streams = source?.MediaStreams ?? [];
    const video = streams.find(stream => stream.Type === 'Video');
    const audioIndex = audioStreamIndex ?? source?.DefaultAudioStreamIndex;
    const audio = streams.find(stream => stream.Type === 'Audio' && stream.Index === audioIndex)
        ?? streams.find(stream => stream.Type === 'Audio');
    const badges: string[] = [];

    if (video?.Width && video.Height) {
        const resolution = RESOLUTION.find(({ width, height }) => video.Width! >= width || video.Height! >= height);
        if (resolution) badges.push(resolution.badge);
    }

    const range = String(video?.VideoRangeType ?? '');
    if (range.startsWith('DOVI')) badges.push('Dolby Vision');
    else if (range === 'HDR10Plus') badges.push('HDR10+');
    else if (range.startsWith('HDR') || range === 'HLG' || video?.VideoRange === 'HDR') badges.push('HDR');

    const audioText = `${audio?.Profile ?? ''} ${audio?.DisplayTitle ?? ''}`;
    if (/atmos/i.test(audioText)) badges.push('Atmos');
    else if ((audio?.Channels ?? 0) >= 8) badges.push('7.1');
    else if ((audio?.Channels ?? 0) >= 6) badges.push('5.1');

    return badges;
}

/** The people to credit by role: the first few actors, and every director and writer. */
export function getCredits(item: BaseItemDto) {
    const people = item.People ?? [];
    const named = (type: string) => people.filter(person => person.Type === type && person.Name);
    return {
        cast: named('Actor'),
        guestStars: named('GuestStar'),
        directors: named('Director'),
        writers: named('Writer'),
        authors: named('Author')
    };
}
