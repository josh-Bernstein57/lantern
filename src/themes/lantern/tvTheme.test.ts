import { describe, expect, it } from 'vitest';

import appTheme from 'themes';

import { TV, TV_SELECTOR, TV_TYPE } from './tokens';

const px = (rem: string) => parseFloat(rem) * 16;

describe('TV variant', () => {
    it('meets the 10-foot minimums from the design plan', () => {
        expect(px(TV_TYPE.body1.fontSize)).toBeGreaterThanOrEqual(24);
        expect(px(TV_TYPE.h2.fontSize)).toBeGreaterThanOrEqual(32); // row titles
        expect(px(TV_TYPE.display.fontSize)).toBeGreaterThanOrEqual(64); // hero titles
        expect(px(TV_TYPE.caption.fontSize)).toBeGreaterThanOrEqual(20);
        expect(TV.railItemHeight).toBeGreaterThanOrEqual(80);
        expect(TV.focusScale).toBeGreaterThanOrEqual(1.05);
        expect(TV.focusScale).toBeLessThanOrEqual(1.08);
    });

    it('applies the TV sizes to the theme when <html> has layout-tv', () => {
        const typography = appTheme.typography as unknown as Record<string, Record<string, unknown>>;
        for (const variant of [ 'h1', 'h2', 'h3', 'h4', 'body1', 'body2', 'caption', 'button' ] as const) {
            expect(typography[variant][TV_SELECTOR]).toEqual(TV_TYPE[variant]);
        }
    });

    it('never shrinks text on TV', () => {
        const typography = appTheme.typography as unknown as Record<string, { fontSize?: string | number }>;
        for (const variant of [ 'h1', 'h2', 'h3', 'h4', 'body1', 'body2', 'caption' ] as const) {
            const base = typography[variant].fontSize;
            if (typeof base === 'string' && base.endsWith('rem')) {
                expect(px(TV_TYPE[variant].fontSize)).toBeGreaterThan(px(base));
            }
        }
    });
});
