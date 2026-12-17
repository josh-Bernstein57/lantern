import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';

import { playbackManager } from 'components/playback/playbackmanager';

/** Part-watched, so Play picks up where the user left off. Folders (a series, a collection) choose for themselves. */
export function isResumable(item: BaseItemDto) {
    return !item.IsFolder && Boolean(item.UserData?.PlaybackPositionTicks);
}

/** Plays an item: from where the user left off, the next episode of a series, or the channel a programme is on. */
export function playItem(item: BaseItemDto) {
    playbackManager.play({
        items: [ item ],
        startPositionTicks: isResumable(item) ? item.UserData?.PlaybackPositionTicks : undefined
    }).catch((err: unknown) => {
        console.error('[playItem] failed to play', err);
    });
}
