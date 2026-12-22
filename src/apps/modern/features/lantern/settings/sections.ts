import { appHost } from 'components/apphost';
import { AppFeature } from 'constants/appFeature';
import browser from 'scripts/browser';
import keyboardNavigation from 'scripts/keyboardNavigation';

export type SectionId = 'profile' | 'quickconnect' | 'display' | 'home' | 'playback' | 'subtitles' | 'controls';

export interface SectionInfo {
    id: SectionId;
    /** The same address as the existing page, so links and bookmarks go on working. */
    path: string;
    titleKey: string;
}

const SECTIONS: SectionInfo[] = [
    { id: 'profile', path: '/userprofile', titleKey: 'Profile' },
    { id: 'display', path: '/mypreferencesdisplay', titleKey: 'Display' },
    { id: 'home', path: '/mypreferenceshome', titleKey: 'Home' },
    { id: 'playback', path: '/mypreferencesplayback', titleKey: 'TitlePlayback' },
    { id: 'subtitles', path: '/mypreferencessubtitles', titleKey: 'Subtitles' },
    { id: 'controls', path: '/mypreferencescontrols', titleKey: 'Controls' },
    { id: 'quickconnect', path: '/quickconnect', titleKey: 'QuickConnect' }
];

interface Availability {
    isTv: boolean;
    /** Your own settings, not another person's opened from the dashboard. */
    isOwn: boolean;
    isQuickConnectEnabled: boolean;
}

/** The sections this device and server have something to set in. */
export function getSections({ isTv, isOwn, isQuickConnectEnabled }: Availability) {
    return SECTIONS.filter(({ id }) => {
        if (id === 'quickconnect') return isQuickConnectEnabled;
        if (id === 'controls') return isOwn && !browser.mobile && (isTv || keyboardNavigation.canEnableGamepad());
        return true;
    });
}

export const getSectionTitleKey = (id: SectionId) => SECTIONS.find(section => section.id === id)?.titleKey ?? 'Settings';

/** A section's address, keeping whose settings they are when an administrator opened them. */
export function getSectionHref({ path }: SectionInfo, userId?: string | null) {
    const query = userId ? `?userId=${encodeURIComponent(userId)}` : '';
    return `#${path}${query}`;
}

export const canManageDownloads = () => appHost.supports(AppFeature.DownloadManagement);
export const hasClientSettings = () => appHost.supports(AppFeature.ClientSettings);
