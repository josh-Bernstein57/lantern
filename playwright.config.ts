import { defineConfig } from '@playwright/test';

import type { LanternOptions } from './e2e/fixtures';

// Browser tests against a real Jellyfin server with generated media: see e2e/README.md
export default defineConfig<LanternOptions>({
    testDir: 'e2e',
    // Those have a server of their own: playwright.plugin.config.ts
    testIgnore: 'plugin/**',
    globalSetup: './e2e/server/globalSetup.ts',
    timeout: 60_000,
    expect: { timeout: 15_000 },
    // One server and shared watch states, so one test at a time
    workers: 1,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 1 : 0,
    reporter: process.env.CI ? [ [ 'list' ], [ 'html', { open: 'never' } ] ] : 'list',
    use: {
        baseURL: `http://127.0.0.1:${process.env.E2E_PORT ?? 8196}`,
        // Real Chrome: Playwright's own Chromium has no H.264 or AAC
        channel: 'chrome',
        launchOptions: { args: [ '--autoplay-policy=no-user-gesture-required', '--mute-audio' ] },
        screenshot: 'only-on-failure',
        trace: 'retain-on-failure'
    },
    projects: [
        { name: 'desktop', testMatch: /(common|desktop)\/.*\.spec\.ts/, use: { layout: 'desktop', viewport: { width: 1440, height: 900 } } },
        { name: 'phone', testMatch: /(common|phone)\/.*\.spec\.ts/, use: { layout: 'mobile', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
        { name: 'tv', testMatch: /(common|tv)\/.*\.spec\.ts/, use: { layout: 'tv', viewport: { width: 1920, height: 1080 } } }
    ]
});
