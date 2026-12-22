import type { Page } from '@playwright/test';

import { expect, Library, openLantern, signInDevice, test } from '../fixtures';
import { USERS } from '../server/jellyfin.mjs';

const enterPin = async (page: Page, pin: string) => {
    for (const digit of pin) await page.getByRole('button', { name: digit, exact: true }).click();
};

const home = (page: Page) => page.getByRole('navigation', { name: 'Navigation' });

test('switches between profiles, with a PIN and without a password', async ({ page, library, context }) => {
    const [ keeper, guest ] = USERS;
    // The second person has signed in here before
    const session = await signInDevice(guest, `e2e-${test.info().project.name}`);
    await context.addInitScript(({ data, name }) => {
        if (localStorage.getItem('lanternProfiles')) return;
        localStorage.setItem('lanternProfiles', JSON.stringify({ [data.serverId]: [ { id: data.userId, name, token: data.token } ] }));
    }, { data: session, name: guest.name });
    await new Library(session).setPreferences(current => ({ ...current, lanternPin: '' }));

    await page.goto(`/web/#/userprofile?userId=${library.session.userId}`);
    // Below the password form, not on top of it
    const setPin = page.getByRole('button', { name: 'Set a PIN' });
    await expect(setPin).toBeVisible();
    const [ form, button ] = await Promise.all([ page.getByRole('button', { name: 'Save Password' }).boundingBox(), setPin.boundingBox() ]);
    expect(button!.y).toBeGreaterThan(form!.y + form!.height);
    await setPin.click();
    await enterPin(page, '2468');
    await expect(page.getByText('Enter it once more').first()).toBeVisible();
    await enterPin(page, '2468');
    await expect(page.getByRole('button', { name: 'Change PIN' })).toBeVisible();

    // The app asks for it when it starts, and not again after a reload
    const other = await context.newPage();
    await other.goto('/web/#/home');
    await expect(other.getByRole('heading', { name: `Enter the PIN for ${keeper.name}` })).toBeVisible();
    await expect(home(other)).toBeHidden();
    await enterPin(other, '1111');
    await expect(other.getByRole('alert')).toHaveText(/isn't right/);
    await enterPin(other, '2468');
    await expect(home(other)).toBeVisible();
    await other.reload();
    await expect(home(other)).toBeVisible();

    // To the other person and back
    await other.goto(`/web/#/${test.info().project.name === 'phone' ? 'mypreferencesmenu' : 'userprofile'}`);
    await other.getByRole('button', { name: 'Switch profile' }).click();
    await expect(other.getByRole('heading', { name: 'Who\'s watching?' })).toBeVisible();
    await other.getByRole('button', { name: guest.name }).click();
    await expect(home(other)).toBeVisible();
    expect(await other.evaluate(() => JSON.parse(localStorage.getItem('jellyfin_credentials')!).Servers[0].UserId)).toBe(session.userId);
});

test('invites someone to a watch party with a link', async ({ page, library, browser, layout }) => {
    test.skip(layout !== 'desktop', 'made on a computer');
    await library.find('Harbour Lights');
    await page.goto('/web/#/home');
    await page.getByRole('button', { name: 'SyncPlay' }).click();
    await page.getByRole('menuitem', { name: /new group/i }).click();
    await page.context().grantPermissions([ 'clipboard-read', 'clipboard-write' ]);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'SyncPlay' }).click();
    await page.getByRole('menuitem', { name: 'Copy invitation link' }).click();
    const link = await page.evaluate(() => navigator.clipboard.readText());
    expect(link).toContain('#/party?id=');

    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await openLantern(context, await signInDevice(USERS[1], 'e2e-invited'), 'mobile');
    const guest = await context.newPage();
    await guest.goto(link);
    await expect(guest.getByText(USERS[0].name, { exact: true })).toBeVisible();
    await guest.getByRole('button', { name: 'Join the watch party' }).click();
    await expect(guest).toHaveURL(/#\/home/);
    await page.getByRole('button', { name: 'SyncPlay' }).click();
    await expect(page.getByText(new RegExp(USERS[1].name))).toBeVisible();
    await context.close();

    // Once everyone has left, the link says so
    await page.getByRole('button', { name: 'Leave group' }).click();
    await page.goto('/web/#/party?id=00000000000000000000000000000000');
    await expect(page.getByRole('heading', { name: 'This watch party has ended' })).toBeVisible();
});
