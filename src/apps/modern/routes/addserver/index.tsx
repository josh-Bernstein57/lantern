import React, { lazy, Suspense } from 'react';

import layoutManager from 'components/layoutManager';
import ViewManagerPage from 'components/viewManager/ViewManagerPage';

const AddServerPage = lazy(() => import('../../features/lantern/session/AddServerPage'));

/** Lantern's page with the Lantern interface on, the existing page otherwise. */
const Route = () => {
    if (!layoutManager.lantern) return <ViewManagerPage controller='session/addServer/index' view='session/addServer/index.html' />;
    return (
        <Suspense fallback={null}>
            <AddServerPage />
        </Suspense>
    );
};

export default Route;
