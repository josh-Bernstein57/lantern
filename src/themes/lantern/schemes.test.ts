import { describe, expect, it } from 'vitest';

import { filterLanternThemes, resolveLanternScheme } from './schemes';

describe('resolveLanternScheme', () => {
    it('keeps Lantern schemes', () => {
        expect(resolveLanternScheme('dark')).toBe('dark');
        expect(resolveLanternScheme('light')).toBe('light');
    });

    it('maps Catppuccin Latte to Light', () => {
        expect(resolveLanternScheme('catppuccin-latte')).toBe('light');
    });

    it('maps other hidden schemes and missing values to Dark', () => {
        for (const id of [ 'appletv', 'blueradiance', 'purplehaze', 'wmc', 'catppuccin-mocha', 'unknown', '', null, undefined ]) {
            expect(resolveLanternScheme(id)).toBe('dark');
        }
    });
});

describe('filterLanternThemes', () => {
    it('keeps only Dark and Light, in order', () => {
        const themes = [ { id: 'appletv' }, { id: 'dark' }, { id: 'light' }, { id: 'wmc' } ];
        expect(filterLanternThemes(themes).map(t => t.id)).toEqual([ 'dark', 'light' ]);
    });
});
