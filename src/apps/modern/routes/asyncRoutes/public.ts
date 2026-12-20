import { AppType } from 'constants/appType';
import { AsyncRoute } from 'components/router/AsyncRoute';

export const ASYNC_PUBLIC_ROUTES: AsyncRoute[] = [
    { path: 'forgotpassword', page: 'session/forgotPassword' },
    // Lantern's sign-in; the existing page with the interface off (see routes/login)
    { path: 'login', type: AppType.Modern }
];
