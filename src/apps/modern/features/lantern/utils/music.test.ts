import { describe, expect, it } from 'vitest';

import { getGuestArtists, getTotalTicks, groupByDisc } from './music';

describe('getTotalTicks', () => {
    it('adds up the tracks, counting unknown lengths as nothing', () => {
        expect(getTotalTicks([ { RunTimeTicks: 10 }, {}, { RunTimeTicks: 5 } ])).toBe(15);
        expect(getTotalTicks([])).toBe(0);
    });
});

describe('getGuestArtists', () => {
    const album = { AlbumArtist: 'Leap Fidei', AlbumArtists: [ { Name: 'Leap Fidei', Id: 'a' } ] };

    it('says nothing when the track is by the album’s artist', () => {
        expect(getGuestArtists({ ArtistItems: [ { Name: 'leap fidei' } ] }, album)).toEqual([]);
        expect(getGuestArtists({ Artists: [ 'Leap Fidei' ] }, album)).toEqual([]);
        expect(getGuestArtists({}, album)).toEqual([]);
    });

    it('names everyone on a track with a guest, or on a compilation', () => {
        expect(getGuestArtists({ ArtistItems: [ { Name: 'Leap Fidei' }, { Name: 'Guest' } ] }, album))
            .toEqual([ 'Leap Fidei', 'Guest' ]);
        expect(getGuestArtists({ Artists: [ 'Someone' ] }, { AlbumArtist: 'Various Artists' })).toEqual([ 'Someone' ]);
    });
});

describe('groupByDisc', () => {
    it('keeps an album on one disc as a single unnumbered group', () => {
        expect(groupByDisc([ { Id: '1', ParentIndexNumber: 1 }, { Id: '2' } ])).toEqual([
            { tracks: [ { Id: '1', ParentIndexNumber: 1 }, { Id: '2' } ] }
        ]);
        expect(groupByDisc([])).toEqual([]);
    });

    it('numbers the discs of a multi-disc album', () => {
        const groups = groupByDisc([ { Id: '1', ParentIndexNumber: 1 }, { Id: '2', ParentIndexNumber: 2 }, { Id: '3', ParentIndexNumber: 2 } ]);
        expect(groups.map(disc => [ disc.number, disc.tracks.map(track => track.Id) ])).toEqual([ [ 1, [ '1' ] ], [ 2, [ '2', '3' ] ] ]);
    });
});
