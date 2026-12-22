/// <reference types="vitest" />
/// <reference types="vite/client" />
import { defineConfig } from 'vite';
import { configDefaults } from 'vitest/config';
import tsconfigPaths from 'vite-tsconfig-paths';

export default defineConfig({
    plugins: [ tsconfigPaths() ],
    test: {
        coverage: {
            include: [ 'src' ]
        },
        // e2e/ has browser tests, which Playwright runs
        exclude: [ ...configDefaults.exclude, 'e2e/**' ],
        environment: 'jsdom',
        restoreMocks: true,
        setupFiles: [ 'src/test/setup.ts' ]
    }
});
