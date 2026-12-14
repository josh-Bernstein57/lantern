import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider, useColorScheme } from '@mui/material/styles';
import type { Decorator, Preview } from '@storybook/react-vite';
import React, { type FC, type PropsWithChildren, useEffect } from 'react';

import appTheme from '../src/themes';

import '@fontsource/noto-sans';

const LAYOUTS = [ 'desktop', 'mobile', 'tv' ] as const;
type Layout = typeof LAYOUTS[number];

/** Keeps MUI's color scheme in sync with the toolbar selection. */
const SchemeSync: FC<PropsWithChildren<{ scheme: string }>> = ({ scheme, children }) => {
    const { setColorScheme } = useColorScheme();
    useEffect(() => {
        setColorScheme(scheme as 'dark' | 'light');
    }, [ scheme, setColorScheme ]);
    return <>{children}</>;
};

/** Applies the same `layout-*` class the app's layoutManager puts on <html>. */
const withLayout: Decorator = (Story, context) => {
    const layout = context.globals.layout as Layout;
    useEffect(() => {
        const root = document.documentElement;
        LAYOUTS.forEach(l => {
            root.classList.toggle(`layout-${l}`, l === layout);
        });
    }, [ layout ]);
    return <Story />;
};

const withTheme: Decorator = (Story, context) => (
    <ThemeProvider theme={appTheme} defaultMode='dark'>
        <CssBaseline />
        <SchemeSync scheme={context.globals.scheme as string}>
            <Story />
        </SchemeSync>
    </ThemeProvider>
);

const preview: Preview = {
    globalTypes: {
        scheme: {
            description: 'Color scheme',
            toolbar: {
                title: 'Scheme',
                icon: 'mirror',
                items: [ 'dark', 'light' ],
                dynamicTitle: true
            }
        },
        layout: {
            description: 'Layout mode (matches layoutManager)',
            toolbar: {
                title: 'Layout',
                icon: 'tablet',
                items: [ ...LAYOUTS ],
                dynamicTitle: true
            }
        }
    },
    initialGlobals: {
        scheme: 'dark',
        layout: 'desktop'
    },
    decorators: [ withTheme, withLayout ],
    parameters: {
        layout: 'padded',
        controls: { expanded: true }
    }
};

export default preview;
