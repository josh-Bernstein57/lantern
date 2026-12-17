import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { ImageType } from '@jellyfin/sdk/lib/generated-client/models/image-type';

import { getImageSources } from './itemImage';

const PREVIEWED: string[] = [
    BaseItemKind.Movie, BaseItemKind.Series, BaseItemKind.Season, BaseItemKind.Episode, BaseItemKind.Video,
    BaseItemKind.MusicVideo, BaseItemKind.Trailer, BaseItemKind.BoxSet, BaseItemKind.Program, BaseItemKind.Recording
];

/** Things to watch get a hover preview; libraries, people, music, books and photos don't. */
export function hasPreview(item: BaseItemDto) {
    return Boolean(item.Id && item.Type && PREVIEWED.includes(item.Type));
}

/**
 * Whether the item has artwork made for a wide frame. Lists often leave it out; the preview then waits for the full
 * item rather than showing a cropped poster first and swapping it.
 */
export function hasWideArtwork(item: BaseItemDto) {
    const best = getImageSources(item, 'landscape', { preferEpisodeImage: true })[0];
    return Boolean(best) && (best.type !== ImageType.Primary || item.Type === BaseItemKind.Episode);
}
