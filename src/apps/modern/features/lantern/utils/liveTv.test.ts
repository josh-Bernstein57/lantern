import { describe, expect, it, vi } from 'vitest';

import { getCardText } from './itemText';
import { getAiredPercent, getAirTime, isRecordingNow } from './liveTv';

vi.mock('scripts/datetime', () => ({
    getDisplayDuration: () => '1h',
    getDisplayTime: (date: Date) => `${date.getHours()}:${String(date.getMinutes()).padStart(2, '0')}`,
    toLocaleDateString: (date: Date) => `day ${date.getDate()}`
}));

const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute);
const programme = {
    Type: 'Program' as const,
    Name: 'Evening News',
    ChannelName: 'Channel 4',
    StartDate: at(18, 20).toISOString(),
    EndDate: at(18, 21).toISOString()
};

describe('getAiredPercent', () => {
    it('follows the clock while a programme is on', () => {
        expect(getAiredPercent(programme, at(18, 20, 15).getTime())).toBe(25);
        expect(getAiredPercent(programme, at(18, 19, 59).getTime())).toBeUndefined();
        expect(getAiredPercent(programme, at(18, 21).getTime())).toBeUndefined();
    });

    it('ignores the dates a series ran, and missing dates', () => {
        expect(getAiredPercent({ ...programme, Type: 'Series' }, at(18, 20, 15).getTime())).toBeUndefined();
        expect(getAiredPercent({ Type: 'Program' })).toBeUndefined();
    });
});

describe('getAirTime', () => {
    it('shows the times, with the day when it isn\'t today', () => {
        expect(getAirTime(programme, at(18, 9).getTime())).toBe('20:00 – 21:00');
        expect(getAirTime(programme, at(17, 9).getTime())).toBe('day 18 20:00 – 21:00');
    });

    it('leaves the day out for a programme that started yesterday and is still on', () => {
        const late = { ...programme, StartDate: at(18, 23).toISOString(), EndDate: at(19, 1).toISOString() };
        expect(getAirTime(late, at(19, 0, 30).getTime())).toBe('23:00 – 1:00');
    });

    it('goes under a programme\'s card with its channel', () => {
        vi.useFakeTimers({ now: at(18, 20, 15) });
        expect(getCardText(programme)).toEqual({ title: 'Evening News', subtitle: '20:00 – 21:00 · Channel 4' });
        vi.useRealTimers();
    });
});

describe('isRecordingNow', () => {
    it('needs a timer and to be on the air', () => {
        const now = at(18, 20, 15).getTime();
        expect(isRecordingNow({ ...programme, TimerId: 't' }, now)).toBe(true);
        expect(isRecordingNow(programme, now)).toBe(false);
        expect(isRecordingNow({ ...programme, TimerId: 't' }, at(18, 19).getTime())).toBe(false);
    });
});
