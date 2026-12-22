import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

import { expect, test } from '../fixtures';

const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

interface Violation {
    id: string
    impact: string
    nodes: { target: string[], failureSummary: string }[]
}

const PAGES: { name: string, path: (id: (name: string, type?: string) => Promise<string>) => Promise<string> | string }[] = [
    { name: 'home', path: () => '#/home' },
    { name: 'my-list', path: () => '#/home?tab=1' },
    { name: 'favorites', path: () => '#/home?tab=1&view=favorites' },
    { name: 'history', path: () => '#/home?tab=1&view=history' },
    { name: 'films', path: () => '#/movies?collectionType=movies' },
    { name: 'shows', path: () => '#/tv?collectionType=tvshows' },
    { name: 'music', path: () => '#/music?collectionType=music' },
    { name: 'search', path: () => '#/search' },
    { name: 'film', path: async id => `#/details?id=${await id('Harbour Lights')}` },
    { name: 'show', path: async id => `#/details?id=${await id('Lighthouse Keepers', 'Series')}` },
    { name: 'album', path: async id => `#/details?id=${await id('Low Water', 'MusicAlbum')}` },
    { name: 'settings', path: () => '#/mypreferencesmenu' },
    { name: 'settings-display', path: () => '#/mypreferencesdisplay' },
    { name: 'settings-home', path: () => '#/mypreferenceshome' },
    { name: 'settings-playback', path: () => '#/mypreferencesplayback' },
    { name: 'settings-subtitles', path: () => '#/mypreferencessubtitles' },
    { name: 'settings-quickconnect', path: () => '#/quickconnect' }
];

for (const { name, path } of PAGES) {
    test(`${name}: fits the screen and is accessible`, async ({ page, library }) => {
        if (name === 'my-list') await library.like((await library.find('Harbour Lights')).Id, true);
        if (name === 'favorites') await library.setUserData((await library.find('Harbour Lights')).Id, { IsFavorite: true });
        if (name === 'history') {
            await library.setUserData((await library.find('Harbour Lights')).Id, { Played: true, LastPlayedDate: new Date().toISOString() });
        }
        await page.goto(`/web/${await path(async (item, type) => (await library.find(item, type)).Id)}`);
        await expect(page.getByRole('main').or(page.locator('[role=main]')).first()).toBeVisible();
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(1000);
        await page.screenshot({ path: test.info().outputPath('page.png') });
        await test.info().attach(name, { path: test.info().outputPath('page.png'), contentType: 'image/png' });

        // Nothing makes the page scroll sideways
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow).toBeLessThanOrEqual(0);

        await page.evaluate(axeSource);
        const violations = await page.evaluate(async () => {
            /* eslint-disable-next-line @typescript-eslint/no-explicit-any -- injected above */
            const result = await (window as any).axe.run({ include: [ [ '#reactRoot' ] ] }, { runOnly: [ 'wcag2a', 'wcag2aa' ] });
            return result.violations;
        }) as Violation[];
        expect(violations.map(({ id, impact, nodes }) => ({ id, impact, targets: nodes.slice(0, 3).map(node => `${node.target.join(' ')}: ${node.failureSummary}`) }))).toEqual([]);
    });
}
