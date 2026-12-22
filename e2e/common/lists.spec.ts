import { expect, test } from '../fixtures';

test('finds films by tag and by genre', async ({ page, library }) => {
    await library.find('Harbour Lights');
    await page.goto('/web/#/search?query=lighth');
    await page.getByRole('link', { name: 'lighthouse', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'lighthouse' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Harbour Lights/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /Night Signal/ })).toHaveCount(0);

    await page.goto('/web/#/search');
    await page.getByRole('link', { name: 'Science Fiction' }).click();
    await expect(page.getByRole('link', { name: /Night Signal/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /Harbour Lights/ })).toHaveCount(0);
});

test('reorders a playlist and takes a song out', async ({ page, library, layout }) => {
    test.skip(layout === 'mobile', 'the phone does this from each song\'s menu');
    const me = library.session.userId;
    const { Items: songs } = await library.call(`/Items?userId=${me}&recursive=true&includeItemTypes=Audio&sortBy=IndexNumber`);
    const { Id } = await library.call('/Playlists', { method: 'POST', body: { Name: `Made for ${layout}`, UserId: me, MediaType: 'Audio', Ids: songs.map((song: { Id: string }) => song.Id) } });
    const names = async () => (await library.call(`/Playlists/${Id}/Items?userId=${me}`)).Items.map((song: { Name: string }) => song.Name);
    expect(await names()).toEqual([ 'Ebb', 'Slack', 'Flood' ]);

    await page.goto(`/web/#/details?id=${Id}`);
    const rows = page.getByRole('listitem').filter({ hasText: 'The Buoys' });
    await expect(rows).toHaveCount(3);
    await rows.nth(2).getByRole('button', { name: /up/i }).click();
    await expect.poll(names).toEqual([ 'Ebb', 'Flood', 'Slack' ]);
    await rows.nth(0).getByRole('button', { name: /remove/i }).click();
    await expect.poll(names).toEqual([ 'Flood', 'Slack' ]);
    await library.call(`/Items/${Id}`, { method: 'DELETE' });
});

test('records a programme and calls it off', async ({ page, library }) => {
    // Well ahead: the test channels are over in a second, and so would the recording be
    const program = await library.airing('Tide Tables', 4);
    const timer = async () => (await library.call(`/LiveTv/Programs/${program.Id}?userId=${library.session.userId}`)).TimerId;
    await page.goto(`/web/#/details?id=${program.Id}`);
    await page.getByRole('button', { name: 'Record', exact: true }).click();
    await expect.poll(timer).toBeTruthy();
    await page.getByRole('button', { name: /^(Do not record|Stop recording)/i }).click();
    await expect(page.getByRole('button', { name: 'Record', exact: true })).toBeVisible();
});

test('sets how a series is recorded', async ({ page, library }) => {
    const program = await library.airing('Tide Tables', 4);
    await page.goto(`/web/#/details?id=${program.Id}`);
    await page.getByRole('button', { name: 'Record series' }).click();
    await page.getByRole('button', { name: 'Series Options' }).click();
    const list = page.getByRole('region', { name: 'Series Options' });
    await list.getByRole('button', { name: /Keep up to/i }).click();
    await page.getByRole('button', { name: /^5 episodes/ }).click();
    const timers = async () => (await library.call('/LiveTv/SeriesTimers')).Items;
    await expect.poll(async () => (await timers())[0]?.KeepUpTo).toBe(5);
    // The menu closes by going back, which would take a dialog opened meanwhile with it
    await expect(page.locator('.dialogContainer')).toHaveCount(0);
    await page.getByRole('button', { name: 'Cancel Series' }).click();
    await expect(page.getByRole('button', { name: 'Keep Series' })).toBeVisible();
    await page.getByRole('button', { name: 'Cancel Series' }).last().click();
    await expect.poll(async () => (await timers()).length).toBe(0);
});
