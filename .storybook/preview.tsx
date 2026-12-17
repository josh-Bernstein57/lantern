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

/**
 * TV stories: arrow keys the components don't handle go to the app's real spatial navigation (focusManager),
 * as scripts/keyboardNavigation.js does in the app, so D-pad behaviour between rows and the rail can be tried here.
 */
const withTvNavigation: Decorator = (Story, context) => {
    const isTv = context.globals.layout === 'tv';
    useEffect(() => {
        if (!isTv) return;
        let disposed = false;
        let onKeyDown: ((e: KeyboardEvent) => void) | undefined;
        import('../src/components/focusManager').then(({ default: focusManager }) => {
            if (disposed) return;
            const moves: Record<string, (el: Element | null) => void> = {
                ArrowLeft: el => focusManager.moveLeft(el),
                ArrowRight: el => focusManager.moveRight(el),
                ArrowUp: el => focusManager.moveUp(el),
                ArrowDown: el => focusManager.moveDown(el)
            };
            onKeyDown = (e: KeyboardEvent) => {
                const move = moves[e.key];
                if (!move || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
                e.preventDefault();
                move(document.activeElement);
            };
            window.addEventListener('keydown', onKeyDown);
        }).catch(err => {
            console.error('[Storybook] TV navigation unavailable', err);
        });
        return () => {
            disposed = true;
            if (onKeyDown) window.removeEventListener('keydown', onKeyDown);
        };
    }, [ isTv ]);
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
    decorators: [ withTheme, withLayout, withTvNavigation ],
    parameters: {
        layout: 'padded',
        viewport: {
            options: {
                mobile: { name: 'Mobile (414×896)', styles: { width: '414px', height: '896px' }, type: 'mobile' },
                tablet: { name: 'Tablet (834×1112)', styles: { width: '834px', height: '1112px' }, type: 'tablet' },
                tv: { name: 'TV (1920×1080)', styles: { width: '1920px', height: '1080px' }, type: 'desktop' }
            }
        },
        a11y: {
            // Report violations in the a11y panel without failing stories
            test: 'todo'
        },
        controls: { expanded: true }
    }
};

export default preview;
