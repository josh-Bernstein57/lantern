import type { MediaSourceInfo } from '@jellyfin/sdk/lib/generated-client/models/media-source-info';
import { describe, expect, it } from 'vitest';

import {
    getCredits, getDefaultChoice, getMediaBadges, getTracks, hasLanternDetails, isMusicPage, isShowPage, pickSeason
} from './details';

const source = (streams: object[], extra: object = {}) => ({ Id: 's1', MediaStreams: streams, ...extra }) as MediaSourceInfo;

describe('hasLanternDetails', () => {
    it('covers films, episodes, shows, seasons, albums, artists and people, and leaves the rest to the existing page for now', () => {
        expect(hasLanternDetails({ Type: 'Movie' })).toBe(true);
        expect(hasLanternDetails({ Type: 'Episode' })).toBe(true);
        expect(hasLanternDetails({ Type: 'Series' })).toBe(true);
        expect(hasLanternDetails({ Type: 'Season' })).toBe(true);
        expect(hasLanternDetails({ Type: 'MusicAlbum' })).toBe(true);
        expect(hasLanternDetails({ Type: 'MusicArtist' })).toBe(true);
        expect(hasLanternDetails({ Type: 'Person' })).toBe(true);
        expect(hasLanternDetails({ Type: 'BoxSet' })).toBe(false);
        expect(hasLanternDetails({ Type: 'Person' })).toBe(true);
        expect(hasLanternDetails({ Type: 'BoxSet' })).toBe(false);
        expect(hasLanternDetails({})).toBe(false);
    });
});

describe('getMediaBadges', () => {
    it('names 4K, Dolby Vision and Atmos', () => {
        expect(getMediaBadges(source([
            { Type: 'Video', Index: 0, Width: 3840, Height: 1600, VideoRangeType: 'DOVIWithHDR10' },
            { Type: 'Audio', Index: 1, Channels: 8, Profile: 'Dolby TrueHD + Dolby Atmos' }
        ]))).toEqual([ '4K', 'Dolby Vision', 'Atmos' ]);
    });

    it('names HD, HDR and surround sound', () => {
        expect(getMediaBadges(source([
            { Type: 'Video', Index: 0, Width: 1920, Height: 800, VideoRangeType: 'HDR10' },
            { Type: 'Audio', Index: 1, Channels: 6 }
        ]))).toEqual([ 'HD', 'HDR', '5.1' ]);
    });

    it('says nothing for standard definition and stereo', () => {
        expect(getMediaBadges(source([
            { Type: 'Video', Index: 0, Width: 720, Height: 480, VideoRangeType: 'SDR' },
            { Type: 'Audio', Index: 1, Channels: 2 }
        ]))).toEqual([]);
        expect(getMediaBadges(undefined)).toEqual([]);
    });

    it('describes the chosen audio track', () => {
        const file = source([
            { Type: 'Audio', Index: 1, Channels: 2 },
            { Type: 'Audio', Index: 2, Channels: 8 }
        ], { DefaultAudioStreamIndex: 1 });
        expect(getMediaBadges(file)).toEqual([]);
        expect(getMediaBadges(file, 2)).toEqual([ '7.1' ]);
    });
});

describe('getTracks', () => {
    it('puts the file’s own tracks first, then forced, then the default', () => {
        const file = source([
            { Type: 'Subtitle', Index: 4, IsExternal: true },
            { Type: 'Subtitle', Index: 3 },
            { Type: 'Subtitle', Index: 2, IsDefault: true },
            { Type: 'Subtitle', Index: 5, IsForced: true },
            { Type: 'Audio', Index: 1 }
        ]);
        expect(getTracks(file, 'Subtitle').map(track => track.Index)).toEqual([ 5, 2, 3, 4 ]);
        expect(getTracks(file, 'Audio').map(track => track.Index)).toEqual([ 1 ]);
    });
});

describe('getDefaultChoice', () => {
    it('uses the version’s defaults, with subtitles off when it has none', () => {
        expect(getDefaultChoice(source([], { DefaultAudioStreamIndex: 1 }))).toEqual({
            mediaSourceId: 's1', audioStreamIndex: 1, subtitleStreamIndex: -1
        });
    });
});

describe('getCredits', () => {
    it('groups people by role', () => {
        const credits = getCredits({
            People: [
                { Name: 'A', Type: 'Actor' }, { Name: 'D', Type: 'Director' },
                { Name: 'W', Type: 'Writer' }, { Name: 'G', Type: 'GuestStar' }, { Type: 'Actor' }
            ]
        });
        expect(credits.cast.map(p => p.Name)).toEqual([ 'A' ]);
        expect(credits.directors.map(p => p.Name)).toEqual([ 'D' ]);
        expect(credits.writers.map(p => p.Name)).toEqual([ 'W' ]);
        expect(credits.guestStars.map(p => p.Name)).toEqual([ 'G' ]);
    });
});

describe('isShowPage', () => {
    it('is the show page for shows and seasons', () => {
        expect(isShowPage({ Type: 'Series' })).toBe(true);
        expect(isShowPage({ Type: 'Season' })).toBe(true);
        expect(isShowPage({ Type: 'Episode' })).toBe(false);
    });
});

describe('pickSeason', () => {
    const seasons = [
        { Id: 'specials', IndexNumber: 0 },
        { Id: 's1', IndexNumber: 1 },
        { Id: 's2', IndexNumber: 2 }
    ];

    it('opens the season asked for', () => {
        expect(pickSeason(seasons, 's2', { SeasonId: 's1' })?.Id).toBe('s2');
    });

    it('otherwise opens the season of the next episode to watch', () => {
        expect(pickSeason(seasons, null, { SeasonId: 's2' })?.Id).toBe('s2');
    });

    it('otherwise opens the first real season, and specials only when there is nothing else', () => {
        expect(pickSeason(seasons)?.Id).toBe('s1');
        expect(pickSeason([ seasons[0] ])?.Id).toBe('specials');
        expect(pickSeason([])).toBeUndefined();
    });
});

describe('isMusicPage', () => {
    it('is the music page for albums and artists', () => {
        expect(isMusicPage({ Type: 'MusicAlbum' })).toBe(true);
        expect(isMusicPage({ Type: 'MusicArtist' })).toBe(true);
        expect(isMusicPage({ Type: 'Audio' })).toBe(false);
    });
});
