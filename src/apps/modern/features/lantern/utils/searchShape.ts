import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';

import type { CardShape } from 'components/ui';

const CIRCLE: string[] = [ BaseItemKind.Person ];
const LANDSCAPE: string[] = [
    BaseItemKind.Episode, BaseItemKind.Program, BaseItemKind.Video, BaseItemKind.MusicVideo, BaseItemKind.TvChannel,
    BaseItemKind.LiveTvProgram, BaseItemKind.Recording, BaseItemKind.Studio, BaseItemKind.Photo
];
const SQUARE: string[] = [
    BaseItemKind.Audio, BaseItemKind.MusicAlbum, BaseItemKind.MusicArtist, BaseItemKind.Playlist,
    BaseItemKind.AudioBook, BaseItemKind.PhotoAlbum
];

/** The card shape for a row of search results, from the kind of item in it (each row holds one kind). */
export function getSearchShape(items: BaseItemDto[]): CardShape {
    const type = items[0]?.Type;
    if (!type) return 'portrait';
    if (CIRCLE.includes(type)) return 'circle';
    if (LANDSCAPE.includes(type)) return 'landscape';
    if (SQUARE.includes(type)) return 'square';
    return 'portrait';
}
