import { expect, test } from '../fixtures';

test('saves a playback setting as it changes', async ({ page, layout, library }) => {
    await library.reset();
    await page.goto('/web/#/mypreferencesplayback');
    const autoPlay = page.locator('.chkEpisodeAutoPlay');
    await expect(autoPlay).toBeAttached();
    await page.waitForLoadState('networkidle');
    const before = await autoPlay.isChecked();
    if (layout === 'tv') {
        await autoPlay.focus();
        await page.keyboard.press('Enter');
    } else {
        await page.locator('.fldEpisodeAutoPlay label').click();
    }
    await expect(page.getByText('Settings saved.')).toBeVisible();
    await page.reload();
    await expect(page.locator('.chkEpisodeAutoPlay')).toBeChecked({ checked: !before });
    // Back as it was, for the other tests
    await page.waitForLoadState('networkidle');
    await page.locator('.chkEpisodeAutoPlay').focus();
    await page.keyboard.press(layout === 'tv' ? 'Enter' : 'Space');
    await expect(page.getByText('Settings saved.')).toBeVisible();
});

test('goes from section to section', async ({ page, layout, library }) => {
    await library.reset();
    await page.goto('/web/#/mypreferencesmenu');
    const nav = page.getByRole('navigation', { name: 'Settings' });
    await expect(nav.getByRole('link', { name: 'Subtitles' })).toBeVisible();
    if (layout === 'tv') {
        // The remote starts on the open section
        await expect(nav.getByRole('link', { name: 'Profile' })).toBeFocused();
        for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowDown');
        await page.keyboard.press('Enter');
    } else {
        await nav.getByRole('link', { name: 'Subtitles' }).click();
    }
    await expect(page.getByRole('heading', { name: 'Subtitles', level: 1 })).toBeVisible();
    await expect(page.locator('#selectSubtitleLanguage')).toBeVisible();
});
