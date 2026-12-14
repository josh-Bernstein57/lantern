import { useMemo } from 'react';

import { filterLanternThemes } from 'themes/lantern/schemes';

import { useWebConfig } from './useWebConfig';

export function useThemes() {
    const { themes: configuredThemes } = useWebConfig();
    const themes = useMemo(() => configuredThemes && filterLanternThemes(configuredThemes), [ configuredThemes ]);

    const defaultTheme = useMemo(() => {
        return themes?.find(theme => theme.default);
    }, [ themes ]);

    return {
        themes: themes || [],
        defaultTheme
    };
}
