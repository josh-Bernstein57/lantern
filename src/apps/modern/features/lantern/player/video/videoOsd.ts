import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import type { ChapterInfo } from '@jellyfin/sdk/lib/generated-client/models/chapter-info';
import type { TrickplayInfoDto } from '@jellyfin/sdk/lib/generated-client/models/trickplay-info-dto';

/** Ticks in a second, the unit of every position and length from the server. */
export const TICKS_PER_SECOND = 10_000_000;

/** How long the controls stay after the last movement or key while playing, in ms. */
export const OSD_HIDE_DELAY = 3000;

/** Seek presses closer together than this count as one run, which speeds up; the seek happens when it ends. */
export const SEEK_RUN_GAP = 700;

/**
 * Live TV keeps the existing player: its controls follow the programme's air time, show what's on next and record,
 * none of which the Lantern controls do yet.
 */
export function usesLanternVideoOsd(item: BaseItemDto | undefined) {
    return !item || (item.Type !== 'TvChannel' && item.Type !== 'Program');
}

/** The large line (the film, or the show) and the small one (year, or season, episode and its name). */
export function getVideoTitle(item: BaseItemDto | undefined): { title: string; subtitle: string } {
    if (!item) return { title: '', subtitle: '' };

    if (item.Type === 'Episode') {
        const numbers = [
            item.ParentIndexNumber != null ? `S${item.ParentIndexNumber}` : '',
            item.IndexNumber != null ? `E${item.IndexNumber}` : ''
        ].filter(Boolean).join(' · ');
        return {
            title: item.SeriesName || item.Name || '',
            subtitle: [ numbers, item.SeriesName ? item.Name : '' ].filter(Boolean).join('  ')
        };
    }

    const year = item.ProductionYear ? String(item.ProductionYear) : '';
    return { title: item.Name || '', subtitle: item.Type === 'Movie' ? year : '' };
}

/**
 * The trickplay size to use: the largest no wider than a fifth of the screen (as the existing player picks), else the
 * smallest there is.
 */
export function pickTrickplayInfo(
    trickplay: BaseItemDto['Trickplay'],
    mediaSourceId: string | null | undefined,
    maxWidth: number
): TrickplayInfoDto | undefined {
    const resolutions = mediaSourceId ? trickplay?.[mediaSourceId] : undefined;
    if (!resolutions) return undefined;

    let best: TrickplayInfoDto | undefined;
    for (const info of Object.values(resolutions)) {
        if (!info.Width) continue;
        if (!best?.Width
            || (info.Width < best.Width && best.Width > maxWidth)
            || (info.Width > best.Width && info.Width <= maxWidth)) {
            best = info;
        }
    }
    return best;
}

/** Which trickplay sheet holds the frame for a position, and where in it (as a CSS background offset). */
export function getTrickplayFrame(info: TrickplayInfoDto, positionTicks: number) {
    const width = info.Width ?? 0;
    const height = info.Height ?? 0;
    const columns = info.TileWidth || 1;
    const tilesPerSheet = columns * (info.TileHeight || 1);
    const tile = Math.max(0, Math.floor(positionTicks / 10_000 / (info.Interval || 10_000)));
    const offset = tile % tilesPerSheet;

    return {
        sheet: Math.floor(tile / tilesPerSheet),
        x: -(offset % columns) * width,
        y: -Math.floor(offset / columns) * height
    };
}

/** The chapter playing at a position, or -1 before the first. */
export function getChapterIndex(chapters: ChapterInfo[] | null | undefined, positionTicks: number) {
    let index = -1;
    (chapters ?? []).forEach((chapter, i) => {
        if (positionTicks >= (chapter.StartPositionTicks ?? 0)) index = i;
    });
    return index;
}

/**
 * The seek step for the nth press of a run (from 1): the user's skip length for the first three, then three times it,
 * then six times, so holding Left or Right crosses a film in seconds.
 */
export function getSeekStep(baseSeconds: number, press: number) {
    if (press > 6) return baseSeconds * 6;
    if (press > 3) return baseSeconds * 3;
    return baseSeconds;
}

/** A position kept within the video. */
export function clampTicks(ticks: number, runtimeTicks: number) {
    return Math.min(Math.max(ticks, 0), Math.max(runtimeTicks, 0));
}

/** When the video will end at this speed, for "Ends at". */
export function getEndsAt(positionTicks: number, runtimeTicks: number, playbackRate: number, now: number) {
    if (!runtimeTicks) return undefined;
    const remainingMs = (runtimeTicks - positionTicks) / 10_000 / (playbackRate || 1);
    return new Date(now + remainingMs);
}

/**
 * When the Up next card shows for an episode, in ticks: 30–40 s before the end depending on the length (as the
 * existing player does), and never for episodes under 10 minutes.
 */
export function getUpNextStart(runtimeTicks: number) {
    const minute = 60 * TICKS_PER_SECOND;
    if (runtimeTicks < 10 * minute) return undefined;
    let secondsLeft = 30;
    if (runtimeTicks >= 50 * minute) secondsLeft = 40;
    else if (runtimeTicks >= 40 * minute) secondsLeft = 35;
    return runtimeTicks - secondsLeft * TICKS_PER_SECOND;
}

/** Whether the Up next card is due: from its start until 20 s before the end. */
export function isUpNextDue(positionTicks: number, runtimeTicks: number) {
    const start = getUpNextStart(runtimeTicks);
    return start != null && positionTicks >= start && runtimeTicks - positionTicks >= 20 * TICKS_PER_SECOND;
}

/** What SyncPlay is waiting for, shown in the middle of the picture (as the existing player's icon). */
export type SyncPlayStatus = 'schedule-play' | 'unpause' | 'pause' | 'seek' | 'buffering' | 'wait-pause' | 'wait-unpause';

/** The status for a SyncPlay group state and the reason for it, as the existing player maps them. */
export function getSyncPlayStatus(state: string, reason: string): SyncPlayStatus | 'clear' | undefined {
    if (state === 'Playing' && (reason === 'Unpause' || reason === 'Ready')) return 'schedule-play';
    if (state === 'Paused') {
        if (reason === 'Pause') return 'pause';
        return reason === 'Ready' ? 'clear' : undefined;
    }
    if (state !== 'Waiting') return undefined;
    const waiting: Record<string, SyncPlayStatus> = { Seek: 'seek', Buffer: 'buffering', Pause: 'wait-pause', Unpause: 'wait-unpause' };
    return waiting[reason];
}
