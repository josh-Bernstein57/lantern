import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { ImageType } from '@jellyfin/sdk/lib/generated-client/models/image-type';
import { ItemFields } from '@jellyfin/sdk/lib/generated-client/models/item-fields';
import { ItemSortBy } from '@jellyfin/sdk/lib/generated-client/models/item-sort-by';
import { getLibraryApi } from '@jellyfin/sdk/lib/utils/api/library-api';
import { useQuery } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';

const SUGGESTION_COUNT = 24;

/**
 * Films and shows to browse before typing: favourites and liked titles first, then a random selection, all with
 * artwork. Scoped to one library when search was opened from it.
 */
export const useSearchSuggestions = (parentId?: string) => {
    const { api, user } = useApi();
    const userId = user?.Id;

    return useQuery({
        queryKey: [ 'User', userId, 'LanternSearchSuggestions', parentId ],
        queryFn: async ({ signal }) => {
            const response = await getLibraryApi(api!).getItems({
                userId,
                parentId,
                recursive: true,
                includeItemTypes: [ BaseItemKind.Movie, BaseItemKind.Series ],
                imageTypes: [ ImageType.Primary ],
                sortBy: [ ItemSortBy.IsFavoriteOrLiked, ItemSortBy.Random ],
                limit: SUGGESTION_COUNT,
                fields: [ ItemFields.PrimaryImageAspectRatio ],
                enableImageTypes: [ ImageType.Primary, ImageType.Thumb, ImageType.Backdrop ],
                imageTypeLimit: 1,
                enableTotalRecordCount: false
            }, { signal });
            return response.data.Items ?? [];
        },
        enabled: !!api && !!userId,
        // Keep the same picks while the user types and clears the box
        staleTime: Infinity
    });
};
