import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';

export const HALF_HOUR = 30 * 60 * 1000;
const HOUR = 2 * HALF_HOUR;

/** What the guide shows at once: this many hours from its start. */
export const GUIDE_HOURS = 24;

export interface GuideSpan {
    start: number;
    end: number;
}

/** A programme as placed in the guide: cut to the hours shown. */
export interface GuideCell extends GuideSpan {
    program: BaseItemDto;
}

export interface GuideRowData {
    channel: BaseItemDto;
    cells: GuideCell[];
}

/** The hours of a day: all of it, or today from the half hour now running. */
export function getGuideSpan(day: Date, now = new Date()): GuideSpan {
    const isToday = day.toDateString() === now.toDateString();
    const start = isToday ?
        Math.floor(now.getTime() / HALF_HOUR) * HALF_HOUR :
        new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime();
    return { start, end: start + GUIDE_HOURS * HOUR };
}

/** The days there's a guide for, today first. */
export function getGuideDays(guideEnd: Date | undefined, now = new Date(), most = 14) {
    const days: Date[] = [];
    for (let i = 0; i < most; i++) {
        const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
        if (i > 0 && (!guideEnd || day >= guideEnd)) break;
        days.push(day);
    }
    return days;
}

/** The times along the top, every half hour. */
export function getTimes({ start, end }: GuideSpan) {
    const times: number[] = [];
    for (let time = start; time < end; time += HALF_HOUR) times.push(time);
    return times;
}

/** The programmes by channel, in the order of the channels, each cut to the hours shown. */
export function layOutGuide(channels: BaseItemDto[], programs: BaseItemDto[], span: GuideSpan): GuideRowData[] {
    const byChannel = new Map<string, GuideCell[]>();
    programs.forEach(program => {
        const start = Math.max(span.start, Date.parse(program.StartDate ?? ''));
        const end = Math.min(span.end, Date.parse(program.EndDate ?? ''));
        if (Number.isNaN(start) || Number.isNaN(end) || end <= start || !program.ChannelId) return;
        const cells = byChannel.get(program.ChannelId) ?? [];
        cells.push({ program, start, end });
        byChannel.set(program.ChannelId, cells);
    });
    return channels.map(channel => ({
        channel,
        cells: (byChannel.get(channel.Id!) ?? []).sort((a, b) => a.start - b.start)
    }));
}

/** The programme on at a time, or the nearest to it when nothing is. -1 when the channel has none. */
export function findCell(cells: GuideCell[], time: number) {
    const on = cells.findIndex(cell => cell.start <= time && time < cell.end);
    if (on >= 0 || !cells.length) return on;
    const distance = (cell: GuideCell) => (time < cell.start ? cell.start - time : time - cell.end);
    return cells.reduce((nearest, cell, index) => (distance(cell) < distance(cells[nearest]) ? index : nearest), 0);
}

/** Where the focus is: a row, and a programme in it, or the channel itself (-1). */
export interface GuidePosition {
    row: number;
    cell: number;
}

/**
 * Where an arrow key goes from a position. Up and Down keep to the same time (`time`) from channel to channel.
 * Undefined when the key leads out of the guide.
 */
export function moveInGuide(rows: GuideRowData[], { row, cell }: GuidePosition, key: string, time: number): GuidePosition | undefined {
    switch (key) {
        case 'ArrowLeft': return cell >= 0 ? { row, cell: cell - 1 } : undefined;
        case 'ArrowRight': return cell < rows[row].cells.length - 1 ? { row, cell: cell + 1 } : { row, cell };
        case 'ArrowUp':
        case 'ArrowDown': {
            const next = row + (key === 'ArrowUp' ? -1 : 1);
            if (next < 0) return undefined;
            if (next >= rows.length) return { row, cell };
            return { row: next, cell: cell < 0 ? -1 : findCell(rows[next].cells, time) };
        }
        default: return undefined;
    }
}

/** The kinds of programme that can be picked out. */
export const GUIDE_KINDS = {
    all: { name: 'All', matches: () => true },
    movies: { name: 'Movies', matches: (program: BaseItemDto) => Boolean(program.IsMovie) },
    series: { name: 'Shows', matches: (program: BaseItemDto) => Boolean(program.IsSeries) },
    sports: { name: 'Sports', matches: (program: BaseItemDto) => Boolean(program.IsSports) },
    kids: { name: 'HeaderForKids', matches: (program: BaseItemDto) => Boolean(program.IsKids) },
    news: { name: 'News', matches: (program: BaseItemDto) => Boolean(program.IsNews) }
} as const;

export type GuideKind = keyof typeof GUIDE_KINDS;

/** What makes a showing special, as a string to translate: live, a premiere, or a new episode. */
export function getProgramMark(program: BaseItemDto) {
    if (program.IsLive) return 'Live';
    if (program.IsPremiere) return 'Premiere';
    return program.IsSeries && !program.IsRepeat && program.PremiereDate ? 'New' : undefined;
}
