import type { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { ItemSortBy } from '@jellyfin/sdk/lib/generated-client/models/item-sort-by';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';

import { fetchGetItemsViewByType, isItemsView } from 'apps/modern/features/libraries/hooks/api/useItemsViewByType';
import { useApi } from 'hooks/useApi';
import type { ItemDtoQueryResult } from 'types/base/models/item-dto-query-result';
import type { LibraryViewSettings, ParentId } from 'types/library';
import type { LibraryTab } from 'types/libraryTab';

import { getNextStart, joinPages, PAGE_SIZE } from '../utils/pages';

/** A shuffled library is one page: the server shuffles afresh for each, so a second would repeat the first. */
const RANDOM_LIMIT = 500;

/**
 * A library's items for the Lantern interface, fetched as the grid is scrolled instead of by page. The result is
 * shaped like the existing query's, so the toolbar (count, play all, filters) works on it as is.
 */
export function useLibraryPages(
    viewType: LibraryTab | undefined,
    parentId: ParentId,
    itemType: BaseItemKind[] = [],
    viewSettings: LibraryViewSettings,
    isEnabled: boolean
) {
    const currentApi = useApi();
    const isRandom = viewSettings.SortBy.includes(ItemSortBy.Random);
    // A page left over from the existing interface would start the library in the middle
    const settings = useMemo(() => ({ ...viewSettings, StartIndex: 0 }), [ viewSettings ]);

    const query = useInfiniteQuery({
        queryKey: [ 'User', currentApi.user?.Id, 'Items', parentId, 'ViewByType', viewType, 'LanternPages', { itemType, settings } ],
        queryFn: ({ pageParam, signal }) => fetchGetItemsViewByType(
            currentApi, viewType, parentId, itemType, { ...settings, StartIndex: pageParam }, { signal }, isRandom ? RANDOM_LIMIT : PAGE_SIZE
        ),
        initialPageParam: 0,
        getNextPageParam: (last: ItemDtoQueryResult, pages: ItemDtoQueryResult[]) => (isRandom ? undefined : getNextStart(last, pages)),
        refetchOnWindowFocus: false,
        enabled: isEnabled && !!currentApi.api && !!currentApi.user?.Id && isItemsView(viewType)
    });

    const { data, isPending, isPlaceholderData, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } = query;
    const joined = useMemo(() => data && {
        Items: joinPages(data.pages),
        TotalRecordCount: data.pages[0]?.TotalRecordCount ?? 0
    } as ItemDtoQueryResult, [ data ]);
    const load = useCallback(() => {
        void fetchNextPage();
    }, [ fetchNextPage ]);

    return {
        result: useMemo(() => ({ data: joined, isPending, isPlaceholderData, refetch }), [ joined, isPending, isPlaceholderData, refetch ]),
        more: useMemo(() => ({ hasMore: hasNextPage, isLoading: isFetchingNextPage, load }), [ hasNextPage, isFetchingNextPage, load ])
    };
}
