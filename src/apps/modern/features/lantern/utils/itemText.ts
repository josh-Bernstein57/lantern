import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';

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

/**
 * The two lines under a card. Episodes lead with the show, the way people look for them, and put the episode
 * number and name second; music leads with the album or track and puts the artist second.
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
        case 'CollectionFolder':
        case 'UserView':
            return { title: name, subtitle: undefined };
        default:
            return { title: name, subtitle: getYears(item) };
    }
}

/** Percent watched, for the progress bar, and whether the item has been played. */
export function getPlayState(item: BaseItemDto) {
    const userData = item.UserData;
    return {
        progress: userData?.PlayedPercentage ?? undefined,
        played: Boolean(userData?.Played) && !item.IsFolder
    };
}
