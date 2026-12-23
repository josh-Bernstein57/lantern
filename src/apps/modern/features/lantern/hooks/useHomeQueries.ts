import type { Api } from '@jellyfin/sdk';
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { ImageType } from '@jellyfin/sdk/lib/generated-client/models/image-type';
import { ItemFields } from '@jellyfin/sdk/lib/generated-client/models/item-fields';
import { MediaType } from '@jellyfin/sdk/lib/generated-client/models/media-type';
import { ItemFilter } from '@jellyfin/sdk/lib/generated-client/models/item-filter';
import { ItemSortBy } from '@jellyfin/sdk/lib/generated-client/models/item-sort-by';
import { SortOrder } from '@jellyfin/sdk/lib/generated-client/models/sort-order';
import { getArtistApi } from '@jellyfin/sdk/lib/utils/api/artist-api';
import { getLibraryApi } from '@jellyfin/sdk/lib/utils/api/library-api';
import { getPersonApi } from '@jellyfin/sdk/lib/utils/api/person-api';
import { getUserDataApi } from '@jellyfin/sdk/lib/utils/api/user-data-api';
import { keepPreviousData, queryOptions, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { getLatestMediaQuery } from 'apps/legacy/features/libraries/api/useLatestMedia';
import { getNextUpQuery } from 'apps/legacy/features/libraries/api/useNextUp';
import { getResumeItemsQuery } from 'apps/legacy/features/libraries/api/useResumeItems';
import { getRecommendedProgramsQuery } from 'apps/legacy/features/liveTv/api/useRecommendedPrograms';
import { getRecordingsQuery } from 'apps/legacy/features/liveTv/api/useRecordings';
import { useApi } from 'hooks/useApi';
import * as userSettings from 'scripts/settings/userSettings';
import { toIsoDateOnlyString } from 'utils/date';

import { isHiddenFromNextUp } from '../utils/preferences';
import { WATCHLIST_KINDS, isOnWatchlist } from '../utils/watchlist';
import { getLastWatched, joinWatchRows } from '../utils/watchRow';

/** A row's worth: enough to fill a wide screen and scroll a little. */
const ROW_LIMIT = 16;

/** Width and height are for the 4K mark. */
const CARD_FIELDS = [ ItemFields.PrimaryImageAspectRatio, ItemFields.Width, ItemFields.Height ];

const IMAGE_PARAMS = {
    imageTypeLimit: 1,
    enableImageTypes: [ ImageType.Primary, ImageType.Backdrop, ImageType.Thumb ],
    enableTotalRecordCount: false
};

export const useResumeRow = (mediaType: MediaType) => {
    const { api, user } = useApi();
    return useQuery(getResumeItemsQuery(api, {
        userId: user?.Id,
        limit: ROW_LIMIT,
        fields: CARD_FIELDS,
        mediaTypes: [ mediaType ],
        ...IMAGE_PARAMS
    }));
};

export const useNextUpRow = () => {
    const { api, user } = useApi();
    // Same cut-off and rewatching rules as the legacy home screen (Settings → Display → Next Up)
    const oldest = new Date();
    oldest.setDate(oldest.getDate() - userSettings.maxDaysForNextUp());
    const query = useQuery(getNextUpQuery(api, {
        userId: user?.Id,
        limit: ROW_LIMIT,
        fields: [ ItemFields.PrimaryImageAspectRatio, ItemFields.DateCreated, ItemFields.MediaSourceCount, ItemFields.Width, ItemFields.Height ],
        nextUpDateCutoff: toIsoDateOnlyString(oldest),
        enableResumable: false,
        enableRewatching: userSettings.enableRewatchingInNextUp(),
        ...IMAGE_PARAMS
    }));
    // Without the shows taken out of it. Read afresh each time: the list is short, and changes under the row
    const items = query.data?.Items?.filter(item => !isHiddenFromNextUp(item.SeriesId, item.Id));
    return { ...query, data: query.data && { ...query.data, Items: items } };
};

export const useLatestRow = (parentId: string) => {
    const { api, user } = useApi();
    return useQuery(getLatestMediaQuery(api, {
        userId: user?.Id,
        parentId,
        limit: ROW_LIMIT,
        fields: CARD_FIELDS,
        imageTypeLimit: 1,
        enableImageTypes: IMAGE_PARAMS.enableImageTypes
    }));
};

/** Live rows refetch this often while Home is open, as programmes start and end. It also moves their progress on. */
const LIVE_REFRESH_MS = 60 * 1000;

/** What's on now. Nobody without Live TV access is asked for it. */
export const useOnNowRow = () => {
    const { api, user } = useApi();
    return useQuery({
        ...getRecommendedProgramsQuery(api, {
            userId: user?.Id,
            isAiring: true,
            limit: 24,
            fields: [ ItemFields.ChannelInfo, ItemFields.PrimaryImageAspectRatio ],
            ...IMAGE_PARAMS
        }),
        enabled: !!api && !!user?.Policy?.EnableLiveTvAccess,
        refetchInterval: LIVE_REFRESH_MS
    });
};

/** Recordings in progress. */
export const useActiveRecordingsRow = () => {
    const { api, user } = useApi();
    return useQuery({
        ...getRecordingsQuery(api, {
            userId: user?.Id,
            isInProgress: true,
            limit: 12,
            fields: [ ItemFields.PrimaryImageAspectRatio ],
            enableTotalRecordCount: false
        }),
        enabled: !!api && !!user?.Policy?.EnableLiveTvAccess,
        refetchInterval: LIVE_REFRESH_MS
    });
};

const getWatchlistQuery = (api: Api | undefined, userId: string | undefined) => queryOptions({
    queryKey: [ 'User', userId, 'LanternWatchlist' ],
    queryFn: async ({ signal }) => {
        const response = await getLibraryApi(api!).getItems({
            userId,
            filters: [ ItemFilter.Likes ],
            recursive: true,
            includeItemTypes: WATCHLIST_KINDS,
            sortBy: [ ItemSortBy.SortName ],
            fields: CARD_FIELDS,
            ...IMAGE_PARAMS
        }, { signal });
        return response.data.Items ?? [];
    },
    select: (items: BaseItemDto[]) => items.filter(isOnWatchlist),
    enabled: !!api && !!userId
});

/** My List: films and shows to watch. */
export const useWatchlist = () => {
    const { api, user } = useApi();
    return useQuery(getWatchlistQuery(api, user?.Id));
};

const getFavoritesQuery = (api: Api | undefined, userId: string | undefined, kind: BaseItemKind) => queryOptions({
    queryKey: [ 'User', userId, 'LanternFavorites', kind ],
    queryFn: async ({ signal }) => {
        const params = {
            userId,
            isFavorite: true,
            sortBy: [ ItemSortBy.SortName ],
            limit: ROW_LIMIT * 2,
            fields: CARD_FIELDS,
            ...IMAGE_PARAMS
        };
        // People and artists aren't in the libraries: they have lists of their own
        if (kind === BaseItemKind.Person) return (await getPersonApi(api!).getPersons(params, { signal })).data.Items ?? [];
        if (kind === BaseItemKind.MusicArtist) return (await getArtistApi(api!).getArtists(params, { signal })).data.Items ?? [];
        return (await getLibraryApi(api!).getItems({ ...params, recursive: true, includeItemTypes: [ kind ] }, { signal })).data.Items ?? [];
    },
    enabled: !!api && !!userId
});

/** The user's favourites of one kind. */
export const useFavorites = (kind: BaseItemKind) => {
    const { api, user } = useApi();
    return useQuery(getFavoritesQuery(api, user?.Id, kind));
};

const getHistoryQuery = (api: Api | undefined, userId: string | undefined, limit: number, kinds: BaseItemKind[]) => queryOptions({
    queryKey: [ 'User', userId, 'LanternHistory', limit, kinds.join() ],
    queryFn: async ({ signal }) => {
        const response = await getLibraryApi(api!).getItems({
            userId,
            recursive: true,
            includeItemTypes: kinds,
            sortBy: [ ItemSortBy.DatePlayed ],
            sortOrder: [ SortOrder.Descending ],
            limit,
            fields: CARD_FIELDS,
            ...IMAGE_PARAMS
        }, { signal });
        return (response.data.Items ?? []).filter(item => item.UserData?.LastPlayedDate);
    },
    placeholderData: keepPreviousData,
    enabled: !!api && !!userId
});

const HISTORY_KINDS = [ BaseItemKind.Movie, BaseItemKind.Episode, BaseItemKind.Video, BaseItemKind.MusicVideo ];

/** What the user watched, all or part of, the latest first. */
export const useHistory = (limit: number) => {
    const { api, user } = useApi();
    return useQuery(getHistoryQuery(api, user?.Id, limit, HISTORY_KINDS));
};

/** Enough recent episodes to know when every show in Next up was last watched. */
const RECENT_EPISODES = 200;

/** Continue watching and Next up together. */
export const useWatchRow = () => {
    const { api, user } = useApi();
    const resume = useResumeRow(MediaType.Video);
    const nextUp = useNextUpRow();
    const { data: episodes, isPending } = useQuery(getHistoryQuery(api, user?.Id, RECENT_EPISODES, [ BaseItemKind.Episode ]));

    return useMemo(() => {
        // All together, so the row doesn't reorder itself under the remote as it loads
        if (resume.isPending || nextUp.isPending || isPending) return undefined;
        return joinWatchRows(resume.data?.Items ?? [], nextUp.data?.Items ?? [], getLastWatched(episodes ?? []));
    }, [ episodes, isPending, nextUp.data, nextUp.isPending, resume.data, resume.isPending ]);
};

const BILLBOARD_FIELDS = [ ItemFields.Overview, ItemFields.Genres, ItemFields.PrimaryImageAspectRatio ];

const getBillboardQuery = (api: Api | undefined, userId: string | undefined) => queryOptions({
    queryKey: [ 'User', userId, 'LanternBillboard' ],
    queryFn: async ({ signal }) => {
        const find = async (isPlayed?: boolean) => {
            const response = await getLibraryApi(api!).getItems({
                userId,
                recursive: true,
                includeItemTypes: [ BaseItemKind.Movie, BaseItemKind.Series ],
                imageTypes: [ ImageType.Backdrop ],
                isPlayed,
                sortBy: [ ItemSortBy.Random ],
                limit: 1,
                fields: BILLBOARD_FIELDS,
                enableImageTypes: [ ImageType.Backdrop, ImageType.Logo, ImageType.Primary ],
                imageTypeLimit: 1,
                enableTotalRecordCount: false
            }, { signal });
            return response.data.Items?.[0];
        };
        // Something new to watch if there is one, otherwise anything with artwork
        return (await find(false)) ?? (await find()) ?? null;
    },
    enabled: !!api && !!userId,
    // One pick per visit: it doesn't reshuffle every time the user comes back to Home
    staleTime: Infinity
});

/**
 * The featured title's watch state: where the user stopped, whether they finished it. Apart from the pick so it can
 * go out of date (it's one of Home's queries) without the pick changing.
 */
const getBillboardUserDataQuery = (api: Api | undefined, userId: string | undefined, pick: BaseItemDto | null | undefined, pickedAt: number) => queryOptions({
    queryKey: [ 'User', userId, 'LanternBillboardUserData', pick?.Id ],
    queryFn: async ({ signal }) => (await getUserDataApi(api!).getItemUserData({ itemId: pick!.Id!, userId }, { signal })).data,
    // What came with the pick, as old as the pick: no second request for a pick just made
    initialData: pick?.UserData,
    initialDataUpdatedAt: pickedAt,
    enabled: !!api && !!userId && !!pick?.Id
});

/** The title featured at the top of Home, with its current watch state. */
export const useBillboardItem = () => {
    const { api, user } = useApi();
    const query = useQuery(getBillboardQuery(api, user?.Id));
    const pick = query.data;
    const { data: userData } = useQuery(getBillboardUserDataQuery(api, user?.Id, pick, query.dataUpdatedAt));
    const data = useMemo(() => (pick && userData && userData !== pick.UserData ? { ...pick, UserData: userData } : pick), [ pick, userData ]);
    return { ...query, data };
};
