import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';

import globalize from 'lib/globalize';

import { isSpoilerGuardOn } from './preferences';

/** An episode the user hasn't started, with the spoiler guard on. */
export function isSpoiler(item: BaseItemDto) {
    return item.Type === 'Episode'
        && !item.UserData?.Played
        && !item.UserData?.PlaybackPositionTicks
        && isSpoilerGuardOn();
}

/** The episode as it's safe to show: "Episode 3" for its name, and no synopsis or guest stars. Everything else as it is. */
export function guardSpoilers<T extends BaseItemDto>(item: T): T {
    if (!isSpoiler(item)) return item;
    return {
        ...item,
        Name: item.IndexNumber == null ? globalize.translate('Episode') : globalize.translate('LanternEpisodeNumber', item.IndexNumber),
        Overview: item.Overview ? globalize.translate('LanternSpoilerHidden') : item.Overview,
        Taglines: [],
        People: item.People?.filter(person => person.Type !== 'GuestStar')
    };
}

/** For an episode's own still: blurred past recognition. Scaled up so the soft edges fall outside the frame. */
export const SPOILER_IMAGE_SX = { filter: 'blur(20px)', transform: 'scale(1.2)' } as const;
