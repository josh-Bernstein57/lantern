import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';

import { getDisplayDuration } from 'scripts/datetime';

import { getAirTime } from './liveTv';

/** "S2 · E5", or just "E5" for specials and shows without seasons. */
export function getEpisodeNumber(item: BaseItemDto) {
    const parts: string[] = [];
    if (item.ParentIndexNumber != null) parts.push('S' + item.ParentIndexNumber);
    if (item.IndexNumber != null) parts.push('E' + item.IndexNumber);
    return parts.join(' · ');
}

/** "2019", or "2019–2023" for a series that has ended. */
export function getYears(item: BaseItemDto) {
    if (!item.ProductionYear) return undefined;
    const start = String(item.ProductionYear);
    if (item.Type !== 'Series' || !item.EndDate) return start;
    const end = new Date(item.EndDate).getFullYear();
    return end && end !== item.ProductionYear ? `${start}–${end}` : start;
}

/** The facts line for a title: years, age rating, length and genres, or the time and channel of a programme. */
export function getMetaLine(item: BaseItemDto) {
    const hasLength = item.Type === 'Movie' || item.Type === 'Episode' || item.Type === 'Video';
    return [
        item.Type === 'Program' ? getAirTime(item) : getYears(item),
        item.Type === 'Program' ? item.ChannelName : undefined,
        item.OfficialRating,
        hasLength && item.RunTimeTicks ? getDisplayDuration(item.RunTimeTicks) : undefined,
        item.Genres?.slice(0, 3).join(', ')
    ].filter(Boolean).join('  ·  ');
}

/**
 * The two lines under a card. Episodes lead with the show, the way people look for them, and put the episode
 * number and name second; music leads with the album or track and puts the artist second; programmes say when
 * they're on and where.
 */
export function getCardText(item: BaseItemDto) {
    const name = item.Name ?? '';

    switch (item.Type) {
        case 'Episode': {
            const number = getEpisodeNumber(item);
            return {
                title: item.SeriesName ?? name,
                subtitle: [ number, item.SeriesName ? name : '' ].filter(Boolean).join(' · ') || undefined
            };
        }
        case 'Audio':
        case 'MusicAlbum':
            return { title: name, subtitle: item.AlbumArtist ?? item.Artists?.[0] ?? undefined };
        case 'Program':
            return { title: name, subtitle: [ getAirTime(item), item.ChannelName ].filter(Boolean).join(' · ') || undefined };
        case 'TvChannel':
            return { title: name, subtitle: item.CurrentProgram?.Name ?? undefined };
        case 'SeriesTimer' as BaseItemDto['Type']:
            return { title: name, subtitle: item.ChannelName ?? undefined };
        case 'CollectionFolder':
        case 'UserView':
            return { title: name, subtitle: undefined };
        default:
            return { title: name, subtitle: getYears(item) };
    }
}

/** An episode's card within its own show's page, where the show's name goes without saying: "2. Name", length. */
export function getSeasonEpisodeText(item: BaseItemDto) {
    const name = item.Name ?? '';
    return {
        title: item.IndexNumber != null ? `${item.IndexNumber}. ${name}` : name,
        subtitle: item.RunTimeTicks ? getDisplayDuration(item.RunTimeTicks) : undefined
    };
}

/** Percent watched, for the progress bar, and whether the item has been played. */
export function getPlayState(item: BaseItemDto) {
    const userData = item.UserData;
    return {
        progress: userData?.PlayedPercentage ?? undefined,
        played: Boolean(userData?.Played) && !item.IsFolder
    };
}
