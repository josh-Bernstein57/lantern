import { describe, expect, it, vi } from 'vitest';

import { getCardText, getEpisodeNumber, getMetaLine, getPlayState, getSeasonEpisodeText, getYears } from './itemText';

vi.mock('scripts/datetime', () => ({
    getDisplayDuration: () => '1h 32m',
    getDisplayTime: () => '20:00',
    toLocaleDateString: () => 'Fri'
}));

describe('getMetaLine', () => {
    it('lists the facts an item has, with a length for single titles only', () => {
        expect(getMetaLine({
            Type: 'Movie', ProductionYear: 1943, OfficialRating: 'PG', RunTimeTicks: 1, Genres: [ 'War', 'Drama', 'Action', 'Epic' ]
        })).toBe('1943  ·  PG  ·  1h 32m  ·  War, Drama, Action');
        expect(getMetaLine({ Type: 'Series', ProductionYear: 2020, RunTimeTicks: 1 })).toBe('2020');
        expect(getMetaLine({ Type: 'Movie' })).toBe('');
    });
});

describe('getSeasonEpisodeText', () => {
    it('names an episode by number and title, with its length, and leaves out the show', () => {
        expect(getSeasonEpisodeText({ Type: 'Episode', SeriesName: 'Show', IndexNumber: 2, Name: 'Mars', RunTimeTicks: 1 }))
            .toEqual({ title: '2. Mars', subtitle: '1h 32m' });
        expect(getSeasonEpisodeText({ Type: 'Episode', Name: 'Special' })).toEqual({ title: 'Special', subtitle: undefined });
    });
});

describe('getCardText', () => {
    it('leads an episode with its show, then the number and name', () => {
        expect(getCardText({
            Type: 'Episode', Name: 'The Man From Mars', SeriesName: 'Pioneer One', ParentIndexNumber: 1, IndexNumber: 2
        })).toEqual({ title: 'Pioneer One', subtitle: 'S1 · E2 · The Man From Mars' });
    });

    it('copes with specials and episodes without a series name', () => {
        expect(getEpisodeNumber({ IndexNumber: 3 })).toBe('E3');
        expect(getCardText({ Type: 'Episode', Name: 'Pilot' })).toEqual({ title: 'Pilot', subtitle: undefined });
    });

    it('shows the year for films and the artist for music', () => {
        expect(getCardText({ Type: 'Movie', Name: 'Sahara', ProductionYear: 1943 }))
            .toEqual({ title: 'Sahara', subtitle: '1943' });
        expect(getCardText({ Type: 'MusicAlbum', Name: 'Wanderer', AlbumArtist: 'Kai Engel' }))
            .toEqual({ title: 'Wanderer', subtitle: 'Kai Engel' });
    });

    it('shows nothing under a library', () => {
        expect(getCardText({ Type: 'CollectionFolder', Name: 'Movies' })).toEqual({ title: 'Movies', subtitle: undefined });
    });
});

describe('getYears', () => {
    it('shows the run of a series that ended', () => {
        expect(getYears({ Type: 'Series', ProductionYear: 2008, EndDate: '2013-09-29T00:00:00Z' })).toBe('2008–2013');
        expect(getYears({ Type: 'Series', ProductionYear: 2020 })).toBe('2020');
        expect(getYears({ Type: 'Movie' })).toBeUndefined();
    });
});

describe('getPlayState', () => {
    it('reads progress and played, but never marks a folder played', () => {
        expect(getPlayState({ UserData: { Key: 'k', PlayedPercentage: 42.5, Played: false } })).toEqual({ progress: 42.5, played: false });
        expect(getPlayState({ IsFolder: true, UserData: { Key: 'k', Played: true } })).toEqual({ progress: undefined, played: false });
    });
});
