import { ThemeProvider } from '@mui/material/styles';
import { render } from '@testing-library/react';
import axe from 'axe-core';
import React, { type FC, type PropsWithChildren, type ReactElement } from 'react';
import { expect } from 'vitest';

import appTheme from 'themes';

import type { UiLayout } from './layout/useLayoutMode';

/** Sets the `layout-*` class on <html>, as layoutManager does. */
export function setLayout(layout: UiLayout) {
    const root = document.documentElement;
    [ 'desktop', 'mobile', 'tv' ].forEach(l => {
        root.classList.toggle(`layout-${l}`, l === layout);
    });
}

const Wrapper: FC<PropsWithChildren> = ({ children }) => (
    <ThemeProvider theme={appTheme} defaultMode='dark'>{children}</ThemeProvider>
);

/** Renders inside the app theme, in the given layout. `rerender` keeps the theme. */
export function renderUi(ui: ReactElement, layout: UiLayout = 'desktop') {
    setLayout(layout);
    return render(ui, { wrapper: Wrapper });
}

/**
 * Runs axe accessibility checks. Color contrast is checked separately (themes/lantern/tokens.test.ts) because
 * jsdom doesn't compute colors; `region` is off because components render without a full page around them.
 */
export async function expectNoAxeViolations(container: Element) {
    const results = await axe.run(container, {
        rules: {
            'color-contrast': { enabled: false },
            region: { enabled: false }
        }
    });
    const summary = results.violations.map(v => `${v.id}: ${v.help} (${v.nodes.map(n => n.html).join(', ')})`);
    expect(summary).toEqual([]);
}
