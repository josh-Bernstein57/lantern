import type { Api } from '@jellyfin/sdk';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { ImageType } from '@jellyfin/sdk/lib/generated-client/models/image-type';
import { ItemFields } from '@jellyfin/sdk/lib/generated-client/models/item-fields';
import type { MediaType } from '@jellyfin/sdk/lib/generated-client/models/media-type';
import { ItemSortBy } from '@jellyfin/sdk/lib/generated-client/models/item-sort-by';
import { getLibraryApi } from '@jellyfin/sdk/lib/utils/api/library-api';
import { queryOptions, useQuery } from '@tanstack/react-query';

import { getLatestMediaQuery } from 'apps/legacy/features/libraries/api/useLatestMedia';
import { getNextUpQuery } from 'apps/legacy/features/libraries/api/useNextUp';
import { getResumeItemsQuery } from 'apps/legacy/features/libraries/api/useResumeItems';
import { getRecommendedProgramsQuery } from 'apps/legacy/features/liveTv/api/useRecommendedPrograms';
import { getRecordingsQuery } from 'apps/legacy/features/liveTv/api/useRecordings';
import { useApi } from 'hooks/useApi';
import * as userSettings from 'scripts/settings/userSettings';
import { toIsoDateOnlyString } from 'utils/date';

/** A row's worth: enough to fill a wide screen and scroll a little. */
const ROW_LIMIT = 16;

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
        fields: [ ItemFields.PrimaryImageAspectRatio ],
        mediaTypes: [ mediaType ],
        ...IMAGE_PARAMS
    }));
};

export const useNextUpRow = () => {
    const { api, user } = useApi();
    // Same cut-off and rewatching rules as the legacy home screen (Settings → Display → Next Up)
    const oldest = new Date();
    oldest.setDate(oldest.getDate() - userSettings.maxDaysForNextUp());
    return useQuery(getNextUpQuery(api, {
        userId: user?.Id,
        limit: ROW_LIMIT,
        fields: [ ItemFields.PrimaryImageAspectRatio, ItemFields.DateCreated, ItemFields.MediaSourceCount ],
        nextUpDateCutoff: toIsoDateOnlyString(oldest),
        enableResumable: false,
        enableRewatching: userSettings.enableRewatchingInNextUp(),
        ...IMAGE_PARAMS
    }));
};

export const useLatestRow = (parentId: string) => {
    const { api, user } = useApi();
    return useQuery(getLatestMediaQuery(api, {
        userId: user?.Id,
        parentId,
        limit: ROW_LIMIT,
        fields: [ ItemFields.PrimaryImageAspectRatio ],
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

const getFavoritesQuery = (api: Api | undefined, userId: string | undefined) => queryOptions({
    queryKey: [ 'User', userId, 'LanternFavorites' ],
    queryFn: async ({ signal }) => {
        const response = await getLibraryApi(api!).getItems({
            userId,
            isFavorite: true,
            recursive: true,
            includeItemTypes: [ BaseItemKind.Movie, BaseItemKind.Series ],
            sortBy: [ ItemSortBy.SortName ],
            limit: ROW_LIMIT * 2,
            fields: [ ItemFields.PrimaryImageAspectRatio ],
            ...IMAGE_PARAMS
        }, { signal });
        return response.data.Items ?? [];
    },
    enabled: !!api && !!userId
});

/** "My List": the user's favourite films and shows. */
export const useFavoritesRow = () => {
    const { api, user } = useApi();
    return useQuery(getFavoritesQuery(api, user?.Id));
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

/** The title featured at the top of Home. */
export const useBillboardItem = () => {
    const { api, user } = useApi();
    return useQuery(getBillboardQuery(api, user?.Id));
};
