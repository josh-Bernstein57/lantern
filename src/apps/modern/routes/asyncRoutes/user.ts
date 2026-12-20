import { AsyncRoute } from 'components/router/AsyncRoute';
import { AppType } from 'constants/appType';

export const ASYNC_USER_ROUTES: AsyncRoute[] = [
    // Lantern's page for films and episodes; the existing page for everything else (see routes/details)
    { path: 'details', type: AppType.Modern },
    { path: 'home', type: AppType.Modern },
    { path: 'homevideos', type: AppType.Modern },
    { path: 'livetv', type: AppType.Modern },
    { path: 'movies', type: AppType.Modern },
    { path: 'music', type: AppType.Modern },
    { path: 'books', type: AppType.Modern },
    { path: 'musicvideos', type: AppType.Modern },
    { path: 'boxsets', type: AppType.Modern },
    { path: 'playlists', type: AppType.Modern },
    { path: 'mixed', type: AppType.Modern },
    { path: 'mypreferencesdisplay', page: 'user/display', type: AppType.Modern },
    { path: 'mypreferencesmenu', page: 'user/settings' },
    // Lantern's Now playing; the existing page with the interface off (see routes/queue)
    { path: 'queue', type: AppType.Modern },
    { path: 'quickconnect', page: 'quickConnect' },
    { path: 'search' },
    { path: 'tv', page: 'shows', type: AppType.Modern },
    { path: 'userprofile', page: 'user/userprofile' }
];
