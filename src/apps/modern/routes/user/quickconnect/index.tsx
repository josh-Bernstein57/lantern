import React, { lazy, Suspense } from 'react';

import layoutManager from 'components/layoutManager';
import QuickConnectPage from 'apps/legacy/routes/quickConnect';

const LanternSettings = lazy(() => import('../../../features/lantern/settings/LanternSettings'));

/** Lantern's settings with the Lantern interface on, the existing page otherwise. */
const Route = () => {
    if (!layoutManager.lantern) return <QuickConnectPage />;
    return (
        <Suspense fallback={null}>
            <LanternSettings section='quickconnect' />
        </Suspense>
    );
};

export default Route;
