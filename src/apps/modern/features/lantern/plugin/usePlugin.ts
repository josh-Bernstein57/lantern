import { ImageType } from '@jellyfin/sdk/lib/generated-client/models/image-type';
import { getLibraryApi } from '@jellyfin/sdk/lib/utils/api/library-api';
import { useQuery } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';

import { getPluginInfo, type PluginInfo, searchByDescription, searchTitles } from './api';

const MINUTE = 60 * 1000;

/** What the Lantern plugin can do on this server; nothing while that's unknown or without it. */
export function usePlugin(): Partial<PluginInfo> {
    const { api, user } = useApi();
    const { data } = useQuery({
        queryKey: [ 'User', user?.Id, 'LanternPlugin' ],
        queryFn: ({ signal }) => getPluginInfo(api!, signal),
        enabled: !!api && !!user,
        retry: false,
        staleTime: 10 * MINUTE
    });
    return data ?? {};
}

/** Shorter searches are names, not descriptions. */
const MIN_WORDS = 3;

/** The films and shows a description fits, the best first. */
export function useDescriptionSearch(query: string, isWanted: boolean) {
    const { api, user } = useApi();
    const userId = user?.Id;
    const text = query.trim();
    return useQuery({
        queryKey: [ 'User', userId, 'LanternDescriptionSearch', text ],
        queryFn: async ({ signal }) => {
            const ids = await searchByDescription(api!, text, signal);
            if (!ids.length) return [];
            const { data } = await getLibraryApi(api!).getItems({ userId, ids, enableImageTypes: [ ImageType.Primary, ImageType.Backdrop, ImageType.Thumb ] }, { signal });
            const order = new Map(ids.map((id, index) => [ id.replace(/-/g, ''), index ]));
            return (data.Items ?? []).sort((a, b) => (order.get(a.Id!) ?? 0) - (order.get(b.Id!) ?? 0));
        },
        enabled: isWanted && !!api && !!userId && text.split(/\s+/).length >= MIN_WORDS,
        retry: false,
        staleTime: 5 * MINUTE
    });
}

/** The key of everything about requests, to fetch again after making one. */
export const REQUESTS_KEY = 'LanternRequests';

/** Films and shows by name, whether or not they're in the library. */
export function useTitleSearch(query: string, isWanted: boolean) {
    const { api, user } = useApi();
    const text = query.trim();
    return useQuery({
        queryKey: [ 'User', user?.Id, REQUESTS_KEY, 'search', text ],
        queryFn: ({ signal }) => searchTitles(api!, text, signal),
        enabled: isWanted && !!api && !!user && text.length > 1,
        retry: false,
        staleTime: MINUTE
    });
}
