/**
 * Lantern design tokens: the single source of truth for color, type, shape and motion.
 *
 * - The MUI theme (`themes/_base/theme.ts`, `themes/dark`, `themes/light`) is built from these values and emits them
 *   as `--jf-*` CSS variables, which the legacy SCSS pages already read.
 * - `themes/lantern/_tokens.scss` mirrors these values for SCSS fallbacks; `tokens.test.ts` keeps the two in sync
 *   and checks every text/background pair meets WCAG 2.2 AA.
 *
 * See docs/DESIGN_PLAN.md §4.
 */

/** Surface, text and accent colors for one color scheme. */
export interface SchemeTokens {
    /** Page background (elevation 0). */
    bgBase: string;
    /** Cards, menus, app bar (elevation 1). */
    bgRaised: string;
    /** Dialogs, popovers, hover surfaces (elevation 2). */
    bgOverlay: string;
    /** Scrim for text over artwork. */
    scrim: string;
    textPrimary: string;
    /** Opacity of secondary text, applied to textPrimary. */
    textSecondaryOpacity: number;
    /** Opacity of disabled text, applied to textPrimary. */
    textDisabledOpacity: number;
    divider: string;
    /** Interactive accent (links, primary buttons, selection). */
    primary: string;
    primaryContrastText: string;
    /** Secondary accent (focus, active tabs). */
    secondary: string;
    secondaryContrastText: string;
    error: string;
    warning: string;
    success: string;
    info: string;
    /** Lantern brand glow: logo, TV focus glow, loading states. Use sparingly. */
    brand: string;
    star: string;
}

export const DARK: SchemeTokens = {
    bgBase: '#0e0e12',
    bgRaised: '#17171d',
    bgOverlay: '#202028',
    scrim: 'rgba(0, 0, 0, 0.72)',
    textPrimary: '#f4f4f6',
    textSecondaryOpacity: 0.72,
    textDisabledOpacity: 0.5,
    divider: 'rgba(244, 244, 246, 0.12)',
    primary: '#5fb0ff',
    primaryContrastText: '#0e0e12',
    secondary: '#b98af2',
    secondaryContrastText: '#0e0e12',
    error: '#ff6b6b',
    warning: '#ffb347',
    success: '#4cc38a',
    info: '#5fb0ff',
    brand: '#ffb347',
    star: '#f2b01e'
};

export const LIGHT: SchemeTokens = {
    bgBase: '#f6f6f9',
    bgRaised: '#ffffff',
    bgOverlay: '#ececf1',
    scrim: 'rgba(0, 0, 0, 0.56)',
    textPrimary: '#16161c',
    textSecondaryOpacity: 0.72,
    textDisabledOpacity: 0.5,
    divider: 'rgba(22, 22, 28, 0.12)',
    primary: '#1a63c2',
    primaryContrastText: '#ffffff',
    secondary: '#7a3fc4',
    secondaryContrastText: '#ffffff',
    error: '#c62828',
    warning: '#a15c00',
    success: '#1e7a4c',
    info: '#1a63c2',
    brand: '#b8620a',
    star: '#a87300'
};

/** Type scale. Sizes in rem (1rem = 16px on desktop; TV scales the root size). */
export const TYPE = {
    fontFamily: '"Noto Sans", "Noto Sans HK", "Noto Sans JP", "Noto Sans KR", "Noto Sans SC", "Noto Sans TC", sans-serif',
    display: { fontSize: '3rem', lineHeight: 1.1, fontWeight: 700, letterSpacing: '-0.02em' },
    h1: { fontSize: '2rem', lineHeight: 1.2, fontWeight: 700, letterSpacing: '-0.01em' },
    h2: { fontSize: '1.5rem', lineHeight: 1.25, fontWeight: 600 },
    h3: { fontSize: '1.25rem', lineHeight: 1.3, fontWeight: 600 },
    h4: { fontSize: '1.0625rem', lineHeight: 1.35, fontWeight: 600 },
    body1: { fontSize: '1rem', lineHeight: 1.5 },
    body2: { fontSize: '0.875rem', lineHeight: 1.45 },
    label: { fontSize: '0.875rem', lineHeight: 1.3, fontWeight: 600 },
    caption: { fontSize: '0.75rem', lineHeight: 1.35 }
} as const;

/**
 * TV (10-foot) type scale, applied when <html> has the `layout-tv` class (see themes/_base/theme.ts).
 * Sized for 1920×1080 viewed from a sofa: body ≥ 24px, row titles ≥ 32px, hero titles ≥ 64px.
 */
export const TV_TYPE = {
    display: { fontSize: '4.5rem' },
    h1: { fontSize: '3rem' },
    h2: { fontSize: '2rem' },
    h3: { fontSize: '1.75rem' },
    h4: { fontSize: '1.5rem' },
    body1: { fontSize: '1.5rem' },
    body2: { fontSize: '1.375rem' },
    label: { fontSize: '1.375rem' },
    caption: { fontSize: '1.25rem' },
    button: { fontSize: '1.375rem' }
} as const;

/** TV layout rules from the design plan (§6a). */
export const TV = {
    /** Title-safe margin on every edge: ~96px × 54px at 1920×1080. */
    safeAreaX: '5vw',
    safeAreaY: '5vh',
    /** Minimum height of anything focusable, in px. */
    minTarget: 64,
    /** Nav rail item height, in px (the plan's ~80px focus target). */
    railItemHeight: 80,
    /** Scale applied to the focused card. */
    focusScale: 1.06,
    /** Focus ring width on TV, in px. */
    focusRingWidth: 4
} as const;

/** Selector for styles that only apply in TV layout, for use inside MUI style objects. */
export const TV_SELECTOR = 'html.layout-tv &';

/** Corner radius scale, in px. Posters and cards use `md`. */
export const RADIUS = {
    sm: 6,
    md: 10,
    lg: 16,
    pill: 999
} as const;

/**
 * Spacing: Lantern designs on a 4px grid. MUI's `spacing` unit stays 8px so existing `sx={{ p: 2 }}` layouts don't
 * move; use half-steps (`p: 1.5` = 12px) for in-between values.
 */
export const SPACING_UNIT = 8;

/** Motion tokens. Respect `prefers-reduced-motion` when using them. */
export const MOTION = {
    durationFast: 120,
    durationBase: 200,
    durationSlow: 320,
    easingStandard: 'cubic-bezier(0.2, 0, 0, 1)',
    easingEmphasized: 'cubic-bezier(0.3, 0, 0, 1)'
} as const;

/** Focus ring shared by every interactive element. */
export const FOCUS_RING_WIDTH = 2;

/** Converts a #rrggbb color to `rgba()` with the given opacity. */
export function withOpacity(hex: string, opacity: number): string {
    const value = hex.replace('#', '');
    const r = parseInt(value.slice(0, 2), 16);
    const g = parseInt(value.slice(2, 4), 16);
    const b = parseInt(value.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${opacity})`;
}
