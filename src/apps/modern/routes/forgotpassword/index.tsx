import React, { lazy, Suspense } from 'react';

import layoutManager from 'components/layoutManager';

import ExistingPage from 'apps/legacy/routes/session/forgotPassword';

const ForgotPasswordPage = lazy(() => import('../../features/lantern/session/ForgotPasswordPage'));

/** Lantern's page with the Lantern interface on, the existing page otherwise. */
const Route = () => {
    if (!layoutManager.lantern) return <ExistingPage />;
    return (
        <Suspense fallback={null}>
            <ForgotPasswordPage />
        </Suspense>
    );
};

export default Route;
