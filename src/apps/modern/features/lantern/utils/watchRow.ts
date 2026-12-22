import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';

/**
 * Continue watching and Next up as one row, the most recently watched first. The server gives a part-watched title
 * its own time; a show's next episode takes the time its show was last watched, or the place it had in Next up.
 * A show appears once: the episode under way wins over the next one.
 */
export function joinWatchRows(resume: BaseItemDto[], nextUp: BaseItemDto[], lastWatched: Record<string, string>) {
    const started = new Set(resume.map(item => item.SeriesId).filter(Boolean));
    const time = (date?: string | null) => (date ? new Date(date).getTime() : 0);

    let previous = Infinity;
    const next = nextUp.filter(item => !item.SeriesId || !started.has(item.SeriesId)).map(item => {
        // Next up comes in order, so a show without a time goes right after the one before it
        const at = Math.min(time(item.SeriesId ? lastWatched[item.SeriesId] : undefined) || previous, previous);
        previous = at;
        return { item, at };
    });
    const under = resume.map(item => ({ item, at: time(item.UserData?.LastPlayedDate) }));

    // Sorting is stable, so equal times keep the title under way first
    return [ ...under, ...next ].sort((a, b) => (a.at === b.at ? 0 : b.at - a.at)).map(entry => entry.item);
}

/** When each show was last watched, from recently played episodes. */
export function getLastWatched(episodes: BaseItemDto[]) {
    const dates: Record<string, string> = {};
    for (const { SeriesId, UserData } of episodes) {
        const date = UserData?.LastPlayedDate;
        if (SeriesId && date && (!dates[SeriesId] || date > dates[SeriesId])) dates[SeriesId] = date;
    }
    return dates;
}

/** History by day, newest first. */
export function groupByDay(items: BaseItemDto[]) {
    const days: { day: Date; items: BaseItemDto[] }[] = [];
    for (const item of items) {
        if (!item.UserData?.LastPlayedDate) continue;
        const date = new Date(item.UserData.LastPlayedDate);
        const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
        const last = days[days.length - 1];
        if (last?.day.getTime() === day.getTime()) last.items.push(item);
        else days.push({ day, items: [ item ] });
    }
    return days;
}
