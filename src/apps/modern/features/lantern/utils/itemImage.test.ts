import { Jellyfin } from '@jellyfin/sdk';
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { describe, expect, it } from 'vitest';

import { getBackdropImage, getCardImage, getImageSources, getLogoImage } from './itemImage';

const api = new Jellyfin({
    clientInfo: { name: 'test', version: '0' },
    deviceInfo: { name: 'test', id: 'test' }
}).createApi('https://media.example');

const episode: BaseItemDto = {
    Id: 'ep',
    Type: 'Episode',
    ImageTags: { Primary: 'ep-still' },
    SeriesId: 'show',
    SeriesThumbImageTag: 'show-thumb',
    SeriesPrimaryImageTag: 'show-poster',
    ParentBackdropItemId: 'show',
    ParentBackdropImageTags: [ 'show-backdrop' ],
    ImageBlurHashes: { Thumb: { 'show-thumb': 'LKO2?U%2Tw=w' } }
};

const movie: BaseItemDto = {
    Id: 'film',
    Type: 'Movie',
    ImageTags: { Primary: 'poster', Logo: 'logo' },
    BackdropImageTags: [ 'backdrop' ]
};

describe('getImageSources', () => {
    it('uses the series thumb for a wide episode card, unless episode images are preferred', () => {
        expect(getImageSources(episode, 'landscape')[0]).toEqual({ itemId: 'show', type: 'Thumb', tag: 'show-thumb' });
        expect(getImageSources(episode, 'landscape', { preferEpisodeImage: true })[0])
            .toEqual({ itemId: 'ep', type: 'Primary', tag: 'ep-still' });
    });

    it('uses the series poster for a portrait episode card', () => {
        expect(getImageSources(episode, 'portrait')[0]).toEqual({ itemId: 'show', type: 'Primary', tag: 'show-poster' });
    });

    it('falls back to a backdrop for a wide card when there is no thumb', () => {
        expect(getImageSources(movie, 'landscape')[0]).toEqual({ itemId: 'film', type: 'Backdrop', tag: 'backdrop' });
    });

    it('uses the album cover for a track', () => {
        const track: BaseItemDto = { Id: 'track', Type: 'Audio', AlbumId: 'album', AlbumPrimaryImageTag: 'cover' };
        expect(getImageSources(track, 'square')[0]).toEqual({ itemId: 'album', type: 'Primary', tag: 'cover' });
    });

    it('returns nothing for an item without artwork', () => {
        expect(getImageSources({ Id: 'bare', Type: 'Movie' }, 'portrait')).toEqual([]);
    });
});

describe('image URLs', () => {
    it('builds a sized, tagged URL and finds the blurhash', () => {
        const image = getCardImage(api, episode, 'landscape', 592.4);
        expect(image?.url).toContain('/Items/show/Images/Thumb');
        expect(image?.url).toContain('tag=show-thumb');
        expect(image?.url).toContain('maxWidth=592');
        expect(image?.blurhash).toBe('LKO2?U%2Tw=w');
    });

    it('returns undefined without an API or artwork', () => {
        expect(getCardImage(undefined, movie, 'portrait', 300)).toBeUndefined();
        expect(getCardImage(api, { Id: 'bare' }, 'portrait', 300)).toBeUndefined();
    });

    it('finds the billboard backdrop and logo, including a series logo for an episode', () => {
        expect(getBackdropImage(api, movie, 1920)?.url).toContain('/Items/film/Images/Backdrop');
        expect(getBackdropImage(api, episode, 1920)?.url).toContain('/Items/show/Images/Backdrop');
        expect(getLogoImage(api, movie, 800)?.url).toContain('/Items/film/Images/Logo');
        expect(getLogoImage(api, { ...episode, ParentLogoItemId: 'show', ParentLogoImageTag: 'show-logo' }, 800)?.url)
            .toContain('/Items/show/Images/Logo');
    });
});
