import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import base from './playwright.config';

// The Lantern plugin on a server with web pages of its own, with stand-ins for Seerr and the AI servers.
// Pack the plugin first: node scripts/pack-plugin.mjs
const data = join(__dirname, 'e2e/.data-plugin');
const web = join(data, 'web');
mkdirSync(web, { recursive: true });
writeFileSync(join(web, 'index.html'), '<!DOCTYPE html><title>Jellyfin</title><h1>The server\'s own pages</h1>');

process.env.E2E_PORT ??= '8197';
process.env.E2E_DATA = data;
process.env.E2E_WEB = web;
process.env.E2E_PLUGIN = join(__dirname, 'plugin/dist/Lantern');

export default {
    ...base,
    testDir: 'e2e/plugin',
    // Its own, as each run empties the folder first
    outputDir: 'test-results-plugin',
    reporter: process.env.CI ? [ [ 'list' ], [ 'html', { open: 'never', outputFolder: 'playwright-report-plugin' } ] ] : 'list',
    testIgnore: [],
    use: { ...base.use, baseURL: `http://127.0.0.1:${process.env.E2E_PORT}` },
    projects: base.projects?.map(project => ({ ...project, testMatch: '**/*.spec.ts' }))
};
