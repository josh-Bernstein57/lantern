import React, { lazy, Suspense } from 'react';

import layoutManager from 'components/layoutManager';
import ViewManagerPage from 'components/viewManager/ViewManagerPage';

const LoginPage = lazy(() => import('../../features/lantern/session/LoginPage'));

/** Sign in: Lantern's page with the Lantern interface on, the existing page (same controller and view) otherwise. */
const Login = () => {
    if (!layoutManager.lantern) {
        return <ViewManagerPage controller='session/login/index' view='session/login/index.html' />;
    }
    return (
        <Suspense fallback={null}>
            <LoginPage />
        </Suspense>
    );
};

export default Login;
