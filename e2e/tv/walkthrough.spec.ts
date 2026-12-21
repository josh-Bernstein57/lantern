import type { Page } from '@playwright/test';

import { expect, playing, position, test } from '../fixtures';

/** What has focus, as a viewer would name it. */
const focused = (page: Page) => page.evaluate(() => {
    const element = document.activeElement as HTMLElement | null;
    return element && element !== document.body ? (element.getAttribute('aria-label') || element.innerText || element.tagName).trim() : '';
});

const press = async (page: Page, ...keys: string[]) => {
    for (const key of keys) {
        await page.keyboard.press(key);
        await page.waitForTimeout(120);
    }
};

/** Presses `key` until what has focus matches; fails if the remote can't get there. */
const moveTo = async (page: Page, key: string, target: RegExp, limit = 15) => {
    for (let i = 0; i <= limit; i++) {
        if (target.test(await focused(page))) return;
        await press(page, key);
    }
    throw new Error(`Pressing ${key} never reached ${target}; focus is on "${await focused(page)}"`);
};

// The exit criterion of Phases 3 to 5 in docs/DESIGN_PLAN.md, with keys only
test('everything by remote', async ({ page, library }) => {
    test.slow();
    void library;
    await page.goto('/web/#/home');
    await expect.poll(() => focused(page)).toMatch(/^Play/);

    // A library, through the rail
    await press(page, 'ArrowLeft');
    await moveTo(page, 'ArrowDown', /^Films/);
    await press(page, 'Enter');
    await expect(page).toHaveURL(/movies/);
    await expect.poll(() => focused(page)).not.toBe('');
    await moveTo(page, 'ArrowDown', /Harbour Lights/);
    await press(page, 'Enter');
    await expect(page.getByRole('heading', { name: 'Harbour Lights' })).toBeVisible();
    await expect.poll(() => focused(page)).toMatch(/^Play/);

    // Play, pick subtitles, seek, chapters, stop
    await press(page, 'Enter');
    await playing(page);
    await press(page, 'Escape');
    await press(page, 'ArrowUp');
    await expect(page.getByRole('dialog', { name: 'Audio and subtitles' })).toBeVisible();
    await moveTo(page, 'ArrowDown', /English.*SUBRIP/i);
    await press(page, 'Enter');
    await press(page, 'Escape');
    await expect(page.getByText(/^eng line \d+$/)).toBeVisible();
    await press(page, 'Escape');

    const before = await position(page);
    await press(page, 'ArrowRight');
    await expect.poll(() => position(page)).toBeGreaterThan(before + 8);
    await press(page, 'Escape');
    await press(page, 'ArrowDown');
    await expect(page.getByRole('dialog', { name: 'Scenes' })).toBeVisible();
    await moveTo(page, 'ArrowDown', /Morning/);
    await press(page, 'Enter');
    await expect.poll(() => position(page)).toBeGreaterThan(449);
    await press(page, 'Escape', 'Escape');
    await expect(page.getByRole('heading', { name: 'Harbour Lights' })).toBeVisible();
    await expect.poll(() => focused(page)).toMatch(/^Resume/);

    // A show: a season, an episode
    await press(page, 'Escape');
    await expect(page).toHaveURL(/movies/);
    await press(page, 'ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft');
    await moveTo(page, 'ArrowDown', /^Shows/);
    await press(page, 'Enter');
    await expect(page).toHaveURL(/#\/tv/);
    await moveTo(page, 'ArrowDown', /Lighthouse Keepers/);
    await press(page, 'Enter');
    await expect(page.getByRole('heading', { name: 'Lighthouse Keepers' })).toBeVisible();
    await expect.poll(() => focused(page)).toMatch(/^Play/);
    await moveTo(page, 'ArrowDown', /Season 1/);
    await moveTo(page, 'ArrowRight', /Season 2/);
    await press(page, 'Enter');
    await moveTo(page, 'ArrowDown', /S02E01/);
    await press(page, 'Enter');
    await expect(page.getByRole('heading', { name: /S02E01/ })).toBeVisible();

    // Home again
    await press(page, 'Escape', 'Escape');
    await expect(page).toHaveURL(/#\/tv/);
    await press(page, 'ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft');
    await moveTo(page, 'ArrowUp', /^Home/);
    await press(page, 'Enter');
    await expect(page).toHaveURL(/home/);
});
