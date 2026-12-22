import AccountCircleRounded from '@mui/icons-material/AccountCircleRounded';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import CloseRounded from '@mui/icons-material/CloseRounded';
import ClosedCaptionRounded from '@mui/icons-material/ClosedCaptionRounded';
import DevicesOtherRounded from '@mui/icons-material/DevicesOtherRounded';
import DnsRounded from '@mui/icons-material/DnsRounded';
import DownloadRounded from '@mui/icons-material/DownloadRounded';
import EditRounded from '@mui/icons-material/EditRounded';
import HomeRounded from '@mui/icons-material/HomeRounded';
import LogoutRounded from '@mui/icons-material/LogoutRounded';
import PaletteRounded from '@mui/icons-material/PaletteRounded';
import MovieFilterRounded from '@mui/icons-material/MovieFilterRounded';
import PeopleAltRounded from '@mui/icons-material/PeopleAltRounded';
import PhonelinkLockRounded from '@mui/icons-material/PhonelinkLockRounded';
import PlayCircleRounded from '@mui/icons-material/PlayCircleRounded';
import SportsEsportsRounded from '@mui/icons-material/SportsEsportsRounded';
import SwapHorizRounded from '@mui/icons-material/SwapHorizRounded';
import type { UserDto } from '@jellyfin/sdk/lib/generated-client/models/user-dto';
import Box from '@mui/material/Box';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Typography from '@mui/material/Typography';
import React, { type FC, type ReactNode, useEffect, useRef } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';

import QuickConnectPage from 'apps/legacy/routes/quickConnect';
import UserProfile from 'apps/legacy/routes/user/userprofile';
import DisplaySettingsForm from 'apps/modern/features/preferences/components/DisplaySettingsForm';
import { appHost } from 'components/apphost';
import focusManager from 'components/focusManager';
import Loading from 'components/loading/LoadingComponent';
import Page from 'components/Page';
import { useLayoutMode } from 'components/ui';
import { AppFeature } from 'constants/appFeature';
import { useUser } from 'hooks/api/useUser';
import { useApi } from 'hooks/useApi';
import { useQuickConnectEnabled } from 'hooks/useQuickConnect';
import globalize from 'lib/globalize';
import shell from 'scripts/shell';
import { TV } from 'themes/lantern/tokens';
import Dashboard from 'utils/dashboard';

import { PAGE_GUTTER } from '../components/Billboard';
import { usePlugin } from '../plugin/usePlugin';
import { forgetProfile, switchProfile } from '../session/profiles';
import ControlsSection from './ControlsSection';
import ExistingForm from './ExistingForm';
import PinSection from './PinSection';
import { canManageDownloads, getSectionHref, getSections, getSectionTitleKey, hasClientSettings, type SectionId } from './sections';

const ICONS: Record<SectionId, ReactNode> = {
    profile: <AccountCircleRounded />,
    quickconnect: <PhonelinkLockRounded />,
    display: <PaletteRounded />,
    home: <HomeRounded />,
    playback: <PlayCircleRounded />,
    subtitles: <ClosedCaptionRounded />,
    controls: <SportsEsportsRounded />
};

interface NavEntry {
    key: string;
    icon: ReactNode;
    label: string;
    href?: string;
    onClick?: () => void;
    isSelected?: boolean;
}

const NavList: FC<{ label: string; entries: NavEntry[]; isTv: boolean; hasChevrons: boolean }> = ({ label, entries, isTv, hasChevrons }) => (
    <List aria-label={label}>
        {entries.map(({ key, icon, label: text, href, onClick, isSelected }) => (
            <ListItem key={key} disablePadding>
                <ListItemButton
                    {...(href ? { component: 'a', href } : { onClick })}
                    selected={isSelected}
                    aria-current={isSelected ? 'page' : undefined}
                    sx={{ borderRadius: '8px', minHeight: isTv ? TV.minTarget : 48 }}
                >
                    <ListItemIcon sx={{ minWidth: isTv ? 56 : 44, color: 'inherit' }}>{icon}</ListItemIcon>
                    <ListItemText primary={text} />
                    {hasChevrons && href && <ChevronRightRounded sx={{ opacity: 0.6 }} />}
                </ListItemButton>
            </ListItem>
        ))}
    </List>
);

/** Things to do rather than to set: this app's own settings, the server's, signing out. */
function getActions(user: UserDto, isOwn: boolean, isTv: boolean, hasRequests: boolean): NavEntry[] {
    const translate = globalize.translate;
    const isAdministrator = user.Policy?.IsAdministrator === true;
    const actions: (NavEntry | false)[] = [
        isOwn && hasRequests && { key: 'requests', icon: <MovieFilterRounded />, label: translate('LanternMyRequests'), href: '#/requests' },
        canManageDownloads() && { key: 'downloads', icon: <DownloadRounded />, label: translate('DownloadManager'), onClick: () => shell.openDownloadManager() },
        hasClientSettings() && { key: 'client', icon: <DevicesOtherRounded />, label: translate('ClientSettings'), onClick: () => shell.openClientSettings() },
        isOwn && isAdministrator && !isTv && { key: 'server', icon: <DnsRounded />, label: translate('ManageServer'), href: '#/dashboard' },
        isOwn && isAdministrator && !isTv && { key: 'metadata', icon: <EditRounded />, label: translate('ManageMetadata'), href: '#/metadata' },
        isOwn && appHost.supports(AppFeature.MultiServer) && { key: 'servers', icon: <SwapHorizRounded />, label: translate('SelectServer'), onClick: () => Dashboard.selectServer() },
        isOwn && {
            key: 'switch',
            icon: <PeopleAltRounded />,
            label: translate('LanternSwitchProfile'),
            onClick: () => {
                void switchProfile(user.ServerId!);
            }
        },
        isOwn && {
            key: 'signout',
            icon: <LogoutRounded />,
            label: translate('ButtonSignOut'),
            onClick: () => {
                forgetProfile(user.ServerId!, user.Id!);
                Dashboard.logout();
            }
        },
        isOwn && appHost.supports(AppFeature.ExitMenu) && { key: 'exit', icon: <CloseRounded />, label: translate('ButtonExitApp'), onClick: () => appHost.exit() }
    ];
    return actions.filter(action => action !== false);
}

const Section: FC<{ id: SectionId; userId: string; isOwn: boolean }> = ({ id, userId, isOwn }) => {
    switch (id) {
        case 'profile': return <><UserProfile />{isOwn && <PinSection />}</>;
        case 'quickconnect': return <QuickConnectPage />;
        case 'display': return <DisplaySettingsForm isAutoSaved />;
        case 'controls': return <ControlsSection />;
        default: return <ExistingForm key={`${id}-${userId}`} name={id} userId={userId} />;
    }
};

const NAV_WIDTH = { desktop: 260, mobile: '100%', tv: 400 } as const;

const headingSx = (isTv: boolean) => ({ color: 'text.primary', fontWeight: 700, fontSize: isTv ? '2.25rem' : '1.75rem' });

/** Makes the existing forms and pages part of this one: full width, no page chrome or card of their own. */
const contentSx = {
    flexGrow: 1,
    minWidth: 0,
    maxWidth: 760,
    // Pages are contained, which leaves them no height once they're in the flow
    '& .page': { position: 'static', contain: 'none !important', minHeight: 0, p: '0 !important', background: 'none' },
    '& form, & .readOnlyContent': { maxWidth: 'none !important', width: '100%', margin: '0 !important' },
    '& .padded-left, & .padded-right, & .padded-bottom-page': { p: '0 !important' },
    '& .verticalSection:first-of-type > .sectionTitle:first-of-type': { mt: 0 }
} as const;

interface SettingsNavProps {
    user: UserDto;
    isOwn: boolean;
    shown?: SectionId;
}

/** The sections, then what this device can do besides: a column, or the whole page on phones. */
const SettingsNav: FC<SettingsNavProps> = ({ user, isOwn, shown }) => {
    const layout = useLayoutMode();
    const isTv = layout === 'tv';
    const isPhone = layout === 'mobile';
    const { data: isQuickConnectEnabled } = useQuickConnectEnabled();
    const { Requests: hasRequests = false } = usePlugin();
    const navRef = useRef<HTMLElement>(null);

    // The remote starts on the open section
    useEffect(() => {
        const start = isTv && navRef.current?.querySelector<HTMLElement>('[aria-current=page]');
        if (start) focusManager.focus(start);
    }, [ isTv, shown ]);

    const entries: NavEntry[] = getSections({ isTv, isOwn, isQuickConnectEnabled: isQuickConnectEnabled === true }).map(info => ({
        key: info.id,
        icon: ICONS[info.id],
        label: globalize.translate(info.titleKey),
        // Profile and Quick Connect go by the address, also for your own
        href: getSectionHref(info, user.Id),
        isSelected: info.id === shown
    }));
    const actions = getActions(user, isOwn, isTv, hasRequests);

    return (
        <Box
            component='nav'
            ref={navRef}
            aria-label={globalize.translate('Settings')}
            sx={{ width: NAV_WIDTH[layout], flexShrink: 0, position: isPhone ? 'static' : 'sticky', top: isTv ? TV.safeAreaY : 88 }}
        >
            <Typography component={shown ? 'p' : 'h1'} sx={{ ...headingSx(isTv), px: 2, mb: 1 }}>
                {isOwn ? globalize.translate('Settings') : user.Name}
            </Typography>
            <NavList label={globalize.translate('Settings')} entries={entries} isTv={isTv} hasChevrons={isPhone} />
            {actions.length > 0 && <Divider sx={{ mx: 2 }} />}
            <NavList label={globalize.translate('HeaderUser')} entries={actions} isTv={isTv} hasChevrons={isPhone} />
        </Box>
    );
};

/**
 * Settings: the sections on the left with the open one beside them; on phones a list, then a section at a time. The
 * forms save as you change them.
 */
const LanternSettings: FC<{ section?: SectionId }> = ({ section }) => {
    const layout = useLayoutMode();
    const isTv = layout === 'tv';
    const isPhone = layout === 'mobile';
    const [ searchParams ] = useSearchParams();
    const { user: currentUser } = useApi();
    const userId = searchParams.get('userId') || currentUser?.Id;
    const { data: user } = useUser({ userId });

    if (!userId || !user) return <Loading />;
    // The list alone on phones; elsewhere there's room for the first section beside it
    if (!section && !isPhone) return <Navigate to={`/userprofile?userId=${userId}`} replace />;

    return (
        <Box
            sx={{ display: 'flex', alignItems: 'flex-start', gap: isTv ? 8 : 6, px: PAGE_GUTTER[layout], pt: isTv ? 0 : 3, pb: 12, boxSizing: 'border-box', width: '100%' }}
        >
            {(!isPhone || !section) && <SettingsNav user={user} isOwn={userId === currentUser?.Id} shown={section} />}
            {section ? (
                <Box sx={contentSx}>
                    <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
                        {isPhone && (
                            <IconButton href='#/mypreferencesmenu' edge='start' color='inherit' aria-label={globalize.translate('Settings')} sx={{ mr: 1 }}>
                                <ArrowBackRounded />
                            </IconButton>
                        )}
                        <Typography component='h1' sx={headingSx(isTv)}>{globalize.translate(getSectionTitleKey(section))}</Typography>
                    </Box>
                    <Section id={section} userId={userId} isOwn={userId === currentUser?.Id} />
                </Box>
            ) : (
                <Page id='myPreferencesMenuPage' title={globalize.translate('Settings')} />
            )}
        </Box>
    );
};

export default LanternSettings;
