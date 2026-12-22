import globalize from 'lib/globalize';

const DAY_MS = 24 * 60 * 60 * 1000;

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

/** "Yesterday", "Today", "Tomorrow", or "Friday, March 7", with the year when it isn't this one. */
export function formatDay(day: Date, today = new Date()) {
    // Rounded: a day is an hour longer or shorter when the clocks change
    const offset = Math.round((startOfDay(day) - startOfDay(today)) / DAY_MS);
    if (offset === 0) return globalize.translate('LanternToday');
    if (offset === -1) return globalize.translate('Yesterday');
    if (offset === 1) return globalize.translate('LanternTomorrow');
    return day.toLocaleDateString(globalize.getCurrentDateTimeLocale(), {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        ...(day.getFullYear() !== today.getFullYear() && { year: 'numeric' })
    });
}
