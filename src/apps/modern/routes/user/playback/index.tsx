import React, { lazy, Suspense } from 'react';

import layoutManager from 'components/layoutManager';
import ViewManagerPage from 'components/viewManager/ViewManagerPage';

const LanternSettings = lazy(() => import('../../../features/lantern/settings/LanternSettings'));

/** Lantern's settings with the Lantern interface on, the existing page otherwise. */
const Route = () => {
    if (!layoutManager.lantern) return <ViewManagerPage controller='user/playback/index' view='user/playback/index.html' />;
    return (
        <Suspense fallback={null}>
            <LanternSettings section='playback' />
        </Suspense>
    );
};

export default Route;
