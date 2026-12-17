import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { ItemFields } from '@jellyfin/sdk/lib/generated-client/models/item-fields';
import { OutboundWebSocketMessageType } from '@jellyfin/sdk/lib/websocket';
import { getLibraryApi } from '@jellyfin/sdk/lib/utils/api/library-api';
import { getShowApi } from '@jellyfin/sdk/lib/utils/api/show-api';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect } from 'react';

import { playbackManager } from 'components/playback/playbackmanager';
import { useApi } from 'hooks/useApi';
import Events from 'utils/events';

/** Lists on an item's page, refetched with the item when the user's data changes. */
const DETAILS_QUERY_KINDS = [ 'Items', 'LanternSimilar', 'LanternSeasonEpisodes', 'LanternExtras' ];

const ROW_LIMIT = 16;

/** "More like this", for films and other videos. */
export const useSimilarItems = (item: BaseItemDto) => {
    const { api, user } = useApi();
    const itemId = item.Id;
    return useQuery({
        queryKey: [ 'User', user?.Id, 'LanternSimilar', itemId ],
        queryFn: async ({ signal }) => (await getLibraryApi(api!).getSimilarItems({
            itemId: itemId!,
            userId: user!.Id,
            limit: ROW_LIMIT,
            fields: [ ItemFields.PrimaryImageAspectRatio ]
        }, { signal })).data.Items ?? [],
        enabled: !!api && !!user?.Id && !!itemId && item.Type !== BaseItemKind.Episode
    });
};

/** The other episodes of an episode's season, in order. */
export const useSeasonEpisodes = (item: BaseItemDto) => {
    const { api, user } = useApi();
    const { SeriesId: seriesId, SeasonId: seasonId } = item;
    return useQuery({
        queryKey: [ 'User', user?.Id, 'LanternSeasonEpisodes', seasonId ],
        queryFn: async ({ signal }) => (await getShowApi(api!).getEpisodes({
            seriesId: seriesId!,
            seasonId: seasonId!,
            userId: user!.Id,
            fields: [ ItemFields.PrimaryImageAspectRatio, ItemFields.Overview ]
        }, { signal })).data.Items ?? [],
        enabled: !!api && !!user?.Id && !!seriesId && !!seasonId && item.Type === BaseItemKind.Episode
    });
};

/** Trailers aside, the extras that come with a title: featurettes, deleted scenes, interviews. */
export const useExtras = (item: BaseItemDto) => {
    const { api, user } = useApi();
    const itemId = item.Id;
    return useQuery({
        queryKey: [ 'User', user?.Id, 'LanternExtras', itemId ],
        queryFn: async ({ signal }) => (await getLibraryApi(api!).getSpecialFeatures({
            itemId: itemId!,
            userId: user!.Id
        }, { signal })).data,
        enabled: !!api && !!user?.Id && !!itemId && (item.SpecialFeatureCount ?? 0) > 0
    });
};

/**
 * Refetches the page when the user's data changes (here, on another device or from a menu), and when playback
 * stops, so Resume, progress and watched marks stay right.
 */
export function useRefreshDetails() {
    const queryClient = useQueryClient();
    const { api, user } = useApi();
    const userId = user?.Id;

    const refresh = useCallback(() => {
        void queryClient.invalidateQueries({
            predicate: ({ queryKey }) => (
                queryKey[0] === 'User' && queryKey[1] === userId && DETAILS_QUERY_KINDS.includes(String(queryKey[2]))
            )
        });
    }, [ queryClient, userId ]);

    useEffect(() => {
        Events.on(playbackManager, 'playbackstop', refresh);
        const unsubscribe = api ? [
            api.subscribe([ OutboundWebSocketMessageType.UserDataChanged ], refresh),
            api.subscribe([ OutboundWebSocketMessageType.LibraryChanged ], refresh)
        ] : [];

        return () => {
            Events.off(playbackManager, 'playbackstop', refresh);
            unsubscribe.forEach(stop => {
                stop();
            });
        };
    }, [ api, refresh ]);

    return refresh;
}
