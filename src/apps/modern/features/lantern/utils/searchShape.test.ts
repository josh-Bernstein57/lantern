import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { describe, expect, it } from 'vitest';

import { getSearchShape } from './searchShape';
import { getLibraryShape } from './libraryShape';
import { ImageType } from '@jellyfin/sdk/lib/generated-client/models/image-type';
import { LibraryTab } from 'types/libraryTab';

describe('getSearchShape', () => {
    it.each([
        [ BaseItemKind.Person, 'circle' ],
        [ BaseItemKind.Episode, 'landscape' ],
        [ BaseItemKind.MusicAlbum, 'square' ],
        [ BaseItemKind.Movie, 'portrait' ],
        [ BaseItemKind.Series, 'portrait' ]
    ])('%s results get %s cards', (type, shape) => {
        expect(getSearchShape([ { Type: type } ])).toBe(shape);
    });

    it('falls back to posters for an empty row', () => {
        expect(getSearchShape([])).toBe('portrait');
    });
});

describe('getLibraryShape', () => {
    it('follows the image type chosen in the view settings', () => {
        expect(getLibraryShape(LibraryTab.Movies, ImageType.Thumb, [])).toBe('landscape');
        expect(getLibraryShape(LibraryTab.Albums, ImageType.Disc, [])).toBe('square');
    });

    it('otherwise goes by the view', () => {
        expect(getLibraryShape(LibraryTab.Movies, ImageType.Primary, [])).toBe('portrait');
        expect(getLibraryShape(LibraryTab.Albums, undefined, [])).toBe('square');
        expect(getLibraryShape(LibraryTab.Episodes, undefined, [])).toBe('landscape');
    });

    it('looks at the artwork in mixed views', () => {
        const wide = [ 1.78, 1.78, 0.67 ].map(PrimaryImageAspectRatio => ({ PrimaryImageAspectRatio }));
        expect(getLibraryShape(LibraryTab.Folders, undefined, wide)).toBe('landscape');
        expect(getLibraryShape(LibraryTab.Mixed, undefined, [ { PrimaryImageAspectRatio: 1 } ])).toBe('square');
        expect(getLibraryShape(LibraryTab.Mixed, undefined, [])).toBe('portrait');
    });
});
