import { test as base, expect, type BrowserContext, type Page } from '@playwright/test';

import { BASE, USERS, api } from './server/jellyfin.mjs';

export interface LanternOptions {
    layout: 'desktop' | 'mobile' | 'tv'
}

interface Session {
    token: string
    userId: string
    serverId: string
    deviceId: string
}

/** Signs a device in through the API, so tests other than the sign-in ones start on Home. */
export const signInDevice = async (user: { name: string, password: string }, deviceId: string): Promise<Session> => {
    const response = await fetch(`${BASE}/Users/AuthenticateByName`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `MediaBrowser Client="Lantern", Device="Test ${deviceId}", DeviceId="${deviceId}", Version="1"`
        },
        body: JSON.stringify({ Username: user.name, Pw: user.password })
    });
    const result = await response.json();
    return { token: result.AccessToken, userId: result.User.Id, serverId: result.ServerId, deviceId };
};

export const openLantern = async (context: BrowserContext, session: Session | null, layout: LanternOptions['layout']) => {
    await context.addInitScript(({ data, mode, url }) => {
        if (localStorage.getItem('e2e')) return;
        localStorage.setItem('e2e', '1');
        localStorage.setItem('lanternInterface', 'true');
        localStorage.setItem('layout', mode);
        if (!data) return;
        localStorage.setItem('_deviceId2', data.deviceId);
        localStorage.setItem('jellyfin_credentials', JSON.stringify({ Servers: [ {
            Id: data.serverId, Name: 'Lantern test server', ManualAddress: url, LastConnectionMode: 2,
            DateLastAccessed: Date.now(), UserId: data.userId, AccessToken: data.token
        } ] }));
    }, { data: session, mode: layout, url: BASE });
};

export class Library {
    constructor(readonly session: Session) {}

    call = (path: string, options: { method?: string, body?: unknown } = {}) => api(path, { ...options, token: this.session.token });

    async find(name: string, type = 'Movie') {
        const query = new URLSearchParams({ userId: this.session.userId, recursive: 'true', includeItemTypes: type, searchTerm: name });
        const { Items } = await this.call(`/Items?${query}`);
        const item = Items.find((candidate: { Name: string }) => candidate.Name === name);
        if (!item) throw new Error(`No ${type} called ${name}`);
        return item;
    }

    async episode(show: string, season: number, episode: number) {
        const series = await this.find(show, 'Series');
        const { Items } = await this.call(`/Shows/${series.Id}/Episodes?userId=${this.session.userId}&season=${season}`);
        return Items.find((item: { IndexNumber: number }) => item.IndexNumber === episode);
    }

    userData = async (id: string) => (await this.call(`/Items/${id}?userId=${this.session.userId}`)).UserData;

    setUserData = (id: string, body: object) =>
        this.call(`/UserItems/${id}/UserData?userId=${this.session.userId}`, { method: 'POST', body });

    /** Puts every title back to unwatched, not in My List. */
    async reset() {
        const query = new URLSearchParams({ userId: this.session.userId, recursive: 'true', includeItemTypes: 'Movie,Episode,Series,Audio,MusicAlbum' });
        const { Items } = await this.call(`/Items?${query}`);
        for (const item of Items) {
            const { Played, IsFavorite, PlaybackPositionTicks, PlayCount } = item.UserData ?? {};
            if (Played || IsFavorite || PlaybackPositionTicks || PlayCount) {
                await this.setUserData(item.Id, { Played: false, IsFavorite: false, PlaybackPositionTicks: 0, PlayCount: 0, LastPlayedDate: null });
            }
        }
    }
}

/** The film or episode on screen. */
export const video = (page: Page) => page.locator('video');

export const position = (page: Page) => video(page).evaluate((element: HTMLVideoElement) => element.currentTime);

export const playing = async (page: Page) => {
    await expect.poll(async () => video(page).evaluateAll(elements =>
        elements.some(element => !(element as HTMLVideoElement).paused && (element as HTMLVideoElement).currentTime > 0.3)), { timeout: 30_000 }).toBe(true);
};

/** The subtitle on screen: drawn by the browser from the video's text track, or by Lantern as an element. */
export const subtitle = (page: Page) => video(page).evaluate((element: HTMLVideoElement) => {
    const cues = Array.from(element.textTracks)
        .filter(track => track.mode !== 'disabled')
        .flatMap(track => Array.from(track.activeCues ?? []) as VTTCue[])
        .map(cue => cue.text);
    return [ ...cues, document.querySelector('.videoSubtitles')?.textContent ?? '' ].join(' ').trim();
});

export const test = base.extend<LanternOptions & { library: Library, errors: string[] }>({
    layout: [ 'desktop', { option: true } ],
    library: async ({ context, layout }, use, info) => {
        const session = await signInDevice(USERS[0], `e2e-${info.project.name}`);
        const library = new Library(session);
        await library.reset();
        await openLantern(context, session, layout);
        await use(library);
    },
    // Uncaught exceptions fail any test
    errors: [ async ({ page }, use) => {
        const errors: string[] = [];
        page.on('pageerror', error => errors.push(error.message));
        await use(errors);
        expect(errors).toEqual([]);
    }, { auto: true } ]
});

export { expect };
