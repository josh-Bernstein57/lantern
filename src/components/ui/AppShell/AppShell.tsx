import AppBar from '@mui/material/AppBar';
import BottomNavigation from '@mui/material/BottomNavigation';
import BottomNavigationAction from '@mui/material/BottomNavigationAction';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Toolbar from '@mui/material/Toolbar';
import useScrollTrigger from '@mui/material/useScrollTrigger';
import React, { type FC, type ReactNode, useState } from 'react';

import globalize from 'lib/globalize';
import { MOTION, TV } from 'themes/lantern/tokens';

import { useLayoutMode } from '../layout/useLayoutMode';
import DesktopNav from './DesktopNav';
import TvRail from './TvRail';
import type { NavItem } from './types';

export type { NavItem } from './types';

export interface AppShellProps {
    /** Main destinations: Home, Search, libraries, Favorites. */
    items: NavItem[];
    /** Icon links beside the top bar's actions (desktop) or at the bottom of the rail (TV), such as Settings. */
    secondaryItems?: NavItem[];
    /** Bottom navigation on mobile (at most 5). Defaults to the first 5 `items`. */
    mobileItems?: NavItem[];
    /** The current page's nav item. */
    selectedId?: string;
    /** Brand mark at the start of the top bar (desktop, mobile) or the top of the rail (TV). */
    logo?: ReactNode;
    /** Actions at the end of the top bar, such as search and the user menu. TV has no top bar. */
    topBar?: ReactNode;
    /**
     * Lay the top bar over the top of the page instead of above it, for pages that open with a full-bleed
     * spotlight. It fades from a dark scrim to solid as the page scrolls.
     */
    topBarOverContent?: boolean;
    children: ReactNode;
}

/** Height of the mobile bottom navigation, in px. */
export const BOTTOM_NAV_HEIGHT = 64;

interface TopBarProps {
    logo?: ReactNode;
    nav?: ReactNode;
    actions?: ReactNode;
    overContent: boolean;
}

/** Transparent with a dark scrim at the top of the page, solid once it scrolls. */
const TopBar: FC<TopBarProps> = ({ logo, nav, actions, overContent }) => {
    const scrolled = useScrollTrigger({ disableHysteresis: true, threshold: 8 });
    return (
        <AppBar
            position={overContent ? 'fixed' : 'sticky'}
            elevation={0}
            color='transparent'
            sx={(theme) => ({
                transition: `background-color ${MOTION.durationSlow}ms ${MOTION.easingStandard}`,
                bgcolor: scrolled ? 'background.default' : 'transparent',
                backgroundImage: scrolled ? 'none' : 'linear-gradient(to bottom, rgba(0, 0, 0, 0.6), transparent)',
                ...theme.applyStyles('light', {
                    backgroundImage: 'none',
                    bgcolor: scrolled ? 'background.paper' : 'transparent'
                })
            })}
        >
            <Toolbar sx={{ gap: { xs: 1, md: 3 }, px: { xs: 2, md: 4 } }}>
                {logo}
                {nav}
                <Box sx={{ flexGrow: 1 }} />
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>{actions}</Box>
            </Toolbar>
        </AppBar>
    );
};

/**
 * One navigation model for every layout, in the style of streaming apps. Desktop: a slim top bar with text links
 * that turns solid as the page scrolls. Mobile: a top bar and bottom tabs. TV: an icon rail that expands while it
 * has focus; Left from the first card of a page reaches it through the app's spatial navigation.
 */
const AppShell: FC<AppShellProps> = ({
    items,
    secondaryItems = [],
    mobileItems,
    selectedId,
    logo,
    topBar,
    topBarOverContent = false,
    children
}) => {
    const layout = useLayoutMode();
    const [ tvRailFocused, setTvRailFocused ] = useState(false);

    if (layout === 'tv') {
        return (
            <Box sx={{ display: 'flex' }}>
                <TvRail
                    items={items}
                    secondaryItems={secondaryItems}
                    selectedId={selectedId}
                    logo={logo}
                    expanded={tvRailFocused}
                    onFocusChange={setTvRailFocused}
                />
                <Box
                    component='main'
                    sx={{
                        flexGrow: 1,
                        minWidth: 0,
                        paddingTop: TV.safeAreaY,
                        paddingBottom: TV.safeAreaY,
                        minHeight: '100vh',
                        boxSizing: 'border-box'
                    }}
                >
                    {children}
                </Box>
            </Box>
        );
    }

    if (layout === 'mobile') {
        const bottomItems = (mobileItems ?? items).slice(0, 5);
        return (
            <Box sx={{ minHeight: '100vh', paddingBottom: `calc(${BOTTOM_NAV_HEIGHT}px + env(safe-area-inset-bottom))` }}>
                <TopBar logo={logo} actions={topBar} overContent={topBarOverContent} />
                <Box component='main'>{children}</Box>
                <Box
                    component='nav'
                    aria-label={globalize.translate('HeaderNavigation')}
                    sx={{
                        position: 'fixed',
                        left: 0,
                        right: 0,
                        bottom: 0,
                        zIndex: 'appBar',
                        bgcolor: 'background.paper',
                        boxShadow: 8,
                        paddingBottom: 'env(safe-area-inset-bottom)'
                    }}
                >
                    <BottomNavigation value={selectedId ?? false} showLabels sx={{ height: BOTTOM_NAV_HEIGHT, bgcolor: 'transparent' }}>
                        {bottomItems.map(item => (
                            <BottomNavigationAction
                                key={item.id}
                                value={item.id}
                                label={item.label}
                                icon={item.icon}
                                href={item.href}
                                component='a'
                                aria-current={item.id === selectedId ? 'page' : undefined}
                            />
                        ))}
                    </BottomNavigation>
                </Box>
            </Box>
        );
    }

    return (
        <Box sx={{ minHeight: '100vh' }}>
            <TopBar
                logo={logo}
                nav={<DesktopNav items={items} selectedId={selectedId} />}
                overContent={topBarOverContent}
                actions={(
                    <>
                        {topBar}
                        {secondaryItems.map(item => (
                            <IconButton key={item.id} href={item.href} aria-label={item.label}>
                                {item.icon}
                            </IconButton>
                        ))}
                    </>
                )}
            />
            <Box component='main'>{children}</Box>
        </Box>
    );
};

export default AppShell;
