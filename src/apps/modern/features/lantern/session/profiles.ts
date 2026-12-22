import { Api } from '@jellyfin/sdk/lib/api';
import type { AuthenticationResult } from '@jellyfin/sdk/lib/generated-client/models/authentication-result';
import type { UserDto } from '@jellyfin/sdk/lib/generated-client/models/user-dto';
import { getDisplayPreferenceApi } from '@jellyfin/sdk/lib/utils/api/display-preference-api';
import { getUserApi } from '@jellyfin/sdk/lib/utils/api/user-api';

import { ServerConnections } from 'lib/jellyfin-apiclient';
import { persister, queryClient } from 'utils/query/queryClient';

import { getHousehold, getStatus, type HouseholdProfile } from '../plugin/api';
import { PIN_KEY, setUnlocked } from './pin';

/*
 * The people who have signed in on this device and stayed signed in, so that a household can switch between them
 * without passwords. Each keeps their own session with the server.
 */

const PROFILES_KEY = 'lanternProfiles';

export interface SavedProfile {
    id: string;
    name: string;
    imageTag?: string;
    token: string;
}

type Profiles = Record<string, SavedProfile[]>;

function readProfiles(): Profiles {
    try {
        return JSON.parse(localStorage.getItem(PROFILES_KEY) ?? '{}') ?? {};
    } catch {
        return {};
    }
}

export const getSavedProfiles = (serverId?: string | null) => (serverId ? readProfiles()[serverId] ?? [] : []);

function writeProfiles(serverId: string, change: (profiles: SavedProfile[]) => SavedProfile[]) {
    const all = readProfiles();
    localStorage.setItem(PROFILES_KEY, JSON.stringify({ ...all, [serverId]: change(all[serverId] ?? []) }));
}

export function saveProfile({ ServerId: serverId, AccessToken: token, User: user }: AuthenticationResult) {
    if (!serverId || !token || !user?.Id) return;
    const profile = { id: user.Id, name: user.Name ?? '', imageTag: user.PrimaryImageTag ?? undefined, token };
    writeProfiles(serverId, profiles => [ ...profiles.filter(({ id }) => id !== profile.id), profile ]);
}

export const forgetProfile = (serverId: string, userId: string) => (
    writeProfiles(serverId, profiles => profiles.filter(({ id }) => id !== userId))
);

/** The people to show at "Who's watching?": those the server lists, and those saved here that it hides. */
export function mergeProfiles(users: UserDto[], profiles: Pick<SavedProfile, 'id' | 'name' | 'imageTag'>[]): UserDto[] {
    const listed = new Set(users.map(user => user.Id));
    const hidden = profiles.filter(({ id }) => !listed.has(id))
        .map(({ id, name, imageTag }) => ({ Id: id, Name: name, PrimaryImageTag: imageTag }));
    return [ ...users, ...hidden ];
}

export interface OpenedProfile {
    result: AuthenticationResult;
    /** The PIN to ask for first, as stored. */
    pin?: string;
}

const getApiAs = (serverId: string, token: string) => {
    const current = ServerConnections.getApi(serverId);
    if (!current) throw new Error('No server to sign in to');
    return new Api(current.basePath, current.clientInfo, current.deviceInfo, token);
};

export interface Household {
    /** The connection of someone in it who has signed in here, which opens the others' profiles. */
    api: Api;
    members: HouseholdProfile[];
}

/** The household, if the Lantern plugin has one and someone in it has signed in on this device. */
export async function findHousehold(serverId: string): Promise<Household | null> {
    for (const { token } of getSavedProfiles(serverId)) {
        const api = getApiAs(serverId, token);
        try {
            return { api, members: await getHousehold(api) };
        } catch (error) {
            // Not a member (403) or signed out meanwhile (401): someone else here may be
            const status = getStatus(error);
            if (status !== 401 && status !== 403) return null;
        }
    }
    return null;
}

/** Fetches a saved profile. Rejects with a 401 when its session has ended and a password is needed again. */
export async function openProfile(serverId: string, { id, token }: SavedProfile): Promise<OpenedProfile> {
    const api = getApiAs(serverId, token);
    const [ { data: user }, { data: preferences } ] = await Promise.all([
        getUserApi(api).getCurrentUser(),
        getDisplayPreferenceApi(api).getDisplayPreferences({ displayPreferencesId: 'usersettings', userId: id, client: 'emby' })
    ]);
    return {
        result: { ServerId: serverId, AccessToken: token, User: user },
        pin: preferences.CustomPrefs?.[PIN_KEY] || undefined
    };
}

const CREDENTIALS_KEY = 'jellyfin_credentials';

/** Goes to "Who's watching?" without ending this profile's session, and starts the app afresh there. */
export async function switchProfile(serverId: string) {
    setUnlocked(undefined);
    queryClient.clear();
    await persister.removeClient();
    const credentials = JSON.parse(localStorage.getItem(CREDENTIALS_KEY) ?? '{}');
    for (const server of credentials.Servers ?? []) {
        if (server.Id === serverId) {
            server.UserId = null;
            server.AccessToken = null;
        }
    }
    localStorage.setItem(CREDENTIALS_KEY, JSON.stringify(credentials));
    window.location.hash = `#/login?serverid=${serverId}`;
    window.location.reload();
}
