import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { ItemFields } from '@jellyfin/sdk/lib/generated-client/models/item-fields';
import { ItemSortBy } from '@jellyfin/sdk/lib/generated-client/models/item-sort-by';
import { SortOrder } from '@jellyfin/sdk/lib/generated-client/models/sort-order';
import { OutboundWebSocketMessageType } from '@jellyfin/sdk/lib/websocket';
import { getLibraryApi } from '@jellyfin/sdk/lib/utils/api/library-api';
import { getShowApi } from '@jellyfin/sdk/lib/utils/api/show-api';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect } from 'react';

import { playbackManager } from 'components/playback/playbackmanager';
import { useApi } from 'hooks/useApi';
import Events from 'utils/events';

/** Lists on an item's page, refetched with the item when the user's data changes. */
const DETAILS_QUERY_KINDS = [
    'Items', 'LanternSimilar', 'LanternEpisodes', 'LanternSeasons', 'LanternNextUp', 'LanternExtras', 'LanternTracks',
    'LanternArtistAlbums', 'LanternPersonItems', 'LanternChildren', 'LanternPlaylist', 'LanternSchedule', 'LanternSeriesTimer'
];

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

/** A season's episodes, in order. */
export const useEpisodes = (seriesId?: string | null, seasonId?: string | null) => {
    const { api, user } = useApi();
    return useQuery({
        queryKey: [ 'User', user?.Id, 'LanternEpisodes', seasonId ],
        queryFn: async ({ signal }) => (await getShowApi(api!).getEpisodes({
            seriesId: seriesId!,
            seasonId: seasonId!,
            userId: user!.Id,
            fields: [ ItemFields.PrimaryImageAspectRatio, ItemFields.Overview ]
        }, { signal })).data.Items ?? [],
        enabled: !!api && !!user?.Id && !!seriesId && !!seasonId,
        // Switching seasons keeps the last one's episodes on screen until the new ones arrive, so the page doesn't jump
        placeholderData: keepPreviousData
    });
};

/** The other episodes of an episode's season. */
export const useSeasonEpisodes = (item: BaseItemDto) => (
    useEpisodes(item.Type === BaseItemKind.Episode ? item.SeriesId : undefined, item.SeasonId)
);

/** A show's seasons, specials included, in order. */
export const useSeasons = (seriesId?: string | null) => {
    const { api, user } = useApi();
    return useQuery({
        queryKey: [ 'User', user?.Id, 'LanternSeasons', seriesId ],
        queryFn: async ({ signal }) => (await getShowApi(api!).getSeasons({
            seriesId: seriesId!,
            userId: user!.Id
        }, { signal })).data.Items ?? [],
        enabled: !!api && !!user?.Id && !!seriesId
    });
};

/** The episode to watch next in a show: the one in progress, or the first not yet watched. */
export const useNextEpisode = (seriesId?: string | null) => {
    const { api, user } = useApi();
    return useQuery({
        queryKey: [ 'User', user?.Id, 'LanternNextUp', seriesId ],
        queryFn: async ({ signal }) => (await getShowApi(api!).getNextUp({
            seriesId: seriesId!,
            userId: user!.Id,
            limit: 1,
            // The files, for the show's picture and sound marks
            fields: [ ItemFields.MediaSourceCount, ItemFields.MediaSources ],
            enableResumable: true,
            enableTotalRecordCount: false
        }, { signal })).data.Items?.[0] ?? null,
        enabled: !!api && !!user?.Id && !!seriesId
    });
};

/** An album's tracks, in disc and track order. */
export const useAlbumTracks = (albumId?: string | null) => {
    const { api, user } = useApi();
    return useQuery({
        queryKey: [ 'User', user?.Id, 'LanternTracks', albumId ],
        queryFn: async ({ signal }) => (await getLibraryApi(api!).getItems({
            userId: user!.Id,
            parentId: albumId!,
            includeItemTypes: [ BaseItemKind.Audio ],
            recursive: true,
            sortBy: [ ItemSortBy.ParentIndexNumber, ItemSortBy.IndexNumber, ItemSortBy.SortName ]
        }, { signal })).data.Items ?? [],
        enabled: !!api && !!user?.Id && !!albumId
    });
};

/**
 * An artist's albums, newest first: their own (`albumArtistIds`), or those they only appear on
 * (`contributingArtistIds`, less their own).
 */
export const useArtistAlbums = (artistId?: string | null, kind: 'own' | 'appearsOn' = 'own') => {
    const { api, user } = useApi();
    return useQuery({
        queryKey: [ 'User', user?.Id, 'LanternArtistAlbums', artistId, kind ],
        queryFn: async ({ signal }) => {
            const items = (await getLibraryApi(api!).getItems({
                userId: user!.Id,
                ...(kind === 'own' ? { albumArtistIds: [ artistId! ] } : { contributingArtistIds: [ artistId! ] }),
                includeItemTypes: [ BaseItemKind.MusicAlbum ],
                recursive: true,
                sortBy: [ ItemSortBy.ProductionYear, ItemSortBy.PremiereDate, ItemSortBy.SortName ],
                sortOrder: [ SortOrder.Descending, SortOrder.Descending, SortOrder.Ascending ],
                fields: [ ItemFields.PrimaryImageAspectRatio ]
            }, { signal })).data.Items ?? [];
            return kind === 'own' ? items : items.filter(album => !album.AlbumArtists?.some(artist => artist.Id === artistId));
        },
        enabled: !!api && !!user?.Id && !!artistId
    });
};

/** What a person is in, of one kind (films, shows, episodes), newest first. */
export const usePersonItems = (personId: string | null | undefined, kind: BaseItemKind) => {
    const { api, user } = useApi();
    return useQuery({
        queryKey: [ 'User', user?.Id, 'LanternPersonItems', personId, kind ],
        queryFn: async ({ signal }) => (await getLibraryApi(api!).getItems({
            userId: user!.Id,
            personIds: [ personId! ],
            includeItemTypes: [ kind ],
            recursive: true,
            sortBy: [ ItemSortBy.PremiereDate, ItemSortBy.ProductionYear, ItemSortBy.SortName ],
            sortOrder: [ SortOrder.Descending, SortOrder.Descending, SortOrder.Ascending ],
            fields: [ ItemFields.PrimaryImageAspectRatio ]
        }, { signal })).data.Items ?? [],
        enabled: !!api && !!user?.Id && !!personId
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
            api.subscribe([ OutboundWebSocketMessageType.LibraryChanged ], refresh),
            api.subscribe([ OutboundWebSocketMessageType.TimerCreated ], refresh),
            api.subscribe([ OutboundWebSocketMessageType.TimerCancelled ], refresh),
            api.subscribe([ OutboundWebSocketMessageType.SeriesTimerCreated ], refresh),
            api.subscribe([ OutboundWebSocketMessageType.SeriesTimerCancelled ], refresh)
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
