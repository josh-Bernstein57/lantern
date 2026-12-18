import { describe, expect, it, vi } from 'vitest';

import { getNowPlayingText } from './nowPlayingText';

vi.mock('scripts/datetime', () => ({
    getDisplayDuration: () => '',
    getDisplayTime: () => '',
    toLocaleDateString: () => ''
}));

describe('getNowPlayingText', () => {
    it('shows a song over its artists, linking the album and artists', () => {
        const text = getNowPlayingText({
            Id: 's', Type: 'Audio', Name: 'Song', ServerId: 'srv', AlbumId: 'a', Album: 'Album',
            ArtistItems: [ { Id: 'x', Name: 'One' }, { Id: 'y', Name: 'Two' } ]
        });
        expect(text.title).toEqual({ text: 'Song', link: { Id: 'a', Type: 'MusicAlbum', ServerId: 'srv', Name: 'Album' } });
        expect(text.subtitle.map(part => part.text)).toEqual([ 'One', 'Two' ]);
        expect(text.subtitle[1].link).toMatchObject({ Id: 'y', Type: 'MusicArtist' });
    });

    it('falls back to artist names, then the album, without links', () => {
        expect(getNowPlayingText({ Type: 'Audio', Name: 'S', Artists: [ 'Band' ] }).subtitle).toEqual([ { text: 'Band' } ]);
        const text = getNowPlayingText({ Type: 'Audio', Name: 'S', Album: 'Album' });
        expect(text.subtitle).toEqual([ { text: 'Album' } ]);
        expect(text.title.link).toBeUndefined();
    });

    it('shows an episode under its show', () => {
        const text = getNowPlayingText({
            Id: 'e', Type: 'Episode', Name: 'Pilot', SeriesName: 'Show', SeriesId: 'sh', ParentIndexNumber: 1, IndexNumber: 2
        });
        expect(text.title).toMatchObject({ text: 'Show', link: { Id: 'sh', Type: 'Series' } });
        expect(text.subtitle).toEqual([ { text: 'S1 · E2 · Pilot' } ]);
    });

    it('shows a film with its year, linking to itself', () => {
        const text = getNowPlayingText({ Id: 'm', Type: 'Movie', Name: 'Film', ProductionYear: 1999 });
        expect(text.title).toMatchObject({ text: 'Film', link: { Id: 'm', Type: 'Movie' } });
        expect(text.subtitle).toEqual([ { text: '1999' } ]);
    });
});
