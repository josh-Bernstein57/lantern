import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { CollectionType } from '@jellyfin/sdk/lib/generated-client/models/collection-type';

/** Nav ids that aren't libraries. Libraries use their item id. */
export const NavId = {
    Home: 'home',
    Search: 'search',
    MyList: 'mylist',
    NowPlaying: 'nowplaying',
    Settings: 'settings'
} as const;

/** My List keeps the address of the existing Home's favourites tab. */
export const MY_LIST_HREF = '#/home?tab=1';
export const FAVORITES_HREF = `${MY_LIST_HREF}&view=favorites`;
export const HISTORY_HREF = `${MY_LIST_HREF}&view=history`;

interface CurrentNavParams {
    pathname: string;
    searchParams: URLSearchParams;
    views: BaseItemDto[];
    /** The library an item page belongs to, from its ancestors. */
    ancestorLibraryId?: string | null;
}

/** Which nav item the current page belongs to, so the shell can mark it. */
export function getCurrentNavId({ pathname, searchParams, views, ancestorLibraryId }: CurrentNavParams) {
    if (pathname === '/home') {
        return searchParams.get('tab') === '1' ? NavId.MyList : NavId.Home;
    }
    if (pathname === '/search') return NavId.Search;
    if (pathname === '/queue') return NavId.NowPlaying;
    if (pathname.startsWith('/mypreferences') || pathname === '/userprofile' || pathname === '/quickconnect') return NavId.Settings;

    if (searchParams.get('collectionType') === CollectionType.Livetv) {
        return views.find(view => view.CollectionType === CollectionType.Livetv)?.Id ?? undefined;
    }

    const libraryId = searchParams.get('topParentId') || searchParams.get('parentId') || ancestorLibraryId;
    return views.find(view => view.Id === libraryId)?.Id ?? undefined;
}
