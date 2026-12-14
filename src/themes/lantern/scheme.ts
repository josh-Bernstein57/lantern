import type { ColorSystemOptions } from '@mui/material/styles';

import { type SchemeTokens, withOpacity } from './tokens';

/** Builds an MUI color scheme from Lantern scheme tokens. */
export function toColorScheme(t: SchemeTokens, mode: 'dark' | 'light'): ColorSystemOptions {
    const isDark = mode === 'dark';

    return {
        palette: {
            mode,
            primary: { main: t.primary, contrastText: t.primaryContrastText },
            secondary: { main: t.secondary, contrastText: t.secondaryContrastText },
            error: { main: t.error },
            warning: { main: t.warning },
            success: { main: t.success },
            info: { main: t.info },
            starIcon: { main: t.star },
            brand: { main: t.brand },
            background: {
                default: t.bgBase,
                paper: t.bgRaised
            },
            text: {
                primary: t.textPrimary,
                secondary: withOpacity(t.textPrimary, t.textSecondaryOpacity),
                disabled: withOpacity(t.textPrimary, t.textDisabledOpacity)
            },
            divider: t.divider,
            action: {
                hover: withOpacity(t.textPrimary, 0.06),
                selected: withOpacity(t.primary, 0.16),
                selectedOpacity: 0.16,
                focus: withOpacity(t.textPrimary, 0.12)
            },
            AppBar: {
                defaultBg: t.bgRaised
            },
            Alert: isDark ? {} : {
                infoFilledBg: t.info,
                infoFilledColor: t.primaryContrastText
            },
            Button: {
                inheritContainedBg: t.bgOverlay,
                inheritContainedHoverBg: withOpacity(t.textPrimary, isDark ? 0.16 : 0.12)
            },
            SnackbarContent: {
                bg: isDark ? t.bgOverlay : t.textPrimary,
                color: isDark ? t.textPrimary : t.bgRaised
            }
        }
    };
}
