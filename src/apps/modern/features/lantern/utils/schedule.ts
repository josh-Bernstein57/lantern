import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import type { TimerInfoDto } from '@jellyfin/sdk/lib/generated-client/models/timer-info-dto';

/** One line of a schedule: a programme, or a planned recording of one. */
export interface ScheduleEntry {
    id: string;
    /** The programme's page. Missing when the guide no longer has it. */
    programId?: string;
    title: string;
    /** The episode's name, when it has one. */
    detail?: string;
    channel?: string;
    start: Date;
    end?: Date;
    isRecorded: boolean;
}

const toDate = (value?: string | null) => (value ? new Date(value) : undefined);

export function fromProgram(program: BaseItemDto): ScheduleEntry {
    return {
        id: program.Id!,
        programId: program.Id,
        title: program.Name ?? '',
        detail: program.EpisodeTitle ?? undefined,
        channel: program.ChannelName ?? undefined,
        start: toDate(program.StartDate) ?? new Date(0),
        end: toDate(program.EndDate),
        isRecorded: Boolean(program.TimerId) && program.Status !== 'Cancelled'
    };
}

export function fromTimer(timer: TimerInfoDto): ScheduleEntry {
    return {
        id: timer.Id!,
        programId: timer.ProgramInfo?.Id ?? timer.ProgramId ?? undefined,
        title: timer.Name ?? '',
        detail: timer.ProgramInfo?.EpisodeTitle ?? undefined,
        channel: timer.ChannelName ?? undefined,
        start: toDate(timer.StartDate) ?? new Date(0),
        end: toDate(timer.EndDate),
        isRecorded: timer.Status !== 'Cancelled'
    };
}

/** A schedule by day, each in order. */
export function groupSchedule(entries: ScheduleEntry[]) {
    const days: { day: Date; entries: ScheduleEntry[] }[] = [];
    [ ...entries ].sort((a, b) => a.start.getTime() - b.start.getTime()).forEach(entry => {
        const day = new Date(entry.start.getFullYear(), entry.start.getMonth(), entry.start.getDate());
        const last = days[days.length - 1];
        if (last?.day.getTime() === day.getTime()) last.entries.push(entry);
        else days.push({ day, entries: [ entry ] });
    });
    return days;
}
