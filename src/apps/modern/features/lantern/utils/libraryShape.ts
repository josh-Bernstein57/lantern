import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { ImageType } from '@jellyfin/sdk/lib/generated-client/models/image-type';

import type { CardShape } from 'components/ui';
import { LibraryTab } from 'types/libraryTab';

const SQUARE_VIEWS: string[] = [
    LibraryTab.Albums, LibraryTab.AlbumArtists, LibraryTab.Artists, LibraryTab.Songs, LibraryTab.Playlists,
    LibraryTab.Channels, LibraryTab.PhotoAlbums
];
const LANDSCAPE_VIEWS: string[] = [
    LibraryTab.Episodes, LibraryTab.Videos, LibraryTab.MusicVideos, LibraryTab.Photos, LibraryTab.SeriesTimers,
    LibraryTab.Studios
];
const PORTRAIT_VIEWS: string[] = [
    LibraryTab.Movies, LibraryTab.Series, LibraryTab.Books, LibraryTab.Collections, LibraryTab.Persons,
    LibraryTab.Authors, LibraryTab.Favorites
];

/** Close enough to 1:1 to be a square card. */
const SQUARE_RANGE = [ 0.8, 1.34 ] as const;

/** Shape from the artwork itself, for mixed or unknown views: the typical aspect ratio of the first items. */
export const shapeFromArtwork = (items: BaseItemDto[]): CardShape => {
    const ratios = items.slice(0, 20)
        .map(item => item.PrimaryImageAspectRatio)
        .filter((ratio): ratio is number => typeof ratio === 'number' && ratio > 0)
        .sort((a, b) => a - b);
    // Programmes have wide stills, when they have a picture at all
    if (!ratios.length) return items[0]?.Type === 'Program' ? 'landscape' : 'portrait';
    const median = ratios[Math.floor(ratios.length / 2)];
    if (median >= SQUARE_RANGE[1]) return 'landscape';
    if (median >= SQUARE_RANGE[0]) return 'square';
    return 'portrait';
};

/**
 * The card shape for a library view. The image type chosen in the view settings wins (thumbs, banners and logos
 * are wide; discs are square); otherwise the kind of view decides, and mixed views look at the artwork.
 */
export function getLibraryShape(viewType: string, imageType: ImageType | undefined, items: BaseItemDto[]): CardShape {
    switch (imageType) {
        case ImageType.Thumb:
        case ImageType.Backdrop:
        case ImageType.Banner:
        case ImageType.Logo:
            return 'landscape';
        case ImageType.Disc:
            return 'square';
        default:
            break;
    }
    if (SQUARE_VIEWS.includes(viewType)) return 'square';
    if (LANDSCAPE_VIEWS.includes(viewType)) return 'landscape';
    if (PORTRAIT_VIEWS.includes(viewType)) return 'portrait';
    return shapeFromArtwork(items);
}
