import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = vi.hoisted(() => new Map<string, string>());
vi.mock('scripts/settings/userSettings', () => ({
    get: (name: string) => store.get(name),
    set: (name: string, value: string) => store.set(name, value)
}));
vi.mock('lib/globalize', () => ({ default: { translate: (key: string, value?: unknown) => (value === undefined ? key : `${key} ${value}`) } }));

import { hideFromNextUp, isHiddenFromNextUp, setRewatch, SPOILER_GUARD } from './preferences';
import { guardSpoilers } from './spoilers';
import { isOnWatchlist } from './watchlist';
import { getLastWatched, groupByDay, joinWatchRows } from './watchRow';

const item = (Id: string, rest: object = {}) => ({ Id, ...rest } as BaseItemDto);
const ids = (items: BaseItemDto[]) => items.map(({ Id }) => Id);

beforeEach(() => store.clear());

describe('joinWatchRows', () => {
    const film = item('film', { UserData: { LastPlayedDate: '2026-12-20T10:00:00Z' } });
    const underWay = item('a2', { SeriesId: 'a', UserData: { LastPlayedDate: '2026-12-18T10:00:00Z' } });
    const nextA = item('a3', { SeriesId: 'a' });
    const nextB = item('b1', { SeriesId: 'b' });
    const nextC = item('c1', { SeriesId: 'c' });

    it('puts the most recently watched first, each show once', () => {
        expect(ids(joinWatchRows([ film, underWay ], [ nextB, nextA, nextC ], { b: '2026-12-21T10:00:00Z', c: '2026-12-19T10:00:00Z' })))
            .toEqual([ 'b1', 'film', 'c1', 'a2' ]);
    });

    it('keeps the order of Next up for shows without a time', () => {
        expect(ids(joinWatchRows([ film ], [ nextB, nextC ], { b: '2026-12-19T10:00:00Z' }))).toEqual([ 'film', 'b1', 'c1' ]);
        expect(ids(joinWatchRows([], [ nextB, nextC ], {}))).toEqual([ 'b1', 'c1' ]);
    });
});

describe('getLastWatched', () => {
    it('takes the latest date of each show', () => {
        expect(getLastWatched([
            item('1', { SeriesId: 'a', UserData: { LastPlayedDate: '2026-01-01' } }),
            item('2', { SeriesId: 'a', UserData: { LastPlayedDate: '2026-02-01' } }),
            item('3', { SeriesId: 'b' })
        ])).toEqual({ a: '2026-02-01' });
    });
});

describe('groupByDay', () => {
    it('starts a new day at midnight and leaves out what was never played', () => {
        const at = (Id: string, date: Date) => item(Id, { UserData: { LastPlayedDate: date.toISOString() } });
        const days = groupByDay([ at('1', new Date(2026, 11, 22, 0, 5)), at('2', new Date(2026, 11, 21, 23, 55)), at('3', new Date(2026, 11, 21, 9)), item('4') ]);
        expect(days.map(day => ids(day.items))).toEqual([ [ '1' ], [ '2', '3' ] ]);
    });
});

describe('Next up', () => {
    it('hides a show until another episode is next, or it is put back', () => {
        hideFromNextUp('a', 'a3');
        expect(isHiddenFromNextUp('a', 'a3')).toBe(true);
        expect(isHiddenFromNextUp('a', 'a4')).toBe(false);
        hideFromNextUp('a');
        expect(isHiddenFromNextUp('a', 'a3')).toBe(false);
    });
});

describe('isOnWatchlist', () => {
    it('drops a title once watched', () => {
        expect(isOnWatchlist(item('f', { UserData: { Likes: true } }))).toBe(true);
        expect(isOnWatchlist(item('f', { UserData: { Likes: true, Played: true, PlayCount: 1 } }))).toBe(false);
        expect(isOnWatchlist(item('f', { UserData: {} }))).toBe(false);
    });

    it('keeps a watched title added to see again, until it has been', () => {
        setRewatch('f', 1);
        expect(isOnWatchlist(item('f', { UserData: { Likes: true, Played: true, PlayCount: 1 } }))).toBe(true);
        expect(isOnWatchlist(item('f', { UserData: { Likes: true, Played: true, PlayCount: 2 } }))).toBe(false);
    });
});

describe('guardSpoilers', () => {
    const episode = item('e', { Type: 'Episode', IndexNumber: 3, Name: 'The butler did it', Overview: 'He did.', People: [ { Type: 'GuestStar' }, { Type: 'Actor' } ] });

    it('does nothing unless turned on', () => {
        expect(guardSpoilers(episode)).toBe(episode);
    });

    it('hides episodes not started, and nothing else', () => {
        store.set(SPOILER_GUARD, 'true');
        expect(guardSpoilers(episode)).toMatchObject({ Name: 'LanternEpisodeNumber 3', Overview: 'LanternSpoilerHidden', People: [ { Type: 'Actor' } ] });
        const started = { ...episode, UserData: { PlaybackPositionTicks: 5 } } as BaseItemDto;
        expect(guardSpoilers(started)).toBe(started);
        const film = item('f', { Type: 'Movie', Name: 'Film' });
        expect(guardSpoilers(film)).toBe(film);
    });
});
