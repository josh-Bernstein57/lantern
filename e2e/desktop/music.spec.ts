import { expect, test } from '../fixtures';

test('shows synced and plain lyrics', async ({ page, library }) => {
    const album = await library.find('Low Water', 'MusicAlbum');
    await page.goto(`/web/#/details?id=${album.Id}`);
    await page.getByRole('button', { name: /^Play$/ }).first().click();
    const bar = page.getByRole('contentinfo').or(page.getByRole('region', { name: /Playback|Now playing/i })).first();
    await expect(bar).toBeVisible();
    await page.getByRole('button', { name: 'Lyrics' }).first().click();
    await expect(page.getByText('Second line', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: /Next/ }).first().click();
    await expect(page.getByText('Plain second line')).toBeVisible();
});
