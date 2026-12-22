import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import BookmarkRounded from '@mui/icons-material/BookmarkRounded';
import GraphicEqRounded from '@mui/icons-material/GraphicEqRounded';
import HomeRounded from '@mui/icons-material/HomeRounded';
import SearchRounded from '@mui/icons-material/SearchRounded';
import SettingsRounded from '@mui/icons-material/SettingsRounded';
import Box from '@mui/material/Box';
import React, { type FC, type PropsWithChildren, useMemo } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';

import LibraryIcon from 'apps/modern/components/LibraryIcon';
import RemotePlayButton from 'apps/modern/components/AppToolbar/RemotePlayButton';
import SearchButton from 'apps/modern/components/AppToolbar/SearchButton';
import SyncPlayButton from 'apps/modern/components/AppToolbar/SyncPlayButton';
import { useAncestors } from 'apps/modern/features/libraries/hooks/api/useAncestors';
import bannerOnDark from 'assets/img/brand/banner-light.svg';
import bannerOnLight from 'assets/img/brand/banner-dark.svg';
import brandIcon from 'assets/img/brand/icon.svg';
import { appRouter } from 'components/router/appRouter';
import UserMenuButton from 'components/toolbar/UserMenuButton';
import { AppShell, type NavItem, useLayoutMode } from 'components/ui';
import { useUserViews } from 'hooks/api/useUserViews';
import globalize from 'lib/globalize';

import NowPlayingBar from '../player/NowPlayingBar';
import { useTvNowPlaying } from '../player/useTvNowPlaying';
import UndoToast from './UndoToast';
import { getCurrentNavId, MY_LIST_HREF, NavId } from '../utils/navigation';

/** Libraries in the mobile tab bar, beside Home, Search and My List (five tabs at most). */
const MOBILE_LIBRARY_TABS = 2;

const Logo: FC<{ iconOnly: boolean }> = ({ iconOnly }) => {
    if (iconOnly) {
        return <Box component='img' src={brandIcon} alt='Lantern' sx={{ width: 48, height: 48, display: 'block' }} />;
    }
    const height = { xs: 28, md: 32 };
    return (
        <Box
            component='a'
            href='#/home'
            aria-label={`Lantern, ${globalize.translate('Home')}`}
            sx={{ display: 'flex', flexShrink: 0, borderRadius: 1 }}
        >
            {/* The light-text banner on dark pages and artwork; the dark-text one in the light scheme */}
            <Box
                component='img'
                src={bannerOnDark}
                alt=''
                sx={theme => ({ height, display: 'block', ...theme.applyStyles('light', { display: 'none' }) })}
            />
            <Box
                component='img'
                src={bannerOnLight}
                alt=''
                sx={theme => ({ height, display: 'none', ...theme.applyStyles('light', { display: 'block' }) })}
            />
        </Box>
    );
};

/** The bottom bar has room for two libraries: films and shows if there are any, or the first ones. */
const getMobileLibraries = (views: BaseItemDto[]) => {
    const rank = ({ CollectionType: type }: BaseItemDto) => (type === 'movies' || type === 'tvshows' ? 0 : 1);
    return views.filter(view => view.Id).sort((a, b) => rank(a) - rank(b)).slice(0, MOBILE_LIBRARY_TABS);
};

/**
 * The Lantern interface's navigation around every signed-in page: a top bar over the content on desktop, bottom
 * tabs on mobile and an icon rail on TV. Libraries come from the server; the current page's entry is marked.
 */
const LanternShell: FC<PropsWithChildren> = ({ children }) => {
    const layout = useLayoutMode();
    const location = useLocation();
    const [ searchParams ] = useSearchParams();
    const { data: userViews } = useUserViews();
    const { data: ancestors } = useAncestors({ itemId: searchParams.get('id') || undefined });

    const views = useMemo(() => userViews?.Items ?? [], [ userViews ]);
    const ancestorLibraryId = ancestors?.find(ancestor => ancestor.Type === 'CollectionFolder')?.Id;
    const selectedId = getCurrentNavId({ pathname: location.pathname, searchParams, views, ancestorLibraryId });
    // Home opens with a full-bleed billboard, so the bar lies over it there
    const isHome = location.pathname === '/home' && searchParams.get('tab') !== '1';
    const isMusicPlaying = useTvNowPlaying(layout === 'tv', location.pathname);

    const nav = useMemo(() => {
        const home: NavItem = { id: NavId.Home, label: globalize.translate('Home'), icon: <HomeRounded />, href: '#/home' };
        const search: NavItem = { id: NavId.Search, label: globalize.translate('Search'), icon: <SearchRounded />, href: '#/search' };
        const myList: NavItem = { id: NavId.MyList, label: globalize.translate('LanternMyList'), icon: <BookmarkRounded />, href: MY_LIST_HREF };
        const libraries: NavItem[] = views.filter(view => view.Id).map(view => ({
            id: view.Id!,
            label: view.Name ?? '',
            icon: <LibraryIcon item={view} />,
            href: appRouter.getRouteUrl(view, { context: view.CollectionType })
        }));
        // TV has no mini-player: while music plays, the rail leads back to it
        const nowPlaying: NavItem[] = isMusicPlaying ? [
            { id: NavId.NowPlaying, label: globalize.translate('LanternNowPlaying'), icon: <GraphicEqRounded />, href: '#/queue' }
        ] : [];
        const settings: NavItem = { id: NavId.Settings, label: globalize.translate('Settings'), icon: <SettingsRounded />, href: '#/mypreferencesmenu' };

        return {
            // Desktop has a search button in the bar; TV has no bar, so Search goes in the rail
            items: layout === 'tv' ? [ home, ...nowPlaying, search, ...libraries, myList ] : [ home, ...libraries, myList ],
            mobileItems: [ home, search, ...getMobileLibraries(views).map(view => libraries.find(({ id }) => id === view.Id)!), myList ],
            secondaryItems: layout === 'tv' ? [ settings ] : []
        };
    }, [ isMusicPlaying, layout, views ]);

    const topBar = layout === 'mobile' ? (
        <>
            <RemotePlayButton />
            <UserMenuButton />
        </>
    ) : (
        <>
            <SyncPlayButton />
            <RemotePlayButton />
            <SearchButton />
            <UserMenuButton />
        </>
    );

    return (
        <AppShell
            items={nav.items}
            mobileItems={nav.mobileItems}
            secondaryItems={nav.secondaryItems}
            selectedId={selectedId}
            logo={<Logo iconOnly={layout === 'tv'} />}
            topBar={topBar}
            topBarOverContent={isHome}
        >
            {children}
            <NowPlayingBar />
            <UndoToast />
        </AppShell>
    );
};

export default LanternShell;
