import { expect, playing, position, subtitle, test } from '../fixtures';
import { focused, moveTo, press } from '../remote';

// The exit criterion of Phases 3 to 5 in docs/DESIGN_PLAN.md, with keys only
test('everything by remote', async ({ page, library }) => {
    test.slow();
    await library.reset();
    await page.goto('/web/#/home');
    await expect.poll(() => focused(page)).toMatch(/^Play/);

    // A library, through the rail
    await press(page, 'ArrowLeft');
    await moveTo(page, 'ArrowDown', /^Films/);
    await press(page, 'Enter');
    await expect(page).toHaveURL(/movies/);
    await expect(page.getByRole('link', { name: /Harbour Lights/ })).toBeVisible();
    await moveTo(page, 'ArrowRight', /Harbour Lights/, 3);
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
    await expect.poll(() => subtitle(page)).toMatch(/eng line \d+/);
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
    await expect(page.getByRole('link', { name: /Lighthouse Keepers/ })).toBeVisible();
    await moveTo(page, 'ArrowRight', /Lighthouse Keepers/, 3);
    await press(page, 'Enter');
    await expect(page.getByRole('heading', { name: 'Lighthouse Keepers' })).toBeVisible();
    await expect.poll(() => focused(page)).toMatch(/^Play/);
    await moveTo(page, 'ArrowDown', /Specials/, 5);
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
