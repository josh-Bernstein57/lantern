import { describe, expect, it } from 'vitest';

import {
    TICKS_PER_SECOND, clampTicks, getChapterIndex, getEndsAt, getSeekStep, getSyncPlayStatus, getTrickplayFrame, getUpNextStart,
    getVideoTitle, isUpNextDue, pickTrickplayInfo, usesLanternVideoOsd
} from './videoOsd';

const MINUTE = 60 * TICKS_PER_SECOND;

describe('usesLanternVideoOsd', () => {
    it('takes films, episodes and other videos', () => {
        expect(usesLanternVideoOsd({ Type: 'Movie' })).toBe(true);
        expect(usesLanternVideoOsd({ Type: 'Episode' })).toBe(true);
        expect(usesLanternVideoOsd(undefined)).toBe(true);
    });

    it('leaves live TV to the existing player', () => {
        expect(usesLanternVideoOsd({ Type: 'TvChannel' })).toBe(false);
        expect(usesLanternVideoOsd({ Type: 'Program' })).toBe(false);
    });
});

describe('getVideoTitle', () => {
    it('shows an episode under its show, with season and number', () => {
        expect(getVideoTitle({ Type: 'Episode', SeriesName: 'Pioneer One', Name: 'Earthfall', ParentIndexNumber: 1, IndexNumber: 2 }))
            .toEqual({ title: 'Pioneer One', subtitle: 'S1 · E2  Earthfall' });
    });

    it('shows a film with its year', () => {
        expect(getVideoTitle({ Type: 'Movie', Name: 'Dracula', ProductionYear: 1931 })).toEqual({ title: 'Dracula', subtitle: '1931' });
    });

    it('shows other videos by name', () => {
        expect(getVideoTitle({ Type: 'Video', Name: 'Clip', ProductionYear: 2020 })).toEqual({ title: 'Clip', subtitle: '' });
    });
});

describe('trickplay', () => {
    const sizes = {
        source: {
            160: { Width: 160, Height: 90, TileWidth: 10, TileHeight: 10, Interval: 10000 },
            320: { Width: 320, Height: 180, TileWidth: 10, TileHeight: 10, Interval: 10000 },
            640: { Width: 640, Height: 360, TileWidth: 10, TileHeight: 10, Interval: 10000 }
        }
    };

    it('picks the largest size within the limit', () => {
        expect(pickTrickplayInfo(sizes, 'source', 400)?.Width).toBe(320);
        expect(pickTrickplayInfo(sizes, 'source', 1000)?.Width).toBe(640);
    });

    it('falls back to the smallest when all are too large', () => {
        expect(pickTrickplayInfo(sizes, 'source', 100)?.Width).toBe(160);
    });

    it('has nothing for another media source', () => {
        expect(pickTrickplayInfo(sizes, 'other', 400)).toBeUndefined();
        expect(pickTrickplayInfo(undefined, 'source', 400)).toBeUndefined();
    });

    it('finds the sheet and the frame in it', () => {
        const info = sizes.source[320];
        expect(getTrickplayFrame(info, 0)).toEqual({ sheet: 0, x: -0, y: -0 });
        // 54 s: the sixth frame, first row
        expect(getTrickplayFrame(info, 54 * TICKS_PER_SECOND)).toEqual({ sheet: 0, x: -1600, y: -0 });
        // 125 s: frame 12, second row, third column
        expect(getTrickplayFrame(info, 125 * TICKS_PER_SECOND)).toEqual({ sheet: 0, x: -640, y: -180 });
        // 1000 s: frame 100, the first of the second sheet
        expect(getTrickplayFrame(info, 1000 * TICKS_PER_SECOND)).toEqual({ sheet: 1, x: -0, y: -0 });
    });
});

describe('getChapterIndex', () => {
    const chapters = [ { StartPositionTicks: 0 }, { StartPositionTicks: 10 * MINUTE }, { StartPositionTicks: 20 * MINUTE } ];

    it('finds the chapter playing', () => {
        expect(getChapterIndex(chapters, 0)).toBe(0);
        expect(getChapterIndex(chapters, 15 * MINUTE)).toBe(1);
        expect(getChapterIndex(chapters, 25 * MINUTE)).toBe(2);
    });

    it('is -1 without chapters', () => {
        expect(getChapterIndex(undefined, 5)).toBe(-1);
        expect(getChapterIndex([ { StartPositionTicks: 10 } ], 5)).toBe(-1);
    });
});

describe('seeking', () => {
    it('speeds up as a key is held', () => {
        expect([ 1, 2, 3, 4, 5, 6, 7, 20 ].map(press => getSeekStep(10, press))).toEqual([ 10, 10, 10, 30, 30, 30, 60, 60 ]);
    });

    it('stays within the video', () => {
        expect(clampTicks(-5, 100)).toBe(0);
        expect(clampTicks(150, 100)).toBe(100);
        expect(clampTicks(50, 100)).toBe(50);
    });
});

describe('getEndsAt', () => {
    it('adds what is left at the playing speed', () => {
        const now = Date.UTC(2026, 11, 20, 20, 0);
        expect(getEndsAt(30 * MINUTE, 90 * MINUTE, 1, now)?.getTime()).toBe(now + 60 * 60_000);
        expect(getEndsAt(30 * MINUTE, 90 * MINUTE, 2, now)?.getTime()).toBe(now + 30 * 60_000);
    });

    it('has nothing without a length', () => {
        expect(getEndsAt(0, 0, 1, 0)).toBeUndefined();
    });
});

describe('Up next', () => {
    it('starts 30–40 s before the end depending on the length', () => {
        expect(getUpNextStart(20 * MINUTE)).toBe(20 * MINUTE - 30 * TICKS_PER_SECOND);
        expect(getUpNextStart(42 * MINUTE)).toBe(42 * MINUTE - 35 * TICKS_PER_SECOND);
        expect(getUpNextStart(55 * MINUTE)).toBe(55 * MINUTE - 40 * TICKS_PER_SECOND);
    });

    it('never shows for short videos', () => {
        expect(getUpNextStart(9 * MINUTE)).toBeUndefined();
        expect(isUpNextDue(9 * MINUTE - TICKS_PER_SECOND, 9 * MINUTE)).toBe(false);
    });

    it('is due from its start until 20 s before the end', () => {
        const runtime = 20 * MINUTE;
        expect(isUpNextDue(runtime - 31 * TICKS_PER_SECOND, runtime)).toBe(false);
        expect(isUpNextDue(runtime - 30 * TICKS_PER_SECOND, runtime)).toBe(true);
        expect(isUpNextDue(runtime - 19 * TICKS_PER_SECOND, runtime)).toBe(false);
    });
});

describe('getSyncPlayStatus', () => {
    it('maps the group state as the existing player does', () => {
        expect(getSyncPlayStatus('Playing', 'Unpause')).toBe('schedule-play');
        expect(getSyncPlayStatus('Playing', 'Ready')).toBe('schedule-play');
        expect(getSyncPlayStatus('Paused', 'Pause')).toBe('pause');
        expect(getSyncPlayStatus('Paused', 'Ready')).toBe('clear');
        expect(getSyncPlayStatus('Waiting', 'Seek')).toBe('seek');
        expect(getSyncPlayStatus('Waiting', 'Buffer')).toBe('buffering');
        expect(getSyncPlayStatus('Waiting', 'Pause')).toBe('wait-pause');
        expect(getSyncPlayStatus('Waiting', 'Unpause')).toBe('wait-unpause');
        expect(getSyncPlayStatus('Idle', 'Stop')).toBeUndefined();
    });
});
