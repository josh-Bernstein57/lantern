import type { Api } from '@jellyfin/sdk';
import type { AuthenticationResult } from '@jellyfin/sdk/lib/generated-client/models/authentication-result';

/*
 * The Lantern plugin's part of the server's API. The plugin is optional: a server without it answers "not found".
 */

export interface PluginInfo {
    Version: string;
    Household: boolean;
    Requests: boolean;
    Search: boolean;
    Recaps: boolean;
}

export type TitleState = 'None' | 'Pending' | 'Processing' | 'Partial' | 'Available' | 'Declined';

export interface RequestTitle {
    /** At TMDB. */
    Id: number;
    Type: 'movie' | 'tv';
    Name: string;
    Year?: number | null;
    Overview?: string | null;
    PosterPath?: string | null;
    State: TitleState;
    /** In the library, once it's there. */
    ItemId?: string | null;
}

export interface RequestSeason {
    Number: number;
    Name: string;
    Episodes: number;
    State: TitleState;
}

export interface HouseholdProfile {
    Id: string;
    Name: string;
    PrimaryImageTag?: string | null;
    HasPin: boolean;
    /** Only opens with the password (an administrator without a PIN). */
    NeedsPassword: boolean;
}

interface CallOptions {
    method?: 'GET' | 'POST';
    params?: Record<string, string>;
    data?: unknown;
    signal?: AbortSignal;
}

async function call<T>(api: Api, path: string, { method = 'GET', params, data, signal }: CallOptions = {}) {
    const response = await api.axiosInstance.request<T>({
        url: api.getUri(`/Lantern/${path}`, params),
        method,
        data,
        signal,
        headers: { Authorization: api.authorizationHeader }
    });
    return response.data;
}

/** The status the server refused a call with, if it answered at all. */
export const getStatus = (error: unknown) => (error as { response?: { status?: number } } | undefined)?.response?.status;

/** What the plugin can do here, or null without the plugin. */
export async function getPluginInfo(api: Api, signal?: AbortSignal): Promise<PluginInfo | null> {
    try {
        return await call<PluginInfo>(api, 'Info', { signal });
    } catch (error) {
        if (getStatus(error) === 404) return null;
        throw error;
    }
}

export const searchByDescription = (api: Api, query: string, signal?: AbortSignal) => call<string[]>(api, 'Search', { params: { query }, signal });

/** Undefined when there's nothing to go by, such as a film without subtitles. */
export const writeRecap = async (api: Api, itemId: string, language: string, signal?: AbortSignal) => (
    (await call<{ Text?: string } | ''>(api, `Recap/${itemId}`, { method: 'POST', params: { language }, signal }) || undefined)?.Text
);

export const searchTitles = (api: Api, query: string, signal?: AbortSignal) => call<RequestTitle[]>(api, 'Requests/Search', { params: { query }, signal });
export const getOwnRequests = (api: Api, signal?: AbortSignal) => call<RequestTitle[]>(api, 'Requests', { signal });
export const getSeasons = (api: Api, id: number, signal?: AbortSignal) => call<RequestSeason[]>(api, `Requests/Shows/${id}/Seasons`, { signal });
export const requestTitle = (api: Api, { Id, Type }: RequestTitle, seasons?: number[]) => (
    call<TitleState>(api, 'Requests', { method: 'POST', data: { Id, Type, Seasons: seasons } })
);

export const getHousehold = (api: Api) => call<HouseholdProfile[]>(api, 'Profiles');
export const openHouseholdProfile = (api: Api, id: string, pin?: string) => (
    call<AuthenticationResult>(api, `Profiles/${id}/Open`, { method: 'POST', data: { Pin: pin } })
);
