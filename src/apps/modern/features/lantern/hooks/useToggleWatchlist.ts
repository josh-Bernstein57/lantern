import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { getUserDataApi } from '@jellyfin/sdk/lib/utils/api/user-data-api';
import { useMutation } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';

import { setRewatch } from '../utils/preferences';
import { isOnWatchlist } from '../utils/watchlist';

/** Puts a title on My List, or takes it off. */
export const useToggleWatchlist = () => {
    const { api, user } = useApi();
    return useMutation({
        mutationFn: async (item: BaseItemDto) => {
            const params = { itemId: item.Id!, userId: user?.Id };
            if (isOnWatchlist(item)) {
                setRewatch(item.Id!);
                await getUserDataApi(api!).deleteUserItemRating(params);
            } else {
                // Already seen: it stays until it's watched again
                if (item.UserData?.Played) setRewatch(item.Id!, item.UserData.PlayCount ?? 0);
                await getUserDataApi(api!).updateUserItemRating({ ...params, likes: true });
            }
        }
    });
};
