import type { BrowserContext } from '@playwright/test';

import { expect, type LanternOptions, openLantern, test } from '../fixtures';
import { BASE, USERS } from '../server/jellyfin.mjs';

const signedOut = (context: BrowserContext, layout: LanternOptions['layout']) => openLantern(context, null, layout);

const [ keeper, guest ] = USERS;

test('signs in by name, after a wrong password', async ({ page, context, layout }) => {
    await signedOut(context, layout);
    await page.goto('/web/');
    await page.getByRole('button', { name: 'Manual Login' }).click();
    await page.getByLabel('User').fill(keeper.name);
    await page.getByLabel('Password').fill('not the password');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await expect(page.getByRole('alert')).toHaveText(/Invalid username or password/);
    await page.getByLabel('Password').fill(keeper.password);
    await page.getByRole('button', { name: 'Sign In' }).click();
    await expect(page).toHaveURL(/#\/home/);
    await expect(page.getByText('Harbour Lights').first()).toBeVisible();
});

test('signs in from a tile, and stays signed in', async ({ page, context, layout }) => {
    await signedOut(context, layout);
    await page.goto('/web/');
    await expect(page.getByRole('heading', { name: /who.s watching/i })).toBeVisible();
    await page.getByRole('button', { name: guest.name }).click();
    await page.getByLabel('Password').fill(guest.password);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#\/home/);
    await page.reload();
    await expect(page.getByText('Harbour Lights').first()).toBeVisible();
});

test('connects to a server by its address', async ({ page, context, layout }) => {
    await signedOut(context, layout);
    await page.goto('/web/');
    await expect(page.getByRole('heading', { name: /who.s watching/i })).toBeVisible();
    await page.goto('/web/#/addserver');
    await expect(page.getByRole('heading', { name: 'Connect to Server' })).toBeVisible();
    await page.getByLabel('Host').fill('http://127.0.0.1:9');
    await page.getByRole('button', { name: 'Connect' }).click();
    await expect(page.getByRole('alert')).toBeVisible({ timeout: 30_000 });
    await page.getByLabel('Host').fill(BASE);
    await page.getByRole('button', { name: 'Connect' }).click();
    await expect(page).toHaveURL(/#\/login/);
});

test('lists the known server', async ({ page, context, layout }) => {
    await signedOut(context, layout);
    await page.goto('/web/');
    await expect(page.getByRole('heading', { name: /who.s watching/i })).toBeVisible();
    await page.goto('/web/#/selectserver');
    await expect(page.getByRole('heading', { name: 'Select Server' })).toBeVisible();
    await page.getByRole('listitem').getByRole('button').first().click();
    await expect(page).toHaveURL(/#\/login/);
});

test('refuses a wrong password reset PIN', async ({ page, context, layout }) => {
    await signedOut(context, layout);
    await page.goto('/web/');
    await page.getByRole('button', { name: 'Forgot Password' }).click();
    await expect(page.getByLabel('User')).toBeVisible();
    await page.goto('/web/#/forgotpasswordpin');
    await page.getByLabel('PIN code').fill('00-00-00-00');
    await page.getByRole('button', { name: 'Submit' }).click();
    await expect(page.getByRole('alert')).toHaveText(/invalid or expired/i);
});
