import React, { lazy, Suspense } from 'react';

import layoutManager from 'components/layoutManager';
import UserProfile from 'apps/legacy/routes/user/userprofile';

const LanternSettings = lazy(() => import('../../../features/lantern/settings/LanternSettings'));

/** Lantern's settings with the Lantern interface on, the existing page otherwise. */
const Route = () => {
    if (!layoutManager.lantern) return <UserProfile />;
    return (
        <Suspense fallback={null}>
            <LanternSettings section='profile' />
        </Suspense>
    );
};

export default Route;
