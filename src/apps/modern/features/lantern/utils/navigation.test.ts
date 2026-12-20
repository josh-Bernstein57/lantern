import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { describe, expect, it } from 'vitest';

import { getCurrentNavId, NavId } from './navigation';

const views: BaseItemDto[] = [
    { Id: 'movies', CollectionType: 'movies' },
    { Id: 'tv', CollectionType: 'tvshows' },
    { Id: 'live', CollectionType: 'livetv' }
];

const current = (path: string, ancestorLibraryId?: string) => {
    const [ pathname, query = '' ] = path.split('?');
    return getCurrentNavId({ pathname, searchParams: new URLSearchParams(query), views, ancestorLibraryId });
};

describe('getCurrentNavId', () => {
    it('marks Home, My List, Search and Settings', () => {
        expect(current('/home')).toBe(NavId.Home);
        expect(current('/home?tab=1')).toBe(NavId.MyList);
        expect(current('/search?query=x')).toBe(NavId.Search);
        expect(current('/queue')).toBe(NavId.NowPlaying);
        expect(current('/mypreferencesdisplay?userId=u')).toBe(NavId.Settings);
    });

    it('marks the library a page belongs to', () => {
        expect(current('/movies?topParentId=movies')).toBe('movies');
        expect(current('/list?parentId=tv')).toBe('tv');
        expect(current('/livetv?collectionType=livetv')).toBe('live');
    });

    it('marks an item page by the library it is in', () => {
        expect(current('/details?id=x', 'tv')).toBe('tv');
        expect(current('/details?id=x')).toBeUndefined();
    });
});
