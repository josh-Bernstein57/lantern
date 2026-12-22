import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { ImageType } from '@jellyfin/sdk/lib/generated-client/models/image-type';
import { ItemSortBy } from '@jellyfin/sdk/lib/generated-client/models/item-sort-by';
import { SortOrder } from '@jellyfin/sdk/lib/generated-client/models/sort-order';
import { OutboundWebSocketMessageType } from '@jellyfin/sdk/lib/websocket';
import { getLiveTvApi } from '@jellyfin/sdk/lib/utils/api/live-tv-api';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo } from 'react';

import { useApi } from 'hooks/useApi';

import { getGuideDays, type GuideSpan, layOutGuide } from '../utils/guide';
import { getNextStart } from '../utils/pages';

const CHANNELS_AT_A_TIME = 50;

/** How channels are ordered: by number, or the last watched first; favourites on top or not. */
export interface ChannelOrder {
    isRecentFirst: boolean;
    isFavoritesFirst: boolean;
}

/** The days there's a guide for. */
export function useGuideDays() {
    const { api, user } = useApi();
    const { data } = useQuery({
        queryKey: [ 'User', user?.Id, 'LanternGuideInfo' ],
        queryFn: async ({ signal }) => (await getLiveTvApi(api!).getGuideInfo({ signal })).data,
        enabled: !!api && !!user?.Id
    });
    return useMemo(() => getGuideDays(data?.EndDate ? new Date(data.EndDate) : undefined), [ data ]);
}

interface GuidePage {
    Items: BaseItemDto[];
    TotalRecordCount: number;
    programs: BaseItemDto[];
}

/** The guide for some hours: channels as they're scrolled to, each with its programmes. */
export function useGuide(span: GuideSpan, { isRecentFirst, isFavoritesFirst }: ChannelOrder) {
    const { api, user } = useApi();
    const userId = user?.Id;
    const queryClient = useQueryClient();

    const query = useInfiniteQuery({
        queryKey: [ 'User', userId, 'LanternGuide', span, isRecentFirst, isFavoritesFirst ],
        queryFn: async ({ pageParam, signal }): Promise<GuidePage> => {
            const liveTvApi = getLiveTvApi(api!);
            const { data } = await liveTvApi.getLiveTvChannels({
                userId,
                startIndex: pageParam,
                limit: CHANNELS_AT_A_TIME,
                enableFavoriteSorting: isFavoritesFirst,
                addCurrentProgram: false,
                enableImageTypes: [ ImageType.Primary ],
                ...(isRecentFirst && { sortBy: [ ItemSortBy.DatePlayed ], sortOrder: SortOrder.Descending })
            }, { signal });
            const channels = data.Items ?? [];
            const programs = channels.length ? (await liveTvApi.getLiveTvPrograms({
                userId,
                channelIds: channels.map(channel => channel.Id!),
                minEndDate: new Date(span.start + 1).toISOString(),
                maxStartDate: new Date(span.end - 1).toISOString(),
                sortBy: [ ItemSortBy.StartDate ],
                enableImages: false,
                enableUserData: false,
                enableTotalRecordCount: false
            }, { signal })).data.Items ?? [] : [];
            return { Items: channels, TotalRecordCount: data.TotalRecordCount ?? 0, programs };
        },
        initialPageParam: 0,
        getNextPageParam: (last: GuidePage, pages: GuidePage[]) => getNextStart(last, pages),
        enabled: !!api && !!userId
    });

    const refresh = useCallback(() => {
        void queryClient.invalidateQueries({ queryKey: [ 'User', userId, 'LanternGuide' ] });
    }, [ queryClient, userId ]);

    // The red dots follow recordings set or called off, here or elsewhere
    useEffect(() => {
        if (!api) return;
        return api.subscribe([
            OutboundWebSocketMessageType.TimerCreated, OutboundWebSocketMessageType.TimerCancelled,
            OutboundWebSocketMessageType.SeriesTimerCreated, OutboundWebSocketMessageType.SeriesTimerCancelled
        ], refresh);
    }, [ api, refresh ]);

    const { data, fetchNextPage, hasNextPage, isFetchingNextPage } = query;
    const rows = useMemo(() => data && layOutGuide(
        data.pages.flatMap(page => page.Items), data.pages.flatMap(page => page.programs), span
    ), [ data, span ]);
    const loadMore = useCallback(() => {
        if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
    }, [ fetchNextPage, hasNextPage, isFetchingNextPage ]);

    return { rows, isError: query.isError, loadMore };
}
