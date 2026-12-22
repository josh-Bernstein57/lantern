import * as userSettings from 'scripts/settings/userSettings';

/*
 * Lantern's own preferences, kept with the user's display preferences on the server, so they follow the person to
 * every device. The server stores plain text.
 */

/** Continue watching and Next up as one row (on unless turned off). */
export const JOIN_WATCH_ROWS = 'lanternJoinWatchRows';
/** Hide the picture, name and synopsis of episodes not watched yet (off unless turned on). */
export const SPOILER_GUARD = 'lanternSpoilerGuard';
/** Shows taken out of Next up: series id → the episode it offered then. */
const HIDDEN_NEXT_UP = 'lanternHiddenNextUp';
/** Watched films put on My List to see again: item id → times played when added. */
const REWATCH = 'lanternRewatch';

/** Plenty for lists people tidy by hand, and small enough to send with the preferences. */
const MAX_ENTRIES = 60;

export const isWatchRowsJoined = () => userSettings.get(JOIN_WATCH_ROWS) !== 'false';
export const isSpoilerGuardOn = () => userSettings.get(SPOILER_GUARD) === 'true';

type Entries<T> = Record<string, T>;

function readEntries<T>(name: string): Entries<T> {
    try {
        const value: unknown = JSON.parse(userSettings.get(name) || '{}');
        return value && typeof value === 'object' && !Array.isArray(value) ? value as Entries<T> : {};
    } catch {
        return {};
    }
}

function writeEntry<T>(name: string, key: string, value: T | undefined) {
    const entries = Object.entries(readEntries<T>(name)).filter(([ entry ]) => entry !== key);
    if (value !== undefined) entries.push([ key, value ]);
    // The oldest go first
    userSettings.set(name, JSON.stringify(Object.fromEntries(entries.slice(-MAX_ENTRIES))));
}

/** Leaves a show out of Next up until another of its episodes is next. Without an episode, puts it back. */
export const hideFromNextUp = (seriesId: string, episodeId?: string) => writeEntry(HIDDEN_NEXT_UP, seriesId, episodeId);

export const isHiddenFromNextUp = (seriesId: string | null | undefined, episodeId: string | undefined) => (
    Boolean(seriesId && episodeId) && readEntries<string>(HIDDEN_NEXT_UP)[seriesId!] === episodeId
);

export const setRewatch = (itemId: string, playCount?: number) => writeEntry(REWATCH, itemId, playCount);

export const getRewatchCount = (itemId: string | undefined) => (itemId ? readEntries<number>(REWATCH)[itemId] : undefined);
