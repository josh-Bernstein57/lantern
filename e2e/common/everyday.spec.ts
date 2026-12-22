import type { Locator, Page } from '@playwright/test';

import { expect, type LanternOptions, openFresh, playing, test } from '../fixtures';
import { focused, hold, moveTo, press } from '../remote';

// Phase 8: the small things used every day, by remote on TV

type Layout = LanternOptions['layout'];

const TICKS = 10_000_000;
const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();

const card = (page: Page, name: RegExp) => page.locator('.lantern-card').filter({ hasText: name });

/** Opens a title's menu and picks from it, the way each layout does. On TV the title must have focus. */
const pickFromMenu = async (page: Page, layout: Layout, target: Locator, action: RegExp) => {
    if (layout === 'tv') {
        await hold(page);
        await expect(page.locator('.actionSheet')).toBeVisible();
        await page.waitForTimeout(500);
        await moveTo(page, 'ArrowDown', action);
        await press(page, 'Enter');
        return;
    }
    await target.scrollIntoViewIfNeeded();
    if (layout === 'desktop') await target.getByRole('link').first().click({ button: 'right' });
    else await target.getByRole('button', { name: 'More' }).click();
    await page.locator('.actionSheet').getByRole('button', { name: action }).click();
};

test('removes a film from Continue Watching, and brings it back', async ({ page, layout, library }) => {
    const film = await library.find('Harbour Lights');
    await library.setUserData(film.Id, { PlaybackPositionTicks: 300 * TICKS, LastPlayedDate: hoursAgo(1) });
    await page.goto('/web/#/home');
    const row = page.getByRole('region', { name: 'Continue Watching' }).or(page.locator('section', { hasText: 'Continue Watching' })).first();
    const title = row.locator('.lantern-card').filter({ hasText: 'Harbour Lights' });
    await expect(title).toBeVisible();
    if (layout === 'tv') {
        await expect.poll(() => focused(page)).toMatch(/^(Play|Resume)/);
        await moveTo(page, 'ArrowDown', /Harbour Lights/, 3);
    }

    await pickFromMenu(page, layout, title, /Remove from Continue Watching/);
    await expect(title).toHaveCount(0);
    expect((await library.userData(film.Id)).PlaybackPositionTicks).toBe(0);

    const undo = page.getByRole('button', { name: 'Undo' });
    if (layout === 'tv') {
        await expect(undo).toBeFocused();
        await press(page, 'Enter');
    } else {
        await undo.click();
    }
    await expect(title).toBeVisible();
    expect((await library.userData(film.Id)).PlaybackPositionTicks).toBe(300 * TICKS);
});

test('one row holds what is under way and what is next, latest first', async ({ page, library }) => {
    const film = await library.find('Harbour Lights');
    const first = await library.episode('Lighthouse Keepers', 1, 1);
    await library.setUserData(film.Id, { PlaybackPositionTicks: 300 * TICKS, LastPlayedDate: hoursAgo(5) });
    await library.setUserData(first.Id, { Played: true, PlayCount: 1, LastPlayedDate: hoursAgo(1) });
    await page.goto('/web/#/home');
    await expect(page.getByRole('heading', { name: 'Continue Watching' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Next Up' })).toHaveCount(0);
    const texts = await page.locator('section', { hasText: 'Continue Watching' }).first().locator('.lantern-card').allInnerTexts();
    expect(texts[0]).toMatch(/Lighthouse Keepers/);
    expect(texts[1]).toMatch(/Harbour Lights/);

    // Apart again, for those who want that
    await library.setPreferences(current => ({ ...current, lanternJoinWatchRows: 'false' }));
    await openFresh(page, '/web/#/home');
    await expect(page.getByRole('heading', { name: 'Next Up' })).toBeVisible();
});

test('a show taken out of Next Up returns with its next episode', async ({ page, layout, library }) => {
    const first = await library.episode('Lighthouse Keepers', 1, 1);
    const second = await library.episode('Lighthouse Keepers', 1, 2);
    await library.setUserData(first.Id, { Played: true, PlayCount: 1, LastPlayedDate: hoursAgo(1) });
    await page.goto('/web/#/home');
    const title = page.locator('section', { hasText: 'Continue Watching' }).first().locator('.lantern-card').filter({ hasText: 'Lighthouse Keepers' });
    await expect(title).toBeVisible();
    if (layout === 'tv') {
        await expect.poll(() => focused(page)).toMatch(/^(Play|Resume)/);
        await moveTo(page, 'ArrowDown', /Lighthouse Keepers/, 3);
    }
    await pickFromMenu(page, layout, title, /Remove from Next Up/);
    await expect(title).toHaveCount(0);

    await page.waitForTimeout(1500);
    await openFresh(page, '/web/#/home');
    await expect(page.getByRole('heading', { name: /Recently Added/ }).first()).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Continue Watching' })).toHaveCount(0);

    await library.setUserData(second.Id, { Played: true, PlayCount: 1, LastPlayedDate: hoursAgo(0) });
    await openFresh(page, '/web/#/home');
    await expect(title).toBeVisible();
});

test('My List holds what to watch, and lets go once watched', async ({ page, layout, library }) => {
    const film = await library.find('Harbour Lights');
    await page.goto(`/web/#/details?id=${film.Id}`);
    const add = page.getByRole('button', { name: 'Add to My List' });
    if (layout === 'tv') {
        await expect.poll(() => focused(page)).toMatch(/^Play/);
        await moveTo(page, 'ArrowRight', /Add to My List/);
        await press(page, 'Enter');
    } else {
        await add.click();
    }
    await expect(page.getByRole('button', { name: 'Remove from My List' })).toBeVisible();
    await expect.poll(async () => (await library.userData(film.Id)).Likes).toBe(true);
    expect((await library.userData(film.Id)).IsFavorite).toBe(false);

    await page.goto('/web/#/home?tab=1');
    await expect(card(page, /Harbour Lights/)).toBeVisible();

    await library.setUserData(film.Id, { Played: true, PlayCount: 1, LastPlayedDate: hoursAgo(0) });
    await openFresh(page, '/web/#/home?tab=1');
    await expect(page.getByText(/wait here until/)).toBeVisible();

    // It's in the history instead
    const history = page.getByRole('button', { name: 'History' });
    if (layout === 'tv') {
        // The remote starts on the open list
        await expect(page.getByRole('button', { name: 'My List', pressed: true })).toBeFocused();
        await moveTo(page, 'ArrowRight', /History/);
        await press(page, 'Enter');
    } else {
        await history.click();
    }
    await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible();
    await expect(card(page, /Harbour Lights/).first()).toBeVisible();
});

test('brings favourites over to an empty My List', async ({ page, library }) => {
    const film = await library.find('Night Signal');
    await library.setUserData(film.Id, { IsFavorite: true });
    await page.goto('/web/#/home?tab=1');
    await page.getByRole('button', { name: 'Copy my favorite films and shows' }).click();
    await expect(card(page, /Night Signal/)).toBeVisible();
    await expect(card(page, /Night Signal/).getByText('4K', { exact: true })).toBeVisible();
});

test('hides spoilers until an episode is started', async ({ page, layout, library }) => {
    const first = await library.episode('Lighthouse Keepers', 1, 1);
    await library.setUserData(first.Id, { PlaybackPositionTicks: 60 * TICKS, LastPlayedDate: hoursAgo(1) });
    await page.goto('/web/#/mypreferencesdisplay');
    const option = page.getByRole('checkbox', { name: 'Hide spoilers' });
    await expect(option).not.toBeChecked();
    if (layout === 'tv') {
        await option.focus();
        await press(page, 'Enter');
    } else {
        await option.click();
    }
    await expect(option).toBeChecked();
    await expect(page.getByText('Settings saved.')).toBeVisible();

    const second = await library.episode('Lighthouse Keepers', 1, 2);
    await page.goto(`/web/#/details?id=${second.Id}`);
    await expect(page.getByRole('heading', { name: /Episode 2/ })).toBeVisible();
    await expect(page.getByText(second.Name, { exact: true })).toHaveCount(0);
    await page.goto(`/web/#/details?id=${first.Id}`);
    await expect(page.getByRole('heading', { name: new RegExp(first.Name) })).toBeVisible();
});

test('says why a video looks bad, in the player', async ({ page, layout, library }) => {
    const film = await library.find('Harbour Lights');
    await page.goto(`/web/#/details?id=${film.Id}`);
    await page.getByRole('button', { name: /^(Play|Resume)/ }).first().click();
    await playing(page);
    if (layout === 'tv') {
        await press(page, 'Escape', 'ArrowUp');
        await expect(page.getByRole('dialog', { name: 'Audio and subtitles' })).toBeVisible();
        await moveTo(page, 'ArrowDown', /Why does this look bad/);
        await press(page, 'Enter');
    } else {
        const tracks = page.getByRole('button', { name: 'Audio and subtitles' });
        if (layout === 'desktop') {
            await page.mouse.move(400, 300);
            await page.mouse.move(460, 360);
        } else if (!await tracks.isVisible()) {
            await page.touchscreen.tap(195, 250);
        }
        await tracks.click();
        await page.getByRole('button', { name: 'Why does this look bad?' }).click();
    }
    const panel = page.getByRole('dialog', { name: 'Why does this look bad?' });
    const box = await panel.boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    await expect(panel.getByRole('heading', { name: 'The file is low resolution' })).toBeVisible();
    await expect(panel.getByText(/640×360/)).toBeVisible();
    if (layout === 'tv') {
        await press(page, 'Escape');
        await expect(panel).toHaveCount(0);
        await playing(page);
    }
});
