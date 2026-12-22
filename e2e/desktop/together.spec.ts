import type { Browser } from '@playwright/test';

import { expect, openLantern, playing, position, signInDevice, subtitle, test } from '../fixtures';
import { USERS } from '../server/jellyfin.mjs';

const secondDevice = async (browser: Browser, user = USERS[0], name = 'e2e-second') => {
    const session = await signInDevice(user, name);
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await openLantern(context, session, 'desktop');
    const page = await context.newPage();
    await page.goto('/web/#/home');
    await expect(page.getByRole('navigation', { name: 'Navigation' })).toBeVisible();
    return { page, context };
};

test('plays a film on another device and switches its subtitles', async ({ page, library, browser }) => {
    const film = await library.find('Harbour Lights');
    const other = await secondDevice(browser);
    await page.goto(`/web/#/details?id=${film.Id}`);
    await page.getByRole('button', { name: 'Cast to Device' }).click();
    await page.getByText('Chrome - Lantern').click();
    await page.getByRole('button', { name: /^Play/ }).first().click();
    await playing(other.page);

    await page.goto('/web/#/queue');
    await expect(page.getByText(/Playing on Chrome/)).toBeVisible();
    await page.getByRole('button', { name: 'Audio and subtitles' }).click();
    await page.getByRole('button', { name: /English.*SUBRIP/i }).first().click();
    await expect.poll(() => subtitle(other.page)).toMatch(/eng line \d+/);
    await page.getByRole('button', { name: 'Pause', exact: true }).last().click();
    await expect.poll(() => other.page.locator('video').evaluate((element: HTMLVideoElement) => element.paused)).toBe(true);
    await other.context.close();
});

test('watches together', async ({ page, library, browser }) => {
    test.slow();
    const film = await library.find('Harbour Lights');
    const other = await secondDevice(browser, USERS[1], 'e2e-guest');

    await page.goto(`/web/#/details?id=${film.Id}`);
    await page.getByRole('button', { name: 'SyncPlay' }).click();
    await page.getByRole('menuitem', { name: /new group/i }).click();
    await page.keyboard.press('Escape');
    await other.page.getByRole('button', { name: 'SyncPlay' }).click();
    await other.page.getByRole('button', { name: 'Join group' }).click();

    await page.getByRole('button', { name: /^Play/ }).first().click();
    await playing(page);
    await playing(other.page);
    await expect.poll(async () => Math.abs(await position(page) - await position(other.page))).toBeLessThan(1.5);
    await other.context.close();
});
