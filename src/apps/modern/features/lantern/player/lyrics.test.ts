import { describe, expect, it, vi } from 'vitest';

vi.mock('hooks/useApi', () => ({ useApi: () => ({}) }));

import { getCurrentLine, hasLyrics, isSynced } from './lyrics';

describe('lyrics', () => {
    it('only songs that say so have lyrics', () => {
        expect(hasLyrics({ Type: 'Audio', HasLyrics: true })).toBe(true);
        expect(hasLyrics({ Type: 'Audio', HasLyrics: false })).toBe(false);
        expect(hasLyrics({ Type: 'Movie', HasLyrics: true })).toBe(false);
        expect(hasLyrics(undefined)).toBe(false);
    });

    it('lyrics are synced when every line has a start', () => {
        expect(isSynced([ { Text: 'a', Start: 0 }, { Text: 'b', Start: 10 } ])).toBe(true);
        expect(isSynced([ { Text: 'a', Start: 0 }, { Text: 'b' } ])).toBe(false);
        expect(isSynced([])).toBe(false);
    });

    it('finds the line being sung', () => {
        const lines = [ { Text: 'a', Start: 100 }, { Text: 'b', Start: 200 }, { Text: 'c', Start: 300 } ];
        expect(getCurrentLine(lines, 50)).toBe(-1);
        expect(getCurrentLine(lines, 100)).toBe(0);
        expect(getCurrentLine(lines, 250)).toBe(1);
        expect(getCurrentLine(lines, 9999)).toBe(2);
    });
});
