import { readFileSync } from 'fs';
import { resolve } from 'path';
import { describe, expect, it } from 'vitest';

import { DARK, LIGHT, type SchemeTokens } from './tokens';

type Rgb = [ number, number, number ];

function parseColor(color: string): { rgb: Rgb, alpha: number } {
    const rgba = /^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)$/.exec(color);
    if (rgba) {
        return {
            rgb: [ Number(rgba[1]), Number(rgba[2]), Number(rgba[3]) ],
            alpha: rgba[4] ? Number(rgba[4]) : 1
        };
    }
    let hex = color.replace('#', '');
    if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
    return {
        rgb: [ 0, 2, 4 ].map(i => parseInt(hex.slice(i, i + 2), 16)) as Rgb,
        alpha: 1
    };
}

function blend(fg: Rgb, alpha: number, bg: Rgb): Rgb {
    return fg.map((c, i) => Math.round(c * alpha + bg[i] * (1 - alpha))) as Rgb;
}

function luminance([ r, g, b ]: Rgb): number {
    const channel = (v: number) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** WCAG 2.x contrast ratio. */
function contrast(a: Rgb, b: Rgb): number {
    const [ hi, lo ] = [ luminance(a), luminance(b) ].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
}

const AA_TEXT = 4.5;
const AA_UI = 3;

describe.each([
    [ 'Dark', DARK ],
    [ 'Light', LIGHT ]
] as Array<[ string, SchemeTokens ]>)('%s scheme meets WCAG 2.2 AA', (_name, t) => {
    const surfaces = { bgBase: t.bgBase, bgRaised: t.bgRaised, bgOverlay: t.bgOverlay };
    const text = parseColor(t.textPrimary).rgb;

    it.each(Object.entries(surfaces))('primary and secondary text on %s', (_surface, bg) => {
        const bgRgb = parseColor(bg).rgb;
        expect(contrast(text, bgRgb)).toBeGreaterThanOrEqual(AA_TEXT);
        expect(contrast(blend(text, t.textSecondaryOpacity, bgRgb), bgRgb)).toBeGreaterThanOrEqual(AA_TEXT);
    });

    it.each(Object.entries(surfaces))('accent and status colors on %s are readable as text', (_surface, bg) => {
        const bgRgb = parseColor(bg).rgb;
        for (const color of [ t.primary, t.secondary, t.error ]) {
            expect(contrast(parseColor(color).rgb, bgRgb), color).toBeGreaterThanOrEqual(AA_TEXT);
        }
        for (const color of [ t.warning, t.success, t.info, t.brand, t.star ]) {
            expect(contrast(parseColor(color).rgb, bgRgb), color).toBeGreaterThanOrEqual(AA_UI);
        }
    });

    it('text on primary and secondary buttons', () => {
        expect(contrast(parseColor(t.primaryContrastText).rgb, parseColor(t.primary).rgb)).toBeGreaterThanOrEqual(AA_TEXT);
        expect(contrast(parseColor(t.secondaryContrastText).rgb, parseColor(t.secondary).rgb)).toBeGreaterThanOrEqual(AA_TEXT);
    });
});

describe('SCSS tokens match tokens.ts', () => {
    const scss = readFileSync(resolve(__dirname, '_tokens.scss'), 'utf8');
    const scssVars: Record<string, string> = {};
    for (const line of scss.split('\n')) {
        if (!line.startsWith('$') || !line.includes(':')) continue;
        const [ name, ...rest ] = line.slice(1).split(':');
        scssVars[name.trim()] = rest.join(':').replace(';', '').trim();
    }

    const normalize = (value: string) => {
        const { rgb, alpha } = parseColor(value);
        return `${rgb.join(',')},${alpha}`;
    };

    it.each([
        [ 'dark', DARK ],
        [ 'light', LIGHT ]
    ] as Array<[ string, SchemeTokens ]>)('%s values', (prefix, t) => {
        const keys: Array<keyof SchemeTokens> = [
            'bgBase', 'bgRaised', 'bgOverlay', 'textPrimary', 'divider', 'primary', 'primaryContrastText', 'secondary', 'error'
        ];
        for (const key of keys) {
            const scssValue = scssVars[`${prefix}-${key}`];
            expect(scssValue, `$${prefix}-${key} missing from _tokens.scss`).toBeDefined();
            expect(normalize(scssValue), `$${prefix}-${key}`).toBe(normalize(String(t[key])));
        }
    });

    it('secondary text opacity', () => {
        expect(Number(scssVars.textSecondaryOpacity)).toBe(DARK.textSecondaryOpacity);
        expect(Number(scssVars.textSecondaryOpacity)).toBe(LIGHT.textSecondaryOpacity);
    });
});
