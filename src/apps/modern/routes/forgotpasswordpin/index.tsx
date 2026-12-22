import React, { lazy, Suspense } from 'react';

import layoutManager from 'components/layoutManager';
import ViewManagerPage from 'components/viewManager/ViewManagerPage';

const ForgotPasswordPage = lazy(() => import('../../features/lantern/session/ForgotPasswordPage'));

/** Lantern's page with the Lantern interface on, the existing page otherwise. */
const Route = () => {
    if (!layoutManager.lantern) return <ViewManagerPage controller='session/resetPassword/index' view='session/resetPassword/index.html' />;
    return (
        <Suspense fallback={null}>
            <ForgotPasswordPage startsAtPin />
        </Suspense>
    );
};

export default Route;
