import { AppType } from 'constants/appType';
import { AsyncRoute } from 'components/router/AsyncRoute';

// Lantern's pages before sign-in; each shows the existing page with the interface off (see routes/)
export const ASYNC_PUBLIC_ROUTES: AsyncRoute[] = [
    { path: 'addserver', type: AppType.Modern },
    { path: 'forgotpassword', type: AppType.Modern },
    { path: 'forgotpasswordpin', type: AppType.Modern },
    { path: 'login', type: AppType.Modern },
    { path: 'selectserver', type: AppType.Modern }
];
