import { start } from './jellyfin.mjs';

export default async () => {
    // Set E2E_KEEP to test against a server that is already running (npm run e2e:server)
    if (process.env.E2E_KEEP) return;
    const { stop } = await import('./jellyfin.mjs');
    await start({ fresh: true });
    return stop;
};
