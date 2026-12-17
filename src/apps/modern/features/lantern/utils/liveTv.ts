import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';

import { getDisplayTime, toLocaleDateString } from 'scripts/datetime';

const toTime = (date: string | null | undefined) => {
    const time = date ? Date.parse(date) : NaN;
    return Number.isNaN(time) ? undefined : time;
};

const isBroadcast = (item: BaseItemDto) => item.Type === 'Program' || item.Type === 'Recording' || Boolean(item.TimerId);

/**
 * How far through its time slot a programme or recording is (0–100), or undefined when it isn't on now. Other items
 * also have start and end dates (a series has the dates it ran), so only broadcasts count.
 */
export function getAiredPercent(item: BaseItemDto, now = Date.now()) {
    const start = toTime(item.StartDate);
    const end = toTime(item.EndDate);
    if (!isBroadcast(item) || start === undefined || end === undefined || now < start || now >= end) return undefined;
    return (now - start) / (end - start) * 100;
}

/** "20:00 – 21:00", with the day in front when it isn't today. */
export function getAirTime(item: BaseItemDto, now = Date.now()) {
    const start = toTime(item.StartDate);
    if (start === undefined) return undefined;
    const end = toTime(item.EndDate);
    const startDate = new Date(start);
    const isToday = startDate.toDateString() === new Date(now).toDateString();
    const day = isToday || getAiredPercent(item, now) !== undefined ?
        '' :
        toLocaleDateString(startDate, { weekday: 'short', month: 'short', day: 'numeric' }) + ' ';
    const times = [ startDate, end === undefined ? undefined : new Date(end) ]
        .filter((date): date is Date => Boolean(date))
        .map(date => getDisplayTime(date));
    return day + times.join(' – ');
}

/** Being recorded right now: it has a timer and is on the air. */
export function isRecordingNow(item: BaseItemDto, now = Date.now()) {
    return Boolean(item.TimerId) && getAiredPercent(item, now) !== undefined;
}
