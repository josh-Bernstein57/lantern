/// <reference types="vitest" />
/// <reference types="vite/client" />
import { defineConfig } from 'vite';
import tsconfigPaths from 'vite-tsconfig-paths';

export default defineConfig({
    plugins: [ tsconfigPaths() ],
    test: {
        coverage: {
            include: [ 'src' ]
        },
        // Not e2e/: those are browser tests, which Playwright runs
        dir: 'src',
        environment: 'jsdom',
        restoreMocks: true,
        setupFiles: [ 'src/test/setup.ts' ]
    }
});
