import type { StorybookConfig } from '@storybook/react-vite';

/**
 * Lantern component workshop.
 * Uses the project's vite.config.ts (tsconfig paths) so stories import modules the same way the app does.
 */
const config: StorybookConfig = {
    stories: [ '../src/**/*.stories.@(ts|tsx)' ],
    framework: {
        name: '@storybook/react-vite',
        options: {}
    },
    staticDirs: [ { from: '../src/assets', to: '/assets' } ],
    core: {
        disableTelemetry: true
    }
};

export default config;
