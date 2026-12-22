import type { Api } from '@jellyfin/sdk';
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { ImageType } from '@jellyfin/sdk/lib/generated-client/models/image-type';
import { ItemFields } from '@jellyfin/sdk/lib/generated-client/models/item-fields';
import { ItemSortBy } from '@jellyfin/sdk/lib/generated-client/models/item-sort-by';
import { PersonKind } from '@jellyfin/sdk/lib/generated-client/models/person-kind';
import { SortOrder } from '@jellyfin/sdk/lib/generated-client/models/sort-order';
import { getLibraryApi } from '@jellyfin/sdk/lib/utils/api/library-api';
import { getLiveTvApi } from '@jellyfin/sdk/lib/utils/api/live-tv-api';
import { getPersonApi } from '@jellyfin/sdk/lib/utils/api/person-api';
import { getShowApi } from '@jellyfin/sdk/lib/utils/api/show-api';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';

import { playbackManager } from 'components/playback/playbackmanager';
import { useApi } from 'hooks/useApi';
import * as userSettings from 'scripts/settings/userSettings';

import { getItemsParams, type ListRequest, type ListSort } from '../utils/listRequest';
import { getNextStart, joinPages, PAGE_SIZE } from '../utils/pages';

/** A shuffled list is one page: the server shuffles afresh for each, so a second would repeat the first. */
const RANDOM_LIMIT = 500;
/** How many titles Play all and Shuffle queue up, as on the existing page. */
const PLAY_LIMIT = 300;

const SHUFFLED: ListSort = { id: 'random', name: 'OptionRandom', sortBy: [ ItemSortBy.Random ], order: SortOrder.Ascending };

const FIELDS = [ ItemFields.PrimaryImageAspectRatio, ItemFields.Width, ItemFields.Height ];
const IMAGES = { imageTypeLimit: 1, enableImageTypes: [ ImageType.Primary, ImageType.Backdrop, ImageType.Thumb ] };

export interface ListOptions {
    sort?: ListSort;
    order?: SortOrder;
    /** A letter to jump to, or "#" for names before A. */
    letter?: string | null;
}

interface FetchParams extends ListOptions {
    api: Api;
    userId: string;
    request: ListRequest;
    subject?: BaseItemDto;
    startIndex: number;
    limit: number;
    signal?: AbortSignal;
}

const getLetterParams = (letter?: string | null) => {
    if (!letter) return {};
    return letter === '#' ? { nameLessThan: 'A' } : { nameStartsWith: letter };
};

/** One page of a list, from whichever of the server's lists has it. */
export async function fetchList({ api, userId, request, subject, startIndex, limit, sort, order, letter, signal }: FetchParams) {
    const page = { userId, startIndex, limit };
    const live = { ...page, fields: [ ItemFields.ChannelInfo, ItemFields.PrimaryImageAspectRatio ], ...IMAGES };
    const genreIds = request.genreId ? [ request.genreId ] : undefined;
    const sortOrder = order ?? sort?.order;

    switch (request.source) {
        case 'recordings':
            return (await getLiveTvApi(api).getRecordings({ ...live, isInProgress: false }, { signal })).data;
        case 'airing':
            return (await getLiveTvApi(api).getRecommendedPrograms({ ...live, ...request.programs, genreIds, isAiring: true }, { signal })).data;
        case 'programs':
            return (await getLiveTvApi(api).getLiveTvPrograms({
                ...live,
                ...request.programs,
                genreIds,
                hasAired: false,
                sortBy: sort?.sortBy,
                sortOrder: sortOrder && [ sortOrder ]
            }, { signal })).data;
        case 'nextup':
            return (await getShowApi(api).getNextUp({
                ...page,
                parentId: request.parentId,
                fields: FIELDS,
                enableRewatching: userSettings.enableRewatchingInNextUp(),
                ...IMAGES
            }, { signal })).data;
        case 'people':
            return (await getPersonApi(api).getPersons({
                ...page,
                personTypes: request.kinds?.includes(BaseItemKind.MusicArtist) ? [ PersonKind.Artist, PersonKind.AlbumArtist ] : undefined,
                isFavorite: request.isFavorite,
                fields: [ ItemFields.PrimaryImageAspectRatio ],
                ...getLetterParams(letter),
                ...IMAGES
            }, { signal })).data;
        default:
            return (await getLibraryApi(api).getItems({
                ...page,
                ...getItemsParams(request, subject),
                ...getLetterParams(letter),
                fields: FIELDS,
                sortBy: sort?.sortBy,
                sortOrder: sortOrder && [ sortOrder ],
                ...IMAGES
            }, { signal })).data;
    }
}

/** The items of a list, a page at a time. `isReady` waits for the thing the list is about. */
export function useListItems(request: ListRequest, subject: BaseItemDto | undefined, options: ListOptions, isReady: boolean) {
    const { api, user } = useApi();
    const userId = user?.Id;
    const isRandom = Boolean(options.sort?.sortBy.includes(ItemSortBy.Random));

    const query = useInfiniteQuery({
        // Under "Items", so whatever refreshes the libraries refreshes this too
        queryKey: [ 'User', userId, 'Items', 'LanternList', request, subject?.Id, options.sort?.id, options.order, options.letter ],
        queryFn: ({ pageParam, signal }) => fetchList({
            api: api!, userId: userId!, request, subject, ...options, startIndex: pageParam, limit: isRandom ? RANDOM_LIMIT : PAGE_SIZE, signal
        }),
        initialPageParam: 0,
        getNextPageParam: (last, pages) => (isRandom ? undefined : getNextStart(last, pages)),
        // Changing the sort keeps the old order on screen until the new one arrives
        placeholderData: keepPreviousData,
        enabled: !!api && !!userId && isReady
    });

    const items = useMemo(() => (query.data ? joinPages<BaseItemDto>(query.data.pages) : undefined), [ query.data ]);
    const { fetchNextPage, refetch } = query;

    /** Plays the list from the top, or shuffled. A genre or folder plays as itself, all of it. */
    const play = useCallback(async (isShuffled: boolean) => {
        if (subject && !options.letter) {
            if (isShuffled) {
                playbackManager.shuffle(subject);
            } else {
                await playbackManager.play({
                    items: [ subject ],
                    autoplay: true,
                    queryOptions: { SortBy: options.sort?.sortBy, SortOrder: options.order }
                });
            }
            return;
        }
        const sort = isShuffled ? SHUFFLED : options.sort;
        const { Items } = await fetchList({ api: api!, userId: userId!, request, subject, ...options, sort, startIndex: 0, limit: PLAY_LIMIT });
        await playbackManager.play({ items: Items ?? [], autoplay: true });
    }, [ api, options, request, subject, userId ]);

    return {
        play,
        items,
        total: query.data?.pages[0]?.TotalRecordCount ?? 0,
        isError: query.isError,
        hasMore: query.hasNextPage,
        isLoadingMore: query.isFetchingNextPage,
        loadMore: useCallback(() => {
            void fetchNextPage();
        }, [ fetchNextPage ]),
        refresh: useCallback(() => {
            void refetch();
        }, [ refetch ])
    };
}
