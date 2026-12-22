import React, { lazy, Suspense } from 'react';

import layoutManager from 'components/layoutManager';
import ViewManagerPage from 'components/viewManager/ViewManagerPage';

const SelectServerPage = lazy(() => import('../../features/lantern/session/SelectServerPage'));

/** Lantern's page with the Lantern interface on, the existing page otherwise. */
const Route = () => {
    if (!layoutManager.lantern) return <ViewManagerPage controller='session/selectServer/index' view='session/selectServer/index.html' />;
    return (
        <Suspense fallback={null}>
            <SelectServerPage />
        </Suspense>
    );
};

export default Route;
