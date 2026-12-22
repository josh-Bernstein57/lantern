import type { Page } from '@playwright/test';

/** What has focus, as a viewer would name it. */
export const focused = (page: Page) => page.evaluate(() => {
    const element = document.activeElement as HTMLElement | null;
    return element && element !== document.body ? (element.getAttribute('aria-label') || element.innerText || element.tagName).trim() : '';
});

export const press = async (page: Page, ...keys: string[]) => {
    for (const key of keys) {
        await page.keyboard.press(key);
        await page.waitForTimeout(120);
    }
};

/** Presses `key` until what has focus matches; fails if the remote can't get there. */
export const moveTo = async (page: Page, key: string, target: RegExp, limit = 15) => {
    for (let i = 0; i <= limit; i++) {
        if (target.test(await focused(page))) return;
        await press(page, key);
    }
    throw new Error(`Pressing ${key} never reached ${target}; focus is on "${await focused(page)}"`);
};

/** Holds OK, the way a remote does it: the key repeats until it comes up. */
export const hold = async (page: Page) => {
    await page.keyboard.down('Enter');
    for (let i = 0; i < 9; i++) {
        await page.waitForTimeout(100);
        await page.keyboard.down('Enter');
    }
    await page.keyboard.up('Enter');
};
