import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { CollectionType } from '@jellyfin/sdk/lib/generated-client/models/collection-type';
import { ItemSortBy } from '@jellyfin/sdk/lib/generated-client/models/item-sort-by';
import { SortOrder } from '@jellyfin/sdk/lib/generated-client/models/sort-order';

import type { CardShape } from 'components/ui';

/** Where a list's items come from: the libraries, or one of the lists the server keeps apart. */
export type ListSource = 'items' | 'people' | 'nextup' | 'programs' | 'airing' | 'recordings';

/** The kinds of programme that can be asked for or left out. */
const PROGRAM_FLAGS = { isMovie: 'IsMovie', isSeries: 'IsSeries', isNews: 'IsNews', isSports: 'IsSports', isKids: 'IsKids' } as const;

export type ProgramFlags = Partial<Record<keyof typeof PROGRAM_FLAGS, boolean>>;

/** What a `#/list` address asks for. */
export interface ListRequest {
    source: ListSource;
    /** The genre, studio, person or folder the list is about: its name is the title, and it decides what to list. */
    subjectId?: string;
    /** A library or folder to keep to. */
    parentId?: string;
    kinds?: BaseItemKind[];
    tag?: string;
    artistId?: string;
    isFavorite?: boolean;
    programs?: ProgramFlags;
    genreId?: string;
}

const PEOPLE_TYPES = [ 'MusicArtist', 'Person' ];

/** Reads the address of a list. The parameters are the existing list page's, so every existing link works. */
export function parseListRequest(params: URLSearchParams): ListRequest {
    const get = (name: string) => params.get(name) || undefined;
    const type = get('type');
    const parentId = get('parentId');

    if (type === 'Recordings') return { source: 'recordings' };
    if (type === 'nextup') return { source: 'nextup', parentId };
    if (type === 'Programs') {
        const programs: ProgramFlags = {};
        (Object.keys(PROGRAM_FLAGS) as (keyof ProgramFlags)[]).forEach(flag => {
            const value = get(PROGRAM_FLAGS[flag]);
            if (value) programs[flag] = value === 'true';
        });
        return { source: get('IsAiring') === 'true' ? 'airing' : 'programs', programs, genreId: get('genreId') };
    }

    const isFavorite = get('IsFavorite') === 'true' || undefined;
    if (type === 'tag') return { source: 'items', tag: get('tag'), parentId };

    const about = get('genreId') ?? get('musicGenreId') ?? get('studioId') ?? get('personId');
    const kinds = type ? type.split(',') as BaseItemKind[] : undefined;
    if (!about && !parentId && type && PEOPLE_TYPES.includes(type)) {
        return { source: 'people', kinds, isFavorite };
    }
    return { source: 'items', subjectId: about ?? parentId, parentId, kinds, isFavorite, artistId: get('artistId'), tag: get('tag') };
}

const GENRE_KINDS = [
    BaseItemKind.Movie, BaseItemKind.Series, BaseItemKind.BoxSet, BaseItemKind.Video, BaseItemKind.Book, BaseItemKind.AudioBook
];

const isByName = (subject: BaseItemDto) => (
    subject.Type === 'Genre' || subject.Type === 'MusicGenre' || subject.Type === 'Studio' || subject.Type === 'Person'
);

/** What to ask the libraries for, once it's known what the list is about. */
export function getItemsParams(request: ListRequest, subject?: BaseItemDto) {
    const { kinds, parentId, tag, artistId, isFavorite } = request;
    const common = { isFavorite, tags: tag ? [ tag ] : undefined, artistIds: artistId ? [ artistId ] : undefined };
    if (!subject) return { ...common, parentId, includeItemTypes: kinds, recursive: true };

    if (isByName(subject)) {
        const ids = [ subject.Id! ];
        const defaults = subject.Type === 'Genre' ? GENRE_KINDS : undefined;
        return {
            ...common,
            parentId,
            recursive: true,
            genreIds: subject.Type === 'Genre' || subject.Type === 'MusicGenre' ? ids : undefined,
            studioIds: subject.Type === 'Studio' ? ids : undefined,
            personIds: subject.Type === 'Person' ? ids : undefined,
            includeItemTypes: subject.Type === 'MusicGenre' ? [ BaseItemKind.MusicAlbum ] : kinds ?? defaults
        };
    }

    // A folder shows what's directly in it, unless one kind of thing in it was asked for
    return { ...common, parentId: subject.Id, includeItemTypes: kinds, recursive: Boolean(kinds) };
}

const KIND_TITLES: Partial<Record<BaseItemKind, string>> = {
    [BaseItemKind.Movie]: 'Movies',
    [BaseItemKind.Series]: 'Shows',
    [BaseItemKind.Season]: 'Seasons',
    [BaseItemKind.Episode]: 'Episodes',
    [BaseItemKind.MusicArtist]: 'Artists',
    [BaseItemKind.MusicAlbum]: 'Albums',
    [BaseItemKind.Audio]: 'Songs',
    [BaseItemKind.Video]: 'Videos',
    [BaseItemKind.Person]: 'People',
    [BaseItemKind.BoxSet]: 'Collections',
    [BaseItemKind.Playlist]: 'Playlists',
    [BaseItemKind.Book]: 'Books'
};

/** The list's title as a string to translate, for lists that aren't about one thing. */
export function getTitleKey({ source, programs, kinds }: ListRequest) {
    switch (source) {
        case 'recordings': return 'Recordings';
        case 'nextup': return 'NextUp';
        case 'airing': return 'HeaderOnNow';
        case 'programs':
            if (programs?.isMovie) return 'Movies';
            if (programs?.isSports) return 'Sports';
            if (programs?.isKids) return 'HeaderForKids';
            if (programs?.isSeries) return 'Shows';
            return programs?.isNews ? 'News' : 'Programs';
        default:
            return (kinds?.length === 1 && KIND_TITLES[kinds[0]]) || 'Items';
    }
}

export interface ListSort {
    id: string;
    /** The string to translate. */
    name: string;
    sortBy: ItemSortBy[];
    /** The direction people expect first: newest, highest rated. */
    order: SortOrder;
}

const byName: ListSort = { id: 'name', name: 'Name', sortBy: [ ItemSortBy.SortName ], order: SortOrder.Ascending };
const byAirDate: ListSort = { id: 'aired', name: 'AirDate', sortBy: [ ItemSortBy.StartDate, ItemSortBy.SortName ], order: SortOrder.Ascending };
const byFolder: ListSort = { id: 'folder', name: 'Folders', sortBy: [ ItemSortBy.IsFolder, ItemSortBy.SortName ], order: SortOrder.Ascending };
const ITEM_SORTS: ListSort[] = [
    byName,
    { id: 'added', name: 'DateAdded', sortBy: [ ItemSortBy.DateCreated, ItemSortBy.SortName ], order: SortOrder.Descending },
    { id: 'released', name: 'ReleaseDate', sortBy: [ ItemSortBy.ProductionYear, ItemSortBy.PremiereDate, ItemSortBy.SortName ], order: SortOrder.Descending },
    { id: 'rating', name: 'CommunityRating', sortBy: [ ItemSortBy.CommunityRating, ItemSortBy.SortName ], order: SortOrder.Descending },
    { id: 'length', name: 'Runtime', sortBy: [ ItemSortBy.Runtime, ItemSortBy.SortName ], order: SortOrder.Ascending },
    { id: 'random', name: 'OptionRandom', sortBy: [ ItemSortBy.Random ], order: SortOrder.Ascending }
];

/** The ways to sort a list, the usual one first. None when the server decides (Next Up, what's on now). */
export function getListSorts(request: ListRequest, subject?: BaseItemDto): ListSort[] {
    switch (request.source) {
        case 'items':
            return subject && !isByName(subject) && !request.kinds ? [ byFolder, ...ITEM_SORTS ] : ITEM_SORTS;
        case 'programs': return [ byAirDate, byName ];
        default: return [];
    }
}

/** Whether Play all and Shuffle make sense for the list: not for people, live TV or a whole library. */
export function canPlayList({ source }: ListRequest, subject?: BaseItemDto) {
    if (source !== 'items') return source === 'nextup';
    const type = subject?.Type;
    if (type === 'UserView' || type === 'Channel') return false;
    if (type !== 'CollectionFolder') return true;
    return subject?.CollectionType === CollectionType.Homevideos || subject?.CollectionType === CollectionType.Musicvideos;
}

/** The shape of a list's cards when it's known up front. Otherwise the artwork decides. */
export function getListShape({ source, programs, kinds }: ListRequest): CardShape | undefined {
    if (source === 'nextup' || source === 'recordings') return 'landscape';
    if (source === 'programs' || source === 'airing') return programs?.isMovie ? 'portrait' : 'landscape';
    if (source === 'people') return kinds?.includes(BaseItemKind.MusicArtist) ? 'circle' : 'portrait';
    return kinds?.length === 1 && kinds[0] === BaseItemKind.Episode ? 'landscape' : undefined;
}
