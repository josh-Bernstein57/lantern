import { describe, expect, it } from 'vitest';

import { findCell, getGuideDays, getGuideSpan, getTimes, HALF_HOUR, layOutGuide, moveInGuide } from './guide';

const at = (hours: number) => new Date(2026, 2, 4, 0, 0).getTime() + hours * 2 * HALF_HOUR;
const iso = (hours: number) => new Date(at(hours)).toISOString();
const span = { start: at(10), end: at(34) };
const program = (Id: string, ChannelId: string, from: number, to: number) => ({ Id, ChannelId, StartDate: iso(from), EndDate: iso(to) });

describe('getGuideSpan', () => {
    it('starts today at the half hour running, and other days at midnight', () => {
        const now = new Date(2026, 2, 4, 10, 47);
        expect(getGuideSpan(new Date(2026, 2, 4), now).start).toBe(at(10.5));
        expect(getGuideSpan(new Date(2026, 2, 5), now).start).toBe(at(24));
        expect(getTimes(span)).toHaveLength(48);
    });
});

describe('getGuideDays', () => {
    it('goes as far as the guide does', () => {
        const now = new Date(2026, 2, 4, 10);
        expect(getGuideDays(new Date(2026, 2, 6, 8), now).map(day => day.getDate())).toEqual([ 4, 5, 6 ]);
        expect(getGuideDays(undefined, now)).toHaveLength(1);
    });
});

describe('layOutGuide', () => {
    it('cuts programmes to the hours shown and leaves out the rest', () => {
        const [ row, empty ] = layOutGuide([ { Id: 'a' }, { Id: 'b' } ], [
            program('late', 'a', 33, 36), program('now', 'a', 9, 11), program('over', 'a', 8, 10), { Id: 'timeless', ChannelId: 'a' }
        ], span);
        expect(row.cells.map(cell => cell.program.Id)).toEqual([ 'now', 'late' ]);
        expect(row.cells[0].start).toBe(span.start);
        expect(row.cells[1].end).toBe(span.end);
        expect(empty.cells).toEqual([]);
    });
});

describe('moving in the guide', () => {
    const rows = layOutGuide([ { Id: 'a' }, { Id: 'b' }, { Id: 'c' } ], [
        program('a1', 'a', 10, 13), program('a2', 'a', 13, 14),
        program('b1', 'b', 10, 11), program('b2', 'b', 11, 12), program('b3', 'b', 12, 15)
    ], span);

    it('keeps to the time of day from channel to channel', () => {
        expect(moveInGuide(rows, { row: 0, cell: 0 }, 'ArrowDown', at(12.5))).toEqual({ row: 1, cell: 2 });
        expect(moveInGuide(rows, { row: 1, cell: 1 }, 'ArrowUp', at(11))).toEqual({ row: 0, cell: 0 });
    });

    it('lands on the channel when it has no programmes', () => {
        expect(moveInGuide(rows, { row: 1, cell: 0 }, 'ArrowDown', at(10))).toEqual({ row: 2, cell: -1 });
        expect(findCell([], at(10))).toBe(-1);
    });

    it('leaves upwards and to the left, and stops at the other edges', () => {
        expect(moveInGuide(rows, { row: 0, cell: 0 }, 'ArrowUp', at(10))).toBeUndefined();
        expect(moveInGuide(rows, { row: 0, cell: 0 }, 'ArrowLeft', at(10))).toEqual({ row: 0, cell: -1 });
        expect(moveInGuide(rows, { row: 0, cell: -1 }, 'ArrowLeft', at(10))).toBeUndefined();
        expect(moveInGuide(rows, { row: 0, cell: 1 }, 'ArrowRight', at(10))).toEqual({ row: 0, cell: 1 });
        expect(moveInGuide(rows, { row: 2, cell: -1 }, 'ArrowDown', at(10))).toEqual({ row: 2, cell: -1 });
    });

    it('finds the nearest programme when nothing is on', () => {
        expect(findCell(rows[0].cells, at(20))).toBe(1);
    });
});
