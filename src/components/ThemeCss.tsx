import React, { type FC, useEffect, useState } from 'react';

import { useUserTheme } from 'hooks/useUserTheme';
import { getDefaultTheme } from 'scripts/settings/webSettings';
import themeManager from 'scripts/themeManager';
import { resolveLanternScheme } from 'themes/lantern/schemes';

interface ThemeCssProps {
    dashboard?: boolean
}

const getThemeUrl = (id: string) => `themes/${id}/theme.css`;;

const DEFAULT_THEME_URL = getThemeUrl(getDefaultTheme().id);

const ThemeCss: FC<ThemeCssProps> = ({
    dashboard = false
}) => {
    const { theme, dashboardTheme } = useUserTheme();
    const [ themeUrl, setThemeUrl ] = useState(DEFAULT_THEME_URL);

    useEffect(() => {
        const savedId = dashboard ? dashboardTheme : theme;
        if (savedId) {
            // Hidden (non-Lantern) schemes display as the closest Lantern scheme; the saved value is unchanged
            const id = resolveLanternScheme(savedId);
            setThemeUrl(getThemeUrl(id));
            void themeManager.setTheme(id);
        }
    }, [dashboard, dashboardTheme, theme]);

    return (
        <link
            rel='stylesheet'
            type='text/css'
            href={themeUrl}
        />
    );
};

export default ThemeCss;
