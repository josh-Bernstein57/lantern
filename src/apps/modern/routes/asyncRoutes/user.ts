import { AsyncRoute } from 'components/router/AsyncRoute';
import { AppType } from 'constants/appType';

export const ASYNC_USER_ROUTES: AsyncRoute[] = [
    // Lantern's page for films and episodes; the existing page for everything else (see routes/details)
    { path: 'details', type: AppType.Modern },
    { path: 'home', type: AppType.Modern },
    { path: 'homevideos', type: AppType.Modern },
    // Lantern's lists (a genre, a folder…); the existing page with the interface off (see routes/list)
    { path: 'list', type: AppType.Modern },
    // Lantern's Now playing with the lyrics open; the existing page with the interface off (see routes/lyrics)
    { path: 'lyrics', type: AppType.Modern },
    { path: 'livetv', type: AppType.Modern },
    { path: 'movies', type: AppType.Modern },
    { path: 'music', type: AppType.Modern },
    { path: 'books', type: AppType.Modern },
    { path: 'musicvideos', type: AppType.Modern },
    { path: 'boxsets', type: AppType.Modern },
    // Where an invitation to watch together leads
    { path: 'party', type: AppType.Modern },
    { path: 'requests', type: AppType.Modern },
    { path: 'playlists', type: AppType.Modern },
    { path: 'mixed', type: AppType.Modern },
    // Lantern's settings, one page at the existing addresses; the existing pages with the interface off (see routes/user)
    { path: 'mypreferencescontrols', page: 'user/controls', type: AppType.Modern },
    { path: 'mypreferencesdisplay', page: 'user/display', type: AppType.Modern },
    { path: 'mypreferenceshome', page: 'user/home', type: AppType.Modern },
    { path: 'mypreferencesmenu', page: 'user/menu', type: AppType.Modern },
    { path: 'mypreferencesplayback', page: 'user/playback', type: AppType.Modern },
    { path: 'mypreferencessubtitles', page: 'user/subtitles', type: AppType.Modern },
    { path: 'quickconnect', page: 'user/quickconnect', type: AppType.Modern },
    { path: 'userprofile', page: 'user/profile', type: AppType.Modern },
    // Lantern's Now playing; the existing page with the interface off (see routes/queue)
    { path: 'queue', type: AppType.Modern },
    { path: 'search' },
    { path: 'tv', page: 'shows', type: AppType.Modern }
];
