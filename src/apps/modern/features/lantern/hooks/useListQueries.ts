import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { ImageType } from '@jellyfin/sdk/lib/generated-client/models/image-type';
import { ItemFields } from '@jellyfin/sdk/lib/generated-client/models/item-fields';
import type { ItemSortBy } from '@jellyfin/sdk/lib/generated-client/models/item-sort-by';
import { getLibraryApi } from '@jellyfin/sdk/lib/utils/api/library-api';
import { getPlaylistApi } from '@jellyfin/sdk/lib/utils/api/playlist-api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';

/** What's directly in a folder, album or collection. Without a sort, the server uses the collection's own order. */
export const useChildren = (parentId?: string | null, sortBy?: ItemSortBy[]) => {
    const { api, user } = useApi();
    return useQuery({
        queryKey: [ 'User', user?.Id, 'LanternChildren', parentId, sortBy ],
        queryFn: async ({ signal }) => (await getLibraryApi(api!).getItems({
            userId: user!.Id,
            parentId: parentId!,
            sortBy,
            fields: [ ItemFields.PrimaryImageAspectRatio, ItemFields.Width, ItemFields.Height ],
            imageTypeLimit: 1,
            enableImageTypes: [ ImageType.Primary, ImageType.Backdrop, ImageType.Thumb ]
        }, { signal })).data.Items ?? [],
        enabled: !!api && !!user?.Id && !!parentId
    });
};

const getPlaylistKey = (userId?: string, playlistId?: string) => [ 'User', userId, 'LanternPlaylist', playlistId ];

/** Everything in a playlist, in its order. */
export const usePlaylistItems = (playlistId?: string) => {
    const { api, user } = useApi();
    return useQuery({
        queryKey: getPlaylistKey(user?.Id, playlistId),
        queryFn: async ({ signal }) => (await getPlaylistApi(api!).getPlaylistItems({
            playlistId: playlistId!,
            userId: user!.Id,
            fields: [ ItemFields.PrimaryImageAspectRatio, ItemFields.MediaSourceCount, ItemFields.Chapters, ItemFields.Trickplay ],
            enableImageTypes: [ ImageType.Primary, ImageType.Backdrop, ImageType.Thumb ]
        }, { signal })).data.Items ?? [],
        enabled: !!api && !!user?.Id && !!playlistId
    });
};

/** Whether the user may change a playlist: their own, or one shared with them for editing. */
export const useCanEditPlaylist = (playlistId?: string) => {
    const { api, user } = useApi();
    const { data = false } = useQuery({
        queryKey: [ 'User', user?.Id, 'LanternPlaylistAccess', playlistId ],
        queryFn: async ({ signal }) => {
            try {
                const { data: access } = await getPlaylistApi(api!).getPlaylistUser({ playlistId: playlistId!, userId: user!.Id! }, { signal });
                return Boolean(access.CanEdit);
            } catch {
                // Not found means no access
                return false;
            }
        },
        enabled: !!api && !!user?.Id && !!playlistId
    });
    return data;
};

/** `items` with the one at `from` moved to `to`. */
export function moveItem<T>(items: T[], from: number, to: number) {
    const next = [ ...items ];
    const [ moved ] = next.splice(from, 1);
    next.splice(to, 0, moved);
    return next;
}

type PlaylistChange = { entry: BaseItemDto; to?: number };

/** Moves an entry of a playlist, or takes it out (no `to`). The list changes at once, and goes back if the server refuses. */
export const useChangePlaylist = (playlistId: string) => {
    const { api, user } = useApi();
    const queryClient = useQueryClient();
    const queryKey = getPlaylistKey(user?.Id, playlistId);

    return useMutation({
        mutationFn: async ({ entry, to }: PlaylistChange) => {
            const playlistApi = getPlaylistApi(api!);
            const id = entry.PlaylistItemId!;
            if (to === undefined) await playlistApi.removeItemFromPlaylist({ playlistId, entryIds: [ id ] });
            else await playlistApi.moveItem({ playlistId, itemId: id, newIndex: to });
        },
        // One at a time, in the order they were made: each position counts on the last change being in
        scope: { id: `playlist-${playlistId}` },
        onMutate: async ({ entry, to }) => {
            await queryClient.cancelQueries({ queryKey });
            const previous = queryClient.getQueryData<BaseItemDto[]>(queryKey);
            queryClient.setQueryData<BaseItemDto[]>(queryKey, (items = []) => {
                const from = items.findIndex(item => item.PlaylistItemId === entry.PlaylistItemId);
                if (from < 0) return items;
                return to === undefined ? items.filter((_, index) => index !== from) : moveItem(items, from, to);
            });
            return { previous };
        },
        onError: (err, _change, context) => {
            console.error('[Lantern] failed to change the playlist', err);
            queryClient.setQueryData(queryKey, context?.previous);
        },
        onSettled: () => {
            // Only once the last of several quick changes is in: refetching between them would jump back
            if (queryClient.isMutating({ predicate: mutation => mutation.options.scope?.id === `playlist-${playlistId}` }) <= 1) {
                void queryClient.invalidateQueries({ queryKey });
                void queryClient.invalidateQueries({ queryKey: [ 'User', user?.Id, 'Items', playlistId ] });
            }
        }
    });
};
