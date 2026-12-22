import React, { lazy, Suspense } from 'react';

import layoutManager from 'components/layoutManager';
import UserSettingsPage from 'apps/legacy/routes/user/settings';

const LanternSettings = lazy(() => import('../../../features/lantern/settings/LanternSettings'));

/** Lantern's settings with the Lantern interface on, the existing page otherwise. */
const Route = () => {
    if (!layoutManager.lantern) return <UserSettingsPage />;
    return (
        <Suspense fallback={null}>
            <LanternSettings />
        </Suspense>
    );
};

export default Route;
