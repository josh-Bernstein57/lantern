// Generates the test library: small clips made by ffmpeg, so there is nothing to download or license.
// Between them they cover what the public demo server lacks: chapters, several audio and subtitle
// tracks, HDR, surround sound, multi-season and single-season shows, synced and plain lyrics.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const VERSION = '3';

const ffmpeg = args => execFileSync('ffmpeg', [ '-v', 'error', '-y', ...args ], { stdio: [ 'ignore', 'inherit', 'inherit' ] });

const write = (path, text) => {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
};

const image = (path, size, from, to) => {
    mkdirSync(dirname(path), { recursive: true });
    ffmpeg([ '-f', 'lavfi', '-i', `gradients=s=${size}:c0=${from}:c1=${to}:n=2:seed=7:d=1`, '-frames:v', '1', path ]);
};

const timestamp = seconds => new Date(seconds * 1000).toISOString().slice(11, 23).replace('.', ',');

const subtitles = (language, length) => Array.from({ length: Math.floor(length / 5) }, (_, i) =>
    `${i + 1}\n${timestamp(i * 5)} --> ${timestamp(i * 5 + 4)}\n${language} line ${i + 1}\n`).join('\n');

const chapterFile = (names, length) => ';FFMETADATA1\n' + names.map((name, i) => [
    '[CHAPTER]',
    'TIMEBASE=1/1000',
    `START=${Math.round(i * length / names.length) * 1000}`,
    `END=${Math.round((i + 1) * length / names.length) * 1000}`,
    `title=${name}`
].join('\n')).join('\n') + '\n';

/** One video file. `audio` and `subs` are language codes, one track each. */
const video = (path, { length, size = '640x360', rate = 10, audio = [ 'eng' ], subs = [], chapters = [], hdr = false, surround = false }) => {
    mkdirSync(dirname(path), { recursive: true });
    const work = `${path}.work`;
    mkdirSync(work, { recursive: true });

    const inputs = [ '-f', 'lavfi', '-i', `testsrc2=s=${size}:r=${rate}:d=${length}` ];
    const maps = [ '-map', '0:v' ];
    const meta = [];
    let input = 1;

    audio.forEach((language, i) => {
        inputs.push('-f', 'lavfi', '-i', `sine=f=${220 * (i + 1)}:r=48000:d=${length}`);
        maps.push('-map', `${input++}:a`);
        meta.push(`-metadata:s:a:${i}`, `language=${language}`);
    });
    subs.forEach((language, i) => {
        const file = join(work, `${language}.srt`);
        writeFileSync(file, subtitles(language, length));
        inputs.push('-i', file);
        maps.push('-map', `${input++}:s`);
        meta.push(`-metadata:s:s:${i}`, `language=${language}`, `-disposition:s:${i}`, '0');
    });
    if (chapters.length) {
        const file = join(work, 'chapters.txt');
        writeFileSync(file, chapterFile(chapters, length));
        inputs.push('-i', file);
        meta.push('-map_metadata', `${input}`, '-map_chapters', `${input}`);
    }

    const codec = hdr ?
        [ '-c:v', 'libx265', '-preset', 'ultrafast', '-crf', '35', '-pix_fmt', 'yuv420p10le',
            '-color_primaries', 'bt2020', '-color_trc', 'smpte2084', '-colorspace', 'bt2020nc',
            '-x265-params', 'log-level=error:hdr10=1:repeat-headers=1:colorprim=bt2020:transfer=smpte2084:colormatrix=bt2020nc:master-display=G(13250,34500)B(7500,3000)R(34000,16000)WP(15635,16450)L(10000000,1):max-cll=1000,400' ] :
        [ '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '32', '-pix_fmt', 'yuv420p', '-g', String(rate * 2) ];
    const sound = surround ? [ '-c:a', 'eac3', '-ac', '6', '-b:a', '384k' ] : [ '-c:a', 'aac', '-ac', '2', '-b:a', '64k' ];

    ffmpeg([ ...inputs, ...maps, ...codec, ...sound, ...(subs.length ? [ '-c:s', 'srt' ] : []), ...meta, path ]);
    rmSync(work, { recursive: true });
};

const tags = (name, values) => (values ?? []).map(value => `<${name}>${value}</${name}>`).join('');
const actors = names => names.map(name => `<actor><name>${name}</name><role>Themself</role></actor>`).join('');

const CAST = [ 'Ada Quill', 'Ben Marlow' ];

const movie = (root, { title, year, genres, tag, plot, colours, ...options }) => {
    const folder = join(root, 'movies', `${title} (${year})`);
    video(join(folder, `${title} (${year}).mkv`), options);
    image(join(folder, 'poster.jpg'), '400x600', ...colours);
    image(join(folder, 'backdrop.jpg'), '1280x720', ...colours);
    write(join(folder, 'movie.nfo'), `<?xml version="1.0" encoding="utf-8"?><movie><title>${title}</title><year>${year}</year>`
        + `<premiered>${year}-03-01</premiered><plot>${plot}</plot><mpaa>PG</mpaa><rating>7.4</rating>`
        + `${tags('genre', genres)}${tags('tag', tag)}${tags('studio', [ 'Test Pictures' ])}${actors(CAST)}</movie>`);
};

const show = (root, { title, year, seasons, colours }) => {
    const folder = join(root, 'shows', `${title} (${year})`);
    image(join(folder, 'poster.jpg'), '400x600', ...colours);
    image(join(folder, 'backdrop.jpg'), '1280x720', ...colours);
    write(join(folder, 'tvshow.nfo'), `<?xml version="1.0" encoding="utf-8"?><tvshow><title>${title}</title><year>${year}</year>`
        + `<premiered>${year}-03-01</premiered><plot>${title}, a show made for tests.</plot>${tags('genre', [ 'Drama' ])}${actors(CAST)}</tvshow>`);
    for (const [ season, count ] of Object.entries(seasons)) {
        for (let episode = 1; episode <= count; episode++) {
            const code = `S${season.padStart(2, '0')}E${String(episode).padStart(2, '0')}`;
            const base = join(folder, `Season ${season.padStart(2, '0')}`, `${title} ${code}`);
            video(`${base}.mkv`, { length: 620, rate: 5, subs: [ 'eng' ], chapters: [ 'Opening', 'Story', 'Credits' ] });
            image(`${base}-thumb.jpg`, '640x360', ...colours);
            write(`${base}.nfo`, `<?xml version="1.0" encoding="utf-8"?><episodedetails><title>Episode ${code}</title>`
                + `<season>${season}</season><episode>${episode}</episode><plot>What happens in ${code}.</plot></episodedetails>`);
        }
    }
};

const album = (root, { artist, title, year, tracks, colours }) => {
    const folder = join(root, 'music', artist, title);
    image(join(folder, 'cover.jpg'), '600x600', ...colours);
    tracks.forEach(({ name, lyrics }, i) => {
        const base = join(folder, `0${i + 1} - ${name}`);
        ffmpeg([ '-f', 'lavfi', '-i', `sine=f=${330 + i * 60}:d=45`, '-c:a', 'libmp3lame', '-b:a', '64k',
            '-metadata', `title=${name}`, '-metadata', `artist=${artist}`, '-metadata', `album_artist=${artist}`,
            '-metadata', `album=${title}`, '-metadata', `date=${year}`, '-metadata', `track=${i + 1}`, `${base}.mp3` ]);
        if (lyrics) write(`${base}.${lyrics.synced ? 'lrc' : 'txt'}`, lyrics.text);
    });
};

const container = '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">'
    + '<rootfiles><rootfile full-path="content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>';

const page = (title, text) => `<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>${title}</title></head>`
    + `<body><h1>${title}</h1><p>${text}</p></body></html>`;

const book = (root, { author, title, year, plot, chapters, colours }) => {
    const folder = join(root, 'books', author, title);
    const work = join(folder, 'work');
    write(join(work, 'mimetype'), 'application/epub+zip');
    write(join(work, 'META-INF/container.xml'), container);
    chapters.forEach((name, i) => {
        write(join(work, `chapter${i}.xhtml`), page(name, `${title}, ${name}. `.repeat(80)));
    });
    const points = chapters.map((name, i) => `<navPoint id="n${i}" playOrder="${i + 1}"><navLabel><text>${name}</text></navLabel><content src="chapter${i}.xhtml"/></navPoint>`);
    const parts = chapters.map((_, i) => `<item id="c${i}" href="chapter${i}.xhtml" media-type="application/xhtml+xml"/>`);
    const spine = chapters.map((_, i) => `<itemref idref="c${i}"/>`);
    write(join(work, 'toc.ncx'), '<?xml version="1.0"?><ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><head/>'
        + `<docTitle><text>${title}</text></docTitle><navMap>${points.join('')}</navMap></ncx>`);
    write(join(work, 'content.opf'), '<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="2.0" unique-identifier="id">'
        + '<metadata xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:opf="http://www.idpf.org/2007/opf">'
        + `<dc:identifier id="id">${title}</dc:identifier><dc:title>${title}</dc:title><dc:language>en</dc:language>`
        + `<dc:creator opf:role="aut">${author}</dc:creator><dc:date>${year}-03-01</dc:date><dc:description>${plot}</dc:description></metadata>`
        + `<manifest><item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>${parts.join('')}</manifest>`
        + `<spine toc="ncx">${spine.join('')}</spine></package>`);
    // The type goes first and uncompressed, as readers expect
    const file = join('..', `${title}.epub`);
    execFileSync('zip', [ '-q', '-X', '-0', file, 'mimetype' ], { cwd: work });
    execFileSync('zip', [ '-q', '-X', '-r', file, '.', '-x', 'mimetype' ], { cwd: work });
    rmSync(work, { recursive: true });
    image(join(folder, 'cover.jpg'), '400x600', ...colours);
};

const CHANNELS = [ 'Harbour One', 'Harbour Two', 'Harbour News' ];
const HOUR = 60 * 60 * 1000;

const xmltvTime = time => new Date(time).toISOString().replace(/[-:T]/g, '').slice(0, 14) + ' +0000';

/** What's on: the same programmes around the clock, from this morning on, so there's always something on now. */
const PROGRAMMES = [
    { title: 'Harbour Report', hours: 0.5, category: 'news' },
    { title: 'Tide Tables', hours: 1, category: 'series', episode: true },
    { title: 'The Long Pier', hours: 1.5, category: 'movie' },
    { title: 'Regatta', hours: 1, category: 'sports' }
];

/** Writes the guide for the two days around now. The server reads it again at every start. */
export function makeGuide(root) {
    const from = Math.floor(Date.now() / HOUR) * HOUR - 6 * HOUR;
    let entries = '';
    CHANNELS.forEach((_, channel) => {
        let time = from;
        let i = channel;
        while (time < from + 54 * HOUR) {
            const { title, hours, category, episode } = PROGRAMMES[i % PROGRAMMES.length];
            const end = time + hours * HOUR;
            entries += `<programme start="${xmltvTime(time)}" stop="${xmltvTime(end)}" channel="c${channel + 1}"><title>${title}</title>`
                + (episode ? `<sub-title>Tide ${i + 1}</sub-title>` : '') + `<desc>${title}, made for tests.</desc><category>${category}</category>`
                + (episode ? `<episode-num system="onscreen">S01E${i + 1}</episode-num>` : '') + '</programme>';
            time = end;
            i++;
        }
    });
    const channels = CHANNELS.map((name, i) => `<channel id="c${i + 1}"><display-name>${name}</display-name></channel>`).join('');
    write(join(root, 'livetv/guide.xml'), `<?xml version="1.0" encoding="utf-8"?><tv>${channels}${entries}</tv>`);
}

/** The channels, all showing the same clip. The server only takes channels from the web, so `url` is one it serves, with a number to tell them apart. */
export function makeChannels(root, url) {
    write(join(root, 'livetv/channels.m3u'), '#EXTM3U\n' + CHANNELS.map((name, i) =>
        `#EXTINF:-1 tvg-id="c${i + 1}" tvg-chno="${i + 1}",${name}\n${url}&channel=${i + 1}\n`).join(''));
}

/** Makes the library in `root`, or leaves it alone if this version is already there. */
export function makeMedia(root) {
    const stamp = join(root, `.version-${VERSION}`);
    if (existsSync(stamp)) return;
    rmSync(root, { recursive: true, force: true });

    movie(root, { title: 'Harbour Lights', year: 2021, genres: [ 'Drama', 'Mystery' ], tag: [ 'lighthouse' ],
        plot: 'A keeper finds a second light on the water.', colours: [ '0x0b3d5c', '0xe0a030' ],
        length: 600, audio: [ 'eng', 'fre' ], subs: [ 'eng', 'fre' ], chapters: [ 'Arrival', 'The light', 'Storm', 'Morning' ] });
    movie(root, { title: 'Night Signal', year: 2023, genres: [ 'Science Fiction' ], tag: [ 'space' ],
        plot: 'A 4K HDR film with surround sound.', colours: [ '0x1a0f3c', '0xc03050' ],
        length: 20, size: '3840x2160', rate: 5, hdr: true, surround: true });
    movie(root, { title: 'Paper Boats', year: 2019, genres: [ 'Family' ], tag: [ 'lighthouse' ],
        plot: 'A short, plain film.', colours: [ '0x2c7a4b', '0xf0e6c0' ], length: 90 });

    show(root, { title: 'Lighthouse Keepers', year: 2020, seasons: { 0: 1, 1: 3, 2: 2 }, colours: [ '0x204060', '0x90b0c0' ] });
    show(root, { title: 'Short Tide', year: 2022, seasons: { 1: 2 }, colours: [ '0x703010', '0xf0b080' ] });

    album(root, { artist: 'The Buoys', title: 'Low Water', year: 2018, colours: [ '0x103030', '0x40c0b0' ], tracks: [
        { name: 'Ebb', lyrics: { synced: true, text: '[00:00.00]First line\n[00:10.00]Second line\n[00:20.00]Third line\n' } },
        { name: 'Slack', lyrics: { synced: false, text: 'Plain first line\nPlain second line\n' } },
        { name: 'Flood' }
    ] });

    book(root, { author: 'Cora Finch', title: 'The Salt Road', year: 2015, plot: 'A walk along the coast.',
        chapters: [ 'Setting out', 'The marsh', 'Home' ], colours: [ '0x502030', '0xe0b0a0' ] });
    book(root, { author: 'Cora Finch', title: 'Low Lanterns', year: 2017, plot: 'Letters from a lighthouse.',
        chapters: [ 'First letter', 'Last letter' ], colours: [ '0x203050', '0xa0b0e0' ] });

    [ [ 'Pier', '0x204060', '0xf0c080' ], [ 'Gulls', '0x406080', '0xf0f0f0' ], [ 'Dusk', '0x301040', '0xf08040' ] ].forEach(([ name, ...colours ]) => {
        image(join(root, 'photos', 'Summer', `${name}.jpg`), '1600x1000', ...colours);
    });

    writeFileSync(stamp, '');
}
