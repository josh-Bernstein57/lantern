import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';

import { getRewatchCount } from './preferences';

/** What My List holds: things to watch. Favourites (hearts) take everything else, and these too. */
export const WATCHLIST_KINDS: BaseItemKind[] = [ BaseItemKind.Movie, BaseItemKind.Series, BaseItemKind.Video, BaseItemKind.MusicVideo ];

export const canWatchlist = (item: BaseItemDto) => Boolean(item.Type && WATCHLIST_KINDS.includes(item.Type));

/**
 * Whether a title is on My List: the server's "like", which stock Jellyfin keeps for each person. Watching it takes
 * it off, unless it was added to see again (then the next time does). A show returns when new episodes arrive.
 */
export function isOnWatchlist(item: BaseItemDto) {
    const { Likes, Played, PlayCount } = item.UserData ?? {};
    if (!Likes) return false;
    if (!Played) return true;
    const countWhenAdded = getRewatchCount(item.Id);
    return countWhenAdded !== undefined && (PlayCount ?? 0) <= countWhenAdded;
}
