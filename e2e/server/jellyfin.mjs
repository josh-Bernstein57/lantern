// Starts a throwaway Jellyfin server with the test library, already set up, serving the Lantern build in dist/.
// JELLYFIN_BIN: a Jellyfin server program. Without it, the official Docker image is used (as on GitHub).
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { makeChannels, makeGuide, makeMedia } from './media.mjs';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const PORT = Number(process.env.E2E_PORT ?? 8196);
export const BASE = `http://127.0.0.1:${PORT}`;
/** Accounts on the throwaway server only. */
export const USERS = JSON.parse(readFileSync(join(repo, 'e2e/server/users.json'), 'utf8'));

const data = resolve(process.env.E2E_DATA ?? join(repo, 'e2e/.data'));
const web = resolve(process.env.E2E_WEB ?? join(repo, 'dist'));
const media = join(data, 'media');
/** The unpacked Lantern plugin to install, if it's to be tested: see playwright.plugin.config.ts. */
const plugin = process.env.E2E_PLUGIN && resolve(process.env.E2E_PLUGIN);
/** This computer, as the server sees it. */
export const HOST = process.env.JELLYFIN_BIN ? '127.0.0.1' : 'host.docker.internal';
const CONTAINER = `lantern-e2e-${PORT}`;
const IMAGE = process.env.JELLYFIN_IMAGE ?? 'jellyfin/jellyfin:12';

const client = 'MediaBrowser Client="Lantern tests", Device="Setup", DeviceId="lantern-e2e-setup", Version="1"';
const sleep = ms => new Promise(done => setTimeout(done, ms));

export const api = async (path, { method = 'GET', body, token } = {}) => {
    const response = await fetch(`${BASE}${path}`, {
        method,
        headers: {
            Authorization: token ? `${client}, Token="${token}"` : client,
            ...(body === undefined ? {} : { 'Content-Type': 'application/json' })
        },
        body: body === undefined ? undefined : JSON.stringify(body)
    });
    const text = await response.text();
    if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${text.slice(0, 300)}`);
    return text && response.headers.get('content-type')?.includes('json') ? JSON.parse(text) : undefined;
};

export const signIn = user => api('/Users/AuthenticateByName', { method: 'POST', body: { Username: user.name, Pw: user.password } });

const until = async (what, seconds, check) => {
    for (let i = 0; i < seconds * 2; i++) {
        try {
            const result = await check();
            if (result) return result;
        } catch { /* not ready yet */ }
        await sleep(500);
    }
    throw new Error(`Gave up waiting for ${what}`);
};

const launch = () => {
    if (process.env.JELLYFIN_BIN) {
        const log = openSync(join(data, 'server.log'), 'a');
        const config = join(data, 'config');
        mkdirSync(config, { recursive: true });
        // The port is only configurable by file before the first start
        const network = join(config, 'network.xml');
        if (!existsSync(network)) {
            writeFileSync(network, `<?xml version="1.0" encoding="utf-8"?><NetworkConfiguration><InternalHttpPort>${PORT}</InternalHttpPort>`
                + `<PublicHttpPort>${PORT}</PublicHttpPort><AutoDiscovery>false</AutoDiscovery></NetworkConfiguration>`);
        }
        if (plugin) cpSync(plugin, join(data, 'server/plugins/Lantern'), { recursive: true });
        const child = spawn(process.env.JELLYFIN_BIN, [ '--datadir', join(data, 'server'), '--configdir', config,
            '--cachedir', join(data, 'cache'), '--logdir', join(data, 'log'), '--webdir', web,
            '--ffmpeg', process.env.FFMPEG ?? '/usr/bin/ffmpeg' ], { detached: true, stdio: [ 'ignore', log, log ] });
        child.unref();
        writeFileSync(join(data, 'pid'), String(child.pid));
        return media;
    }
    spawnSync('docker', [ 'rm', '-f', CONTAINER ]);
    const run = spawnSync('docker', [ 'run', '-d', '--name', CONTAINER, '-p', `127.0.0.1:${PORT}:8096`,
        '--add-host', `${HOST}:host-gateway`, ...(plugin ? [ '-v', `${plugin}:/config/plugins/Lantern` ] : []),
        '-v', `${web}:/lantern:ro`, '-v', `${media}:/media:ro`, '-e', 'JELLYFIN_WEB_DIR=/lantern', IMAGE ], { stdio: 'inherit' });
    if (run.status !== 0) throw new Error('docker run failed');
    return '/media';
};

export const stop = () => {
    const pid = join(data, 'pid');
    if (existsSync(pid)) {
        try {
            process.kill(Number(readFileSync(pid, 'utf8')));
        } catch { /* already gone */ }
        rmSync(pid);
    } else if (!process.env.JELLYFIN_BIN) {
        spawnSync('docker', [ 'rm', '-f', CONTAINER ]);
    }
};

const LIBRARIES = [
    { name: 'Films', type: 'movies', folder: 'movies' },
    { name: 'Shows', type: 'tvshows', folder: 'shows' },
    { name: 'Music', type: 'music', folder: 'music' },
    { name: 'Books', type: 'books', folder: 'books' },
    { name: 'Photos', type: 'homevideos', folder: 'photos' }
];

/** A collection and a playlist, which only exist on the server. */
const makeLists = async token => {
    const { Id: userId } = await api('/Users/Me', { token });
    const ids = async (names, type) => {
        const { Items } = await api(`/Items?userId=${userId}&recursive=true&includeItemTypes=${type}`, { token });
        return names.map(name => Items.find(item => item.Name === name).Id);
    };
    const films = await ids([ 'Harbour Lights', 'Paper Boats' ], 'Movie');
    const shows = await ids([ 'Lighthouse Keepers' ], 'Series');
    await api(`/Collections?name=Lighthouses&ids=${[ ...films, ...shows ].join(',')}`, { method: 'POST', token });
    await api('/Playlists', { method: 'POST', token, body: { Name: 'Evening tunes', UserId: userId, MediaType: 'Audio', Ids: await ids([ 'Flood', 'Ebb', 'Slack' ], 'Audio') } });
};

/** Has the server read the channels and the guide again: the guide is written anew at every start. */
const refreshGuide = async () => {
    const token = (await signIn(USERS[0])).AccessToken;
    const { Id } = (await api('/ScheduledTasks', { token })).find(task => task.Key === 'RefreshGuide');
    await api(`/ScheduledTasks/Running/${Id}`, { method: 'POST', token });
    await until('the TV guide', 120, async () => {
        const channels = await api('/LiveTv/Channels', { token });
        const programs = await api('/LiveTv/Programs?isAiring=true', { token });
        return channels.Items.length === 3 && programs.Items.length === 3;
    });
};

const setUp = async folder => {
    const [ admin, ...others ] = USERS;
    await api('/Startup/Configuration', { method: 'POST', body: { UICulture: 'en-US', MetadataCountryCode: 'US', PreferredMetadataLanguage: 'en' } });
    await api('/Startup/User');
    await api('/Startup/User', { method: 'POST', body: { Name: admin.name, Password: admin.password } });
    await api('/Startup/RemoteAccess', { method: 'POST', body: { EnableRemoteAccess: true, EnableAutomaticPortMapping: false } });
    await api('/Startup/Complete', { method: 'POST' });

    const token = (await signIn(admin)).AccessToken;
    for (const user of others) {
        const { Id } = await api('/Users/New', { method: 'POST', token, body: { Name: user.name, Password: user.password } });
        const { Policy } = await api(`/Users/${Id}`, { token });
        await api(`/Users/${Id}/Policy`, { method: 'POST', token, body: { ...Policy, IsHidden: false, EnableRemoteControlOfOtherUsers: true, EnableSharedDeviceControl: true } });
    }

    // The clips are short: let them be resumed and marked as watched like full-length ones
    // Not on from the start, even for an administrator
    const { Id: adminId, Policy: adminPolicy } = await api('/Users/Me', { token });
    await api(`/Users/${adminId}/Policy`, { method: 'POST', token, body: { ...adminPolicy, EnableLiveTvManagement: true } });

    const configuration = await api('/System/Configuration', { token });
    await api('/System/Configuration', { method: 'POST', token, body: { ...configuration, MinResumeDurationSeconds: 10, ServerName: 'Lantern test server' } });

    for (const { name, type, folder: sub } of LIBRARIES) {
        const hasVideos = type === 'movies' || type === 'tvshows';
        const query = new URLSearchParams({ name, collectionType: type, refreshLibrary: 'false' });
        await api(`/Library/VirtualFolders?${query}`, { method: 'POST', token, body: { LibraryOptions: {
            Enabled: true,
            PathInfos: [ { Path: `${folder}/${sub}` } ],
            EnableInternetProviders: false,
            EnablePhotos: true,
            // Docker gets the media read-only
            SaveSubtitlesWithMedia: false,
            EnableChapterImageExtraction: hasVideos,
            ExtractChapterImagesDuringLibraryScan: hasVideos,
            EnableTrickplayImageExtraction: type === 'movies',
            ExtractTrickplayImagesDuringLibraryScan: type === 'movies',
            TypeOptions: [ 'Movie', 'Series', 'Season', 'Episode', 'MusicArtist', 'MusicAlbum', 'Audio', 'Person' ]
                .map(Type => ({ Type, MetadataFetchers: [], ImageFetchers: [] }))
        } } });
    }
    await api('/Library/Refresh', { method: 'POST', token });
    await until('the library scan', 300, async () => {
        const tasks = await api('/ScheduledTasks', { token });
        const counts = await api('/Items/Counts', { token });
        return tasks.every(task => task.State === 'Idle')
            && counts.MovieCount === 3 && counts.SeriesCount === 2 && counts.EpisodeCount === 8 && counts.SongCount === 3 && counts.BookCount === 2;
    });

    await makeLists(token);
    const { Items: [ clip ] } = await api('/Items?recursive=true&includeItemTypes=Movie&searchTerm=Paper', { token });
    const innerPort = process.env.JELLYFIN_BIN ? PORT : 8096;
    makeChannels(media, `http://127.0.0.1:${innerPort}/Videos/${clip.Id}/stream?static=true`);
    await api('/LiveTv/TunerHosts', { method: 'POST', token, body: { Type: 'm3u', Url: `${folder}/livetv/channels.m3u`, FriendlyName: 'Test channels' } });
    await api('/LiveTv/ListingProviders?validateListings=false', { method: 'POST', token, body: { Type: 'xmltv', Path: `${folder}/livetv/guide.xml`, EnableAllTuners: true } });
};

/** Starts the server; the first time (or with `fresh`) also sets it up. */
export const start = async ({ fresh = false } = {}) => {
    if (!existsSync(join(web, 'index.html'))) throw new Error(`No Lantern build in ${web}: run "npm run build:production" first`);
    stop();
    if (fresh) for (const part of [ 'server', 'config', 'cache', 'log' ]) rmSync(join(data, part), { recursive: true, force: true });
    mkdirSync(data, { recursive: true });
    makeMedia(media);
    makeGuide(media);
    const folder = launch();
    const info = await until('the server to start', 120, async () => {
        await api('/Users/Public'); // the start-up page answers System/Info/Public before the server is ready
        return api('/System/Info/Public');
    });
    if (!info.StartupWizardCompleted) await setUp(folder);
    await refreshGuide();
    return info;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    if (process.argv[2] === 'stop') {
        stop();
    } else {
        const info = await start({ fresh: process.argv.includes('--fresh') });
        console.log(`Jellyfin ${info.Version} with Lantern: ${BASE}/web/`);
    }
}
