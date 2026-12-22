import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';

import type { CardShape } from 'components/ui';

interface Group {
    /** The string to translate. */
    title: string;
    types: string[];
    shape: CardShape;
}

const GROUPS: Group[] = [
    { title: 'Movies', types: [ 'Movie' ], shape: 'portrait' },
    { title: 'Shows', types: [ 'Series', 'Season' ], shape: 'portrait' },
    { title: 'Episodes', types: [ 'Episode' ], shape: 'landscape' },
    { title: 'Collections', types: [ 'BoxSet' ], shape: 'portrait' },
    { title: 'HeaderVideos', types: [ 'Video', 'MusicVideo', 'Trailer' ], shape: 'landscape' },
    { title: 'Albums', types: [ 'MusicAlbum' ], shape: 'square' },
    { title: 'Artists', types: [ 'MusicArtist' ], shape: 'circle' },
    { title: 'Songs', types: [ 'Audio' ], shape: 'square' },
    { title: 'Playlists', types: [ 'Playlist' ], shape: 'square' },
    { title: 'Books', types: [ 'Book', 'AudioBook' ], shape: 'portrait' }
];
const OTHER: Omit<Group, 'types'> = { title: 'HeaderOtherItems', shape: 'landscape' };

export interface CollectionGroup extends Omit<Group, 'types'> {
    items: BaseItemDto[];
}

/** A collection's items by kind, in a fixed order of kinds, each kind in the collection's own order. */
export function groupCollection(items: BaseItemDto[]): CollectionGroup[] {
    const known = new Set(GROUPS.flatMap(group => group.types));
    return [
        ...GROUPS.map(({ title, shape, types }) => ({ title, shape, items: items.filter(item => types.includes(item.Type ?? '')) })),
        { ...OTHER, items: items.filter(item => !known.has(item.Type ?? '')) }
    ].filter(group => group.items.length > 0);
}

/** The collection with the backdrop of the first of its items to have one, when it has none itself. */
export function withBorrowedBackdrop(collection: BaseItemDto, items: BaseItemDto[]): BaseItemDto {
    if (collection.BackdropImageTags?.length || collection.ParentBackdropImageTags?.length) return collection;
    const lender = items.find(item => item.BackdropImageTags?.length);
    return lender ? { ...collection, ParentBackdropItemId: lender.Id, ParentBackdropImageTags: lender.BackdropImageTags } : collection;
}
