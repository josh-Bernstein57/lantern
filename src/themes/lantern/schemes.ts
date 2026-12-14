/**
 * Lantern launches with two color schemes: Dark (default) and Light (docs/DESIGN_PLAN.md §4.1).
 *
 * The other upstream schemes stay in the codebase but are hidden from the theme pickers. Users who had one selected
 * are shown the closest Lantern scheme instead; their saved setting is left untouched, so it comes back if that
 * scheme is re-added (Phase 7).
 */

export const LANTERN_SCHEME_IDS = [ 'dark', 'light' ] as const;
export type LanternSchemeId = typeof LANTERN_SCHEME_IDS[number];

export const DEFAULT_LANTERN_SCHEME: LanternSchemeId = 'dark';

/** Hidden schemes that should fall back to something other than Dark. */
const FALLBACKS: Record<string, LanternSchemeId> = {
    'catppuccin-latte': 'light'
};

export function isLanternScheme(id: string | null | undefined): id is LanternSchemeId {
    return !!id && (LANTERN_SCHEME_IDS as readonly string[]).includes(id);
}

/** The scheme to actually display for a saved theme id. */
export function resolveLanternScheme(id: string | null | undefined): LanternSchemeId {
    if (isLanternScheme(id)) return id;
    if (id && FALLBACKS[id]) return FALLBACKS[id];
    return DEFAULT_LANTERN_SCHEME;
}

/** Keeps only the schemes Lantern offers, preserving the configured order. */
export function filterLanternThemes<T extends { id: string }>(themes: T[]): T[] {
    return themes.filter(theme => isLanternScheme(theme.id));
}
