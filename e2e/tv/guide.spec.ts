import { expect, playing, test } from '../fixtures';
import { focused, moveTo, press } from '../remote';

test('the guide works with a remote', async ({ page, library }) => {
    await library.airing('Regatta');
    await page.goto('/web/#/livetv?collectionType=livetv&tab=1');
    // The focus starts on what's on now, on the first channel
    await expect.poll(() => focused(page)).toMatch(/ [AP]M – /);
    const cell = () => page.evaluate(() => (document.activeElement as HTMLElement).dataset.guideCell);
    expect(await cell()).toBe('0:0');

    await press(page, 'ArrowDown', 'ArrowDown');
    expect(await cell()).toMatch(/^2:/);
    for (let i = 0; i < 12; i++) await press(page, 'ArrowRight');
    // Far along, but still in sight
    const isInSight = await page.evaluate(() => {
        const { left, right } = document.activeElement!.getBoundingClientRect();
        return left >= 0 && right <= window.innerWidth;
    });
    expect(isInSight).toBe(true);
    await moveTo(page, 'ArrowLeft', /^3 Harbour News/, 20);
    await press(page, 'ArrowUp');
    expect(await focused(page)).toMatch(/^2 Harbour Two/);

    // OK on what's on now starts the channel
    await press(page, 'ArrowRight', 'Enter');
    await playing(page);
});
