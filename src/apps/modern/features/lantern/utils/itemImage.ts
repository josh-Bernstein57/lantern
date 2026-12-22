import type { Api } from '@jellyfin/sdk';
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { ImageType } from '@jellyfin/sdk/lib/generated-client/models/image-type';
import { getImageApi } from '@jellyfin/sdk/lib/utils/api/image-api';

import type { CardShape } from 'components/ui';

/** One image the server has for an item, or for its series, season, album or parent. */
export interface ImageSource {
    itemId: string;
    type: ImageType;
    tag: string;
}

export interface ItemImage {
    url: string;
    blurhash?: string;
}

const source = (itemId: string | null | undefined, type: ImageType, tag: string | null | undefined) => (
    itemId && tag ? { itemId, type, tag } : undefined
);

const own = (item: BaseItemDto, type: ImageType) => source(item.Id, type, item.ImageTags?.[type]);
const ownBackdrop = (item: BaseItemDto) => source(item.Id, ImageType.Backdrop, item.BackdropImageTags?.[0]);
const parentBackdrop = (item: BaseItemDto) => (
    source(item.ParentBackdropItemId, ImageType.Backdrop, item.ParentBackdropImageTags?.[0])
);
const seriesThumb = (item: BaseItemDto) => source(item.SeriesId, ImageType.Thumb, item.SeriesThumbImageTag);
const parentThumb = (item: BaseItemDto) => source(item.ParentThumbItemId, ImageType.Thumb, item.ParentThumbImageTag);
const seriesPrimary = (item: BaseItemDto) => source(item.SeriesId, ImageType.Primary, item.SeriesPrimaryImageTag);
const albumPrimary = (item: BaseItemDto) => source(item.AlbumId, ImageType.Primary, item.AlbumPrimaryImageTag);

export interface ImageOptions {
    /** Use an episode's own still before its series artwork (the "episode images" display setting). */
    preferEpisodeImage?: boolean;
}

/**
 * The artwork that best fills a card of this shape, in order of preference. Wide cards (Continue watching,
 * Next up) use thumbs and backdrops; posters and squares use the primary image, falling back to the series or album.
 */
export function getImageSources(item: BaseItemDto, shape: CardShape, { preferEpisodeImage = false }: ImageOptions = {}) {
    const isEpisode = item.Type === 'Episode';
    let candidates: (ImageSource | undefined)[];

    switch (shape) {
        case 'landscape': {
            const episodeStill = isEpisode ? own(item, ImageType.Primary) : undefined;
            const inherited = [ seriesThumb(item), parentThumb(item), parentBackdrop(item) ];
            candidates = [
                own(item, ImageType.Thumb),
                ...(preferEpisodeImage ? [ episodeStill, ...inherited ] : [ ...inherited, episodeStill ]),
                ownBackdrop(item),
                own(item, ImageType.Primary)
            ];
            break;
        }
        case 'portrait':
            candidates = isEpisode ?
                [ seriesPrimary(item), own(item, ImageType.Primary) ] :
                [ own(item, ImageType.Primary), seriesPrimary(item), albumPrimary(item) ];
            break;
        default:
            candidates = [ own(item, ImageType.Primary), albumPrimary(item), seriesPrimary(item) ];
    }

    return candidates.filter((candidate): candidate is ImageSource => Boolean(candidate));
}

/** Builds the URL for an image, sized for the card (the server scales it down and caches it). */
export function toItemImage(api: Api, item: BaseItemDto, image: ImageSource, maxWidth: number): ItemImage {
    return {
        url: getImageApi(api).getItemImageUrlById(image.itemId, image.type, {
            tag: image.tag,
            maxWidth: Math.round(maxWidth),
            quality: 90
        }),
        blurhash: item.ImageBlurHashes?.[image.type]?.[image.tag] ?? undefined
    };
}

/** The card image for an item, or undefined when the server has none. */
export function getCardImage(
    api: Api | undefined,
    item: BaseItemDto,
    shape: CardShape,
    maxWidth: number,
    options?: ImageOptions
) {
    const image = getImageSources(item, shape, options)[0];
    return api && image ? toItemImage(api, item, image, maxWidth) : undefined;
}

/** A wide backdrop for the billboard: the item's own, then its parent's. */
export function getBackdropImage(api: Api | undefined, item: BaseItemDto, maxWidth: number) {
    const image = ownBackdrop(item) ?? parentBackdrop(item) ?? own(item, ImageType.Thumb)
        // A programme's one picture is usually a wide still
        ?? (item.Type === 'Program' ? own(item, ImageType.Primary) : undefined);
    return api && image ? toItemImage(api, item, image, maxWidth) : undefined;
}

/** The title treatment (logo) for the billboard, if the item or its series has one. */
export function getLogoImage(api: Api | undefined, item: BaseItemDto, maxWidth: number) {
    const image = own(item, ImageType.Logo) ?? source(item.ParentLogoItemId, ImageType.Logo, item.ParentLogoImageTag);
    return api && image ? toItemImage(api, item, image, maxWidth) : undefined;
}

/**
 * A small copy of the square artwork that the server blurs, for a background that's cheap to draw: blurring a
 * large image in the browser is too slow for TVs.
 */
export function getBlurredImage(api: Api | undefined, item: BaseItemDto, maxWidth = 160, blur = 12) {
    const image = getImageSources(item, 'square')[0];
    if (!api || !image) return undefined;
    return getImageApi(api).getItemImageUrlById(image.itemId, image.type, {
        tag: image.tag,
        maxWidth,
        blur,
        quality: 80
    });
}
