import type { Page } from '@playwright/test';

import { api, HOST, signIn, USERS } from '../server/jellyfin.mjs';
import { expect, Library, openFresh, signInDevice, test } from '../fixtures';
import { HELPERS_PORT, SEERR_KEY, startHelpers } from './helpers.mjs';

const PLUGIN = '6f0b7f52-54d1-4c0e-9d3a-3a5d1c7e8b21';
const [ keeper, guest ] = USERS;
const helpersUrl = `http://${HOST}:${HELPERS_PORT}`;
const MINUTE = 60 * 1e7;
/** 1357, as Lantern stores it. */
const STORED_1357 = '00112233aabbccdd:8d3864dfac138d5aa7b97646d212176d331a530492a30b5ba4a95376ea1ebb30';

let helpers: Awaited<ReturnType<typeof startHelpers>>;
let token: string;
const ids: Record<string, string> = {};

const configure = async (changes: object) => {
    const path = `/Plugins/${PLUGIN}/Configuration`;
    await api(path, { method: 'POST', token, body: { ...await api(path, { token }), ...changes } });
};

const runTask = async (key: string) => {
    const find = async () => (await api('/ScheduledTasks', { token })).find((task: { Key: string }) => task.Key === key);
    const { Id } = await find();
    await api(`/ScheduledTasks/Running/${Id}`, { method: 'POST', token });
    await expect.poll(async () => {
        const { State, LastExecutionResult } = await find();
        return `${State} ${LastExecutionResult?.Status}`;
    }, { timeout: 60_000 }).toBe('Idle Completed');
};

const enterPin = async (page: Page, pin: string) => {
    for (const digit of pin) await page.getByRole('button', { name: digit, exact: true }).click();
};

test.beforeAll(async () => {
    for (const user of USERS) {
        const session = await signIn(user);
        ids[user.name] = session.User.Id;
        if (user === keeper) token = session.AccessToken;
    }
    helpers = await startHelpers({ userIds: [ ids[keeper.name] ] });
    await configure({
        ServeWeb: true, Household: Object.values(ids), SeerrUrl: helpersUrl, SeerrKey: SEERR_KEY,
        AiUrl: `${helpersUrl}/v1/`, ChatModel: 'test', EmbeddingModel: 'test', SpeechUrl: helpersUrl, MakeSubtitles: true
    });
});

test.afterAll(async () => {
    await helpers.close();
});

test('serves Lantern to everyone, or the server\'s own pages', async ({ page }) => {
    await page.goto('/web/');
    await expect(page).toHaveTitle(/Lantern/);
    await configure({ ServeWeb: false });
    await page.goto('/web/?own');
    await expect(page.getByRole('heading', { name: 'The server\'s own pages' })).toBeVisible();
    await configure({ ServeWeb: true });
});

test('finds a film by what it\'s about', async ({ page, library }) => {
    await runTask('LanternDescriptions');
    await library.find('Night Signal');
    await page.goto('/web/#/search?query=lost among the stars');
    const row = page.getByRole('region', { name: 'Fits your description' });
    await expect(row.getByRole('link', { name: /Night Signal/ })).toBeVisible();
    await expect(row.getByRole('link', { name: /Paper Boats/ })).toHaveCount(0);
});

test('requests a show that isn\'t here, by season', async ({ page, library }) => {
    helpers.state.requests.length = 0;
    await library.find('Night Signal');
    await openFresh(page, '/web/#/search?query=shore');
    const row = page.getByRole('region', { name: 'Not in the library yet' });
    await expect(row.getByText('The Far Shore')).toBeVisible();
    await expect(row.getByText('Shore Person')).toHaveCount(0);
    await row.getByRole('button', { name: /Shoreline/ }).click();
    const sheet = page.getByRole('dialog');
    await expect(sheet.getByRole('button', { name: 'Request' })).toBeInViewport({ ratio: 1 });
    await sheet.getByRole('checkbox', { name: 'Season 2' }).uncheck();
    await sheet.getByRole('button', { name: 'Request' }).click();
    await expect(sheet.getByRole('status')).toHaveText(/Requested/);
    // In their own name, never with the rights of the key
    expect(helpers.state.requests).toEqual([ { mediaType: 'tv', mediaId: 12, seasons: [ 1 ], user: '5' } ]);
    await sheet.getByRole('button', { name: 'Close' }).last().click();

    // The settings lead to what they've requested
    await page.goto('/web/#/mypreferencesmenu');
    await expect(page.getByRole('link', { name: 'My requests' })).toHaveAttribute('href', '#/requests');
    await page.goto('/web/#/requests');
    await expect(page.getByText('Shoreline')).toBeVisible();
});

test('does nothing for someone without an account for requests', async () => {
    const session = await signInDevice(guest, 'e2e-no-seerr');
    await expect(api('/Lantern/Requests', { token: session.token })).rejects.toThrow('403');
    await expect(api('/Lantern/Requests', { method: 'POST', token: session.token, body: { Id: 11, Type: 'movie' } })).rejects.toThrow('403');
    await expect(api(`/Plugins/${PLUGIN}/Configuration`, { token: session.token })).rejects.toThrow('403');
    await expect(api('/Lantern/Test/seerr', { method: 'POST', token: session.token })).rejects.toThrow('403');
});

test('recalls a film only up to where they stopped', async ({ page, library }) => {
    const film = await library.find('Harbour Lights');
    await library.setUserData(film.Id, { PlaybackPositionTicks: 4 * MINUTE });
    await openFresh(page, `/web/#/details?id=${film.Id}`);
    await page.getByRole('button', { name: 'Where was I?' }).click();
    const recap = page.getByRole('dialog').getByRole('status');
    await expect(recap).toContainText('Recap of: The film so far:');
    await expect(recap).not.toContainText('Hm.');
    // The test subtitles are numbered, a line every five seconds
    const last = (await recap.textContent())!.match(/to "(.*?)"/)![1];
    const seconds = Number(/(\d+)/.exec(last)![1]) * 5;
    expect(seconds).toBeGreaterThan(200);
    expect(seconds).toBeLessThanOrEqual(240);
});

test('leaves the graphics card alone while someone is watching', async ({ library }) => {
    const film = await library.find('Night Signal');
    // Another model means reading every description again
    await configure({ EmbeddingModel: `other-${Date.now()}` });
    const playing = { ItemId: film.Id, MediaSourceId: film.Id, PositionTicks: 0, PlayMethod: 'DirectPlay' };
    await library.call('/Sessions/Playing', { method: 'POST', body: playing });
    helpers.state.calls.length = 0;
    await runTask('LanternDescriptions');
    await runTask('LanternSubtitles');
    // Only asks for the card's memory back
    expect(helpers.state.calls.filter(path => path !== '/api/generate')).toEqual([]);

    await library.call('/Sessions/Playing/Stopped', { method: 'POST', body: playing });
    await runTask('LanternDescriptions');
    expect(helpers.state.calls).toContain('/v1/embeddings');
    await configure({ EmbeddingModel: 'test' });
    await runTask('LanternDescriptions');
});

test('makes subtitles for a film without any', async ({ library }) => {
    await runTask('LanternSubtitles');
    const film = await library.find('Paper Boats');
    await expect.poll(async () => {
        const { MediaStreams } = await library.call(`/Items/${film.Id}?userId=${library.session.userId}`);
        return MediaStreams.filter((stream: { Type: string }) => stream.Type === 'Subtitle').map((stream: { Language: string }) => stream.Language);
    }, { timeout: 30_000 }).toEqual([ 'eng' ]);
    const { MediaStreams } = await library.call(`/Items/${film.Id}?userId=${library.session.userId}`);
    const made = MediaStreams.find((stream: { Type: string }) => stream.Type === 'Subtitle');
    const text = await (await fetch(`http://${HOST}:${process.env.E2E_PORT}/Videos/${film.Id}/${film.Id}/Subtitles/${made.Index}/0/Stream.srt?ApiKey=${token}`)).text();
    expect(text).toContain('Then we leave.');
    // Notes of the model's, not something said
    expect(text).not.toContain('Music');
});

test('opens the profiles of the household without a password, with the PIN checked by the server', async ({ page, library, layout }) => {
    const guestLibrary = new Library(await signInDevice(guest, 'e2e-guest-elsewhere'));
    await guestLibrary.setPreferences(current => ({ ...current, lanternPin: STORED_1357 }));
    // The keeper stays signed in on this device; the guest never was
    await page.addInitScript(({ session, name }) => {
        if (localStorage.getItem('lanternProfiles')) return;
        localStorage.setItem('lanternProfiles', JSON.stringify({ [session.serverId]: [ { id: session.userId, name, token: session.token } ] }));
    }, { session: library.session, name: keeper.name });

    await page.goto(`/web/#/${layout === 'mobile' ? 'mypreferencesmenu' : 'userprofile'}`);
    await page.getByRole('button', { name: 'Switch profile' }).click();
    await page.getByRole('button', { name: guest.name }).click();
    await expect(page.getByRole('heading', { name: `Enter the PIN for ${guest.name}` })).toBeVisible();
    await enterPin(page, '0000');
    await expect(page.getByRole('alert')).toHaveText(/isn't right/);
    await enterPin(page, '1357');
    await expect(page.getByRole('navigation', { name: 'Navigation' })).toBeVisible();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('jellyfin_credentials')!).Servers[0].UserId)).toBe(guestLibrary.session.userId);

    // An administrator's profile without a PIN stays behind the password
    await library.setPreferences(current => ({ ...current, lanternPin: '' }));
    await expect(guestLibrary.call(`/Lantern/Profiles/${library.session.userId}/Open`, { method: 'POST', body: {} })).rejects.toThrow('403');
    // And nobody outside the household gets in
    await configure({ Household: [ ids[keeper.name] ] });
    await expect(guestLibrary.call('/Lantern/Profiles')).rejects.toThrow('403');
    await expect(guestLibrary.call(`/Lantern/Profiles/${library.session.userId}/Open`, { method: 'POST', body: {} })).rejects.toThrow('403');
    await configure({ Household: Object.values(ids) });
    await guestLibrary.setPreferences(current => ({ ...current, lanternPin: '' }));
});

test('makes guessing a PIN slow', async ({ layout }) => {
    // Someone new, as the wait would get in the other tests' way
    const someone = { name: `forgetful-${layout}`, password: crypto.randomUUID() };
    const { Id } = await api('/Users/New', { method: 'POST', token, body: { Name: someone.name, Password: someone.password } });
    await configure({ Household: [ ...Object.values(ids), Id ] });
    const guestLibrary = new Library(await signInDevice(someone, 'e2e-forgetful'));
    await guestLibrary.setPreferences(current => ({ ...current, lanternPin: STORED_1357 }));
    const open = async (pin: string) => {
        try {
            await api(`/Lantern/Profiles/${Id}/Open`, { method: 'POST', token, body: { Pin: pin } });
            return 'open';
        } catch (error) {
            return String(error);
        }
    };
    for (let i = 0; i < 4; i++) expect(await open('0000')).toContain('"Wait":0');
    expect(await open('0000')).toContain('"Wait":30');
    // Even the right one has to wait
    expect(await open('1357')).toContain('401');
    await api(`/Users/${Id}`, { method: 'DELETE', token });
    await configure({ Household: Object.values(ids) });
});

test('has a settings page', async ({ page, library, layout }) => {
    test.skip(layout !== 'desktop', 'the dashboard is for computers');
    await library.find('Night Signal');
    await page.goto('/web/#/configurationpage?name=Lantern');
    await expect(page.locator('#SeerrUrl')).toHaveValue(helpersUrl);
    await expect(page.getByRole('checkbox', { name: guest.name })).toBeChecked();
    await page.getByRole('button', { name: 'Save and test' }).first().click();
    await expect(page.locator('#LanternStatus')).toHaveText('Connected.');
});
