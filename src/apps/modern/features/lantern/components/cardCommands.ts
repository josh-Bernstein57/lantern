import type { Api } from '@jellyfin/sdk';
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { getUserDataApi } from '@jellyfin/sdk/lib/utils/api/user-data-api';

import itemHelper from 'components/itemHelper';
import globalize from 'lib/globalize';

import { getCardText } from '../utils/itemText';
import { isResumable } from '../utils/playItem';
import { hideFromNextUp } from '../utils/preferences';
import { canWatchlist, isOnWatchlist } from '../utils/watchlist';
import { showUndo } from './undoStore';

/** Lists a title can be taken out of from its menu: what to watch next (Continue watching, Next up). */
export type CardList = 'watch';

export interface CardCommand {
    id: string;
    name: string;
    /** A Material Icons name, for the existing menu. */
    icon: string;
    run: () => Promise<unknown> | void;
}

interface CardCommandOptions {
    item: BaseItemDto;
    api: Api;
    userId: string;
    row?: CardList;
    toggleWatchlist: (item: BaseItemDto) => Promise<unknown>;
    togglePlayed: (params: { itemId: string; isPlayed: boolean }) => Promise<unknown>;
    onChanged?: () => void;
}

/** Forgets where a title was stopped, and leaves its show out of Next up. Undo puts both back. */
async function removeFromWatchRow({ item, api, userId, onChanged }: CardCommandOptions) {
    const { PlaybackPositionTicks, PlayedPercentage, LastPlayedDate, Played } = item.UserData ?? {};
    const save = (position: number, percentage: number) => getUserDataApi(api).updateItemUserData({
        itemId: item.Id!,
        userId,
        updateUserItemDataDto: { PlaybackPositionTicks: position, PlayedPercentage: percentage, LastPlayedDate, Played }
    });
    const wasStarted = isResumable(item);

    if (wasStarted) await save(0, 0);
    if (item.SeriesId) hideFromNextUp(item.SeriesId, item.Id);

    showUndo(globalize.translate('LanternRemovedFromRow', getCardText(item).title), () => {
        if (item.SeriesId) hideFromNextUp(item.SeriesId);
        Promise.resolve(wasStarted ? save(PlaybackPositionTicks ?? 0, PlayedPercentage ?? 0) : undefined)
            .then(() => onChanged?.())
            .catch((err: unknown) => {
                console.error('[Lantern] failed to undo', err);
            });
    });
}

/** Lantern's own entries in a card's menu, above the existing ones. */
export function getCardCommands(options: CardCommandOptions) {
    const { item, row, toggleWatchlist, togglePlayed } = options;
    const commands: CardCommand[] = [];

    if (row === 'watch') {
        commands.push({
            id: 'lantern-remove',
            name: globalize.translate(isResumable(item) ? 'LanternRemoveFromContinueWatching' : 'LanternRemoveFromNextUp'),
            icon: 'visibility_off',
            run: () => removeFromWatchRow(options)
        });
    }
    if (canWatchlist(item)) {
        const isListed = isOnWatchlist(item);
        commands.push({
            id: 'lantern-mylist',
            name: globalize.translate(isListed ? 'LanternRemoveFromMyList' : 'LanternAddToMyList'),
            icon: isListed ? 'bookmark' : 'bookmark_border',
            run: () => toggleWatchlist(item)
        });
    }
    if (item.UserData && itemHelper.canMarkPlayed(item)) {
        const isPlayed = Boolean(item.UserData.Played);
        commands.push({
            id: 'lantern-played',
            name: globalize.translate(isPlayed ? 'MarkUnplayed' : 'MarkPlayed'),
            icon: 'check',
            run: () => togglePlayed({ itemId: item.Id!, isPlayed })
        });
    }
    return commands;
}
