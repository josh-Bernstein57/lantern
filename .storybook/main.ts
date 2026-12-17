/* eslint-disable compat/compat -- Storybook config runs in Node, not in the browsers the app targets */
import { fileURLToPath } from 'node:url';

import type { StorybookConfig } from '@storybook/react-vite';
import type { Plugin } from 'vite';

/** App modules that drag in the whole app (server connection, legacy dialogs), swapped for small stand-ins. */
const SHIMS: [RegExp, string][] = [
    [ /src[\\/]lib[\\/]globalize[\\/]index\.js$/, fileURLToPath(new URL('./shims/globalize.ts', import.meta.url)) ],
    [ /src[\\/]components[\\/]scrollManager\.js$/, fileURLToPath(new URL('./shims/scrollManager.ts', import.meta.url)) ]
];

const shimPlugin: Plugin = {
    name: 'lantern-storybook-shims',
    enforce: 'pre',
    async resolveId(source, importer, options) {
        const resolved = await this.resolve(source, importer, { ...options, skipSelf: true });
        if (!resolved) return null;
        const shim = SHIMS.find(([ pattern ]) => pattern.test(resolved.id));
        return shim ? shim[1] : null;
    }
};

/**
 * Lantern component workshop.
 * Uses the project's vite.config.ts (tsconfig paths) so stories import modules the same way the app does.
 */
const config: StorybookConfig = {
    stories: [ '../src/**/*.stories.@(ts|tsx)' ],
    addons: [ '@storybook/addon-a11y' ],
    framework: {
        name: '@storybook/react-vite',
        options: {}
    },
    staticDirs: [ { from: '../src/assets', to: '/assets' } ],
    core: {
        disableTelemetry: true
    },
    viteFinal: viteConfig => ({
        ...viteConfig,
        plugins: [ shimPlugin, ...(viteConfig.plugins ?? []) ]
    })
};

export default config;

/* eslint-enable compat/compat */
