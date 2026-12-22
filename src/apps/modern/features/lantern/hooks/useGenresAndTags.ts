import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { getFilterApi } from '@jellyfin/sdk/lib/utils/api/filter-api';
import { useQuery } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';

const KINDS = [ BaseItemKind.Movie, BaseItemKind.Series ];

export interface Subject {
    kind: 'genre' | 'tag';
    name: string;
    href: string;
}

/** Every genre and tag of the films and shows, each with the address of its list. */
export const useGenresAndTags = (parentId?: string) => {
    const { api, user } = useApi();
    const userId = user?.Id;
    return useQuery({
        queryKey: [ 'User', userId, 'LanternGenresAndTags', parentId ],
        queryFn: async ({ signal }): Promise<Subject[]> => {
            const { data: filters } = await getFilterApi(api!).getQueryFilters({ userId, parentId, includeItemTypes: KINDS, recursive: true }, { signal });
            const scope = parentId ? `&parentId=${parentId}` : '';
            return [
                ...(filters.Genres ?? []).map(({ Id, Name }) => ({ kind: 'genre' as const, name: Name ?? '', href: `#/list?genreId=${Id}${scope}` })),
                ...(filters.Tags ?? []).map(tag => ({ kind: 'tag' as const, name: tag, href: `#/list?type=tag&tag=${encodeURIComponent(tag)}${scope}` }))
            ];
        },
        enabled: !!api && !!userId,
        staleTime: 5 * 60 * 1000
    });
};
