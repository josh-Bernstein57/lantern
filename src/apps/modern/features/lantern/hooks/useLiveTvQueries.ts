import { ItemFields } from '@jellyfin/sdk/lib/generated-client/models/item-fields';
import { ItemSortBy } from '@jellyfin/sdk/lib/generated-client/models/item-sort-by';
import type { SeriesTimerInfoDto } from '@jellyfin/sdk/lib/generated-client/models/series-timer-info-dto';
import { getLiveTvApi } from '@jellyfin/sdk/lib/utils/api/live-tv-api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';

/** What's on a channel, from now on. */
export const useChannelSchedule = (channelId?: string) => {
    const { api, user } = useApi();
    return useQuery({
        queryKey: [ 'User', user?.Id, 'LanternSchedule', 'channel', channelId ],
        queryFn: async ({ signal }) => (await getLiveTvApi(api!).getLiveTvPrograms({
            channelIds: [ channelId! ],
            userId: user!.Id,
            hasAired: false,
            sortBy: [ ItemSortBy.StartDate ],
            fields: [ ItemFields.ChannelInfo ],
            enableTotalRecordCount: false,
            enableUserData: false
        }, { signal })).data.Items ?? [],
        enabled: !!api && !!user?.Id && !!channelId
    });
};

const getSeriesTimerKey = (userId?: string, id?: string) => [ 'User', userId, 'LanternSeriesTimer', id ];

/** A series being recorded, and how. */
export const useSeriesTimer = (id?: string) => {
    const { api, user } = useApi();
    return useQuery({
        queryKey: getSeriesTimerKey(user?.Id, id),
        queryFn: async ({ signal }) => (await getLiveTvApi(api!).getSeriesTimer({ timerId: id! }, { signal })).data,
        enabled: !!api && !!user?.Id && !!id
    });
};

/** The recordings planned for a series. */
export const useSeriesTimerSchedule = (id?: string) => {
    const { api, user } = useApi();
    return useQuery({
        queryKey: [ 'User', user?.Id, 'LanternSchedule', 'series', id ],
        queryFn: async ({ signal }) => (await getLiveTvApi(api!).getTimers({ seriesTimerId: id! }, { signal })).data.Items ?? [],
        enabled: !!api && !!user?.Id && !!id
    });
};

/** Changes how a series is recorded. The page shows the change at once. */
export const useUpdateSeriesTimer = (timer: SeriesTimerInfoDto) => {
    const { api, user } = useApi();
    const queryClient = useQueryClient();
    const queryKey = getSeriesTimerKey(user?.Id, timer.Id ?? undefined);
    return useMutation({
        mutationFn: (change: Partial<SeriesTimerInfoDto>) => getLiveTvApi(api!).updateSeriesTimer({
            timerId: timer.Id!,
            seriesTimerInfoDto: { ...timer, ...change }
        }),
        onMutate: change => {
            queryClient.setQueryData(queryKey, { ...timer, ...change });
        },
        onError: err => {
            console.error('[Lantern] failed to change the series recording', err);
        },
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey });
            void queryClient.invalidateQueries({ queryKey: [ 'User', user?.Id, 'LanternSchedule', 'series', timer.Id ] });
        }
    });
};
