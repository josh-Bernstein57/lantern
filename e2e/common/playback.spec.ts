import type { Page } from '@playwright/test';

import { expect, type Library, type LanternOptions, playing, position, subtitle, test, video } from '../fixtures';

/** Brings the controls up the way each layout does. */
const showControls = async (page: Page, layout: LanternOptions['layout']) => {
    const pause = page.getByRole('button', { name: /^(Pause|Play)$/ });
    for (let i = 0; i < 3 && !await pause.isVisible(); i++) {
        if (layout === 'desktop') {
            await page.mouse.move(400 + i * 50, 300);
            await page.mouse.move(430 + i * 50, 340);
        } else if (layout === 'mobile') {
            await page.touchscreen.tap(195, 250);
        } else {
            await page.keyboard.press('ArrowRight');
        }
        await page.waitForTimeout(400);
    }
    await expect(pause).toBeVisible();
};

const play = async (page: Page, library: Library, name: string) => {
    const film = await library.find(name);
    await page.goto(`/web/#/details?id=${film.Id}`);
    await page.getByRole('button', { name: /^(Play|Resume)/ }).first().click();
    await playing(page);
    return film;
};

test('keeps subtitles clear of the controls', async ({ page, library, layout }) => {
    const { userId } = library.session;
    // Lantern's own subtitles, as on most TVs: those the browser draws can't be measured
    await page.addInitScript(id => {
        for (const prefix of [ '', `${id}-` ]) localStorage.setItem(`${prefix}localplayersubtitleappearance3`, JSON.stringify({ subtitleStyling: 'Custom', verticalPosition: -3 }));
    }, userId);
    await play(page, library, 'Harbour Lights');
    await showControls(page, layout);
    await page.getByRole('button', { name: 'Audio and subtitles' }).click();
    const panel = page.getByRole('dialog', { name: 'Audio and subtitles' });
    await panel.getByRole('button', { name: /English/ }).last().click();
    const text = page.locator('.videoSubtitlesInner').first();
    await expect(text).toHaveText(/line \d+/);
    await page.keyboard.press('Escape');
    await showControls(page, layout);
    const bottom = async () => {
        const box = await text.boundingBox();
        return box ? box.y + box.height : 0;
    };
    const scrubber = (await page.getByRole('slider').first().boundingBox())!;
    await expect.poll(bottom).toBeLessThanOrEqual(scrubber.y);
    // Back down once the controls are gone
    await expect(page.getByRole('slider').first()).toBeHidden();
    await expect.poll(bottom).toBeGreaterThan(scrubber.y - 40);
});

test('switches audio and subtitles', async ({ page, library, layout }) => {
    await play(page, library, 'Harbour Lights');
    await showControls(page, layout);
    await page.getByRole('button', { name: 'Audio and subtitles' }).click();
    const panel = page.getByRole('dialog', { name: 'Audio and subtitles' });
    // The server remembers the last choice, so pick each in turn
    for (const language of [ 'French', 'English' ]) {
        const track = panel.getByRole('button', { name: new RegExp(`${language} - AAC`) });
        await track.click();
        await expect(track).toHaveAttribute('aria-pressed', 'true');
        await playing(page);
    }

    // The first list is the main subtitles; a second one follows once they're on
    await panel.getByRole('button', { name: /English.*SUBRIP/i }).first().click();
    await expect.poll(() => subtitle(page)).toMatch(/eng line \d+/);
    await panel.getByRole('button', { name: /French.*SUBRIP/i }).first().click();
    await expect.poll(() => subtitle(page)).toMatch(/fre line \d+/);
    // Both at once
    await expect(panel.getByRole('heading', { name: 'Secondary Subtitles' })).toBeVisible();
    await playing(page);
});

test('jumps to a chapter from the list', async ({ page, library, layout }) => {
    test.skip(layout === 'mobile', 'phones have chapter marks on the bar only');
    await play(page, library, 'Harbour Lights');
    await showControls(page, layout);
    await page.getByRole('button', { name: 'Scenes' }).click();
    const panel = page.getByRole('dialog', { name: 'Scenes' });
    await expect(panel.getByRole('button')).toHaveCount(layout === 'tv' ? 4 : 5);
    await expect.poll(() => panel.locator('img').first().evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
    await panel.getByRole('button', { name: /Storm/ }).click();
    await expect.poll(() => position(page)).toBeGreaterThan(299);
});

test('remembers where you stopped and resumes there', async ({ page, library, layout }) => {
    const film = await play(page, library, 'Harbour Lights');
    await video(page).evaluate((element: HTMLVideoElement) => {
        element.currentTime = 200;
    });
    await expect.poll(() => position(page)).toBeGreaterThan(201);
    await page.goBack();
    await expect(page.getByRole('heading', { name: 'Harbour Lights' })).toBeVisible();
    await expect.poll(async () => (await library.userData(film.Id)).PlaybackPositionTicks / 1e7).toBeGreaterThan(195);
    await page.getByRole('button', { name: /^Resume/ }).first().click();
    await playing(page);
    await expect.poll(() => position(page)).toBeGreaterThan(195);
    await showControls(page, layout);
});

test('plays a 4K HDR film the browser needs converted', async ({ page, library }) => {
    test.slow();
    await play(page, library, 'Night Signal');
});

test('offers to skip the intro', async ({ page, library, layout }) => {
    const episode = await library.episode('Lighthouse Keepers', 1, 1);
    // The server only has segments from plugins, so answer for one
    await page.route('**/MediaSegments/**', route => route.fulfill({ json: { Items: [ {
        Id: '00000000000000000000000000000001', ItemId: episode.Id, Type: 'Intro', StartTicks: 20_000_000, EndTicks: 900_000_000
    } ], TotalRecordCount: 1, StartIndex: 0 } }));
    await page.route(/\/PlaybackInfo/, async route => {
        const response = await route.fetch();
        const json = await response.json();
        json.MediaSources[0].HasSegments = true;
        await route.fulfill({ response, json });
    });
    await page.goto(`/web/#/details?id=${episode.Id}`);
    await page.getByRole('button', { name: /^(Play|Resume)/ }).first().click();
    await playing(page);
    const skip = page.getByRole('button', { name: /Skip Intro/i });
    await expect(skip).toBeVisible();
    if (layout === 'tv') {
        await expect(skip).toBeFocused();
        await page.keyboard.press('Enter');
    } else {
        await skip.click();
    }
    await expect.poll(() => position(page)).toBeGreaterThan(89);
});

test('counts down to the next episode', async ({ page, library, layout }) => {
    const episode = await library.episode('Lighthouse Keepers', 1, 1);
    await page.goto(`/web/#/details?id=${episode.Id}`);
    await page.getByRole('button', { name: /^(Play|Resume)/ }).first().click();
    await playing(page);
    await video(page).evaluate((element: HTMLVideoElement) => {
        element.currentTime = 585;
    });
    await expect(page.locator('.upNextContainer')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('.upNextContainer')).toContainText('S01E02');
    if (layout === 'tv') await page.keyboard.press('Enter');
    else await page.locator('.upNextContainer').getByRole('button', { name: /Start Now/i }).click();
    await expect(page.getByText(/Episode S01E02/).first()).toBeAttached();
    await playing(page);
});
