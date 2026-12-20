import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { useSyncExternalStore } from 'react';

import { playbackManager } from 'components/playback/playbackmanager';
import Events from 'utils/events';

/** A track in the play queue: the item plus its place in the queue (the same item can be queued twice). */
export type QueueItem = BaseItemDto & { PlaylistItemId?: string };

export interface QueueSnapshot {
    items: QueueItem[];
    /** The queue entry that's playing. */
    currentId?: string;
}

export const EMPTY_QUEUE: QueueSnapshot = { items: [] };

/** Where the playing track is in the queue; -1 when it isn't there. */
export function getCurrentIndex({ items, currentId }: QueueSnapshot) {
    return currentId ? items.findIndex(item => item.PlaylistItemId === currentId) : -1;
}

/** The new position for a move up or down, or undefined when it would leave the queue. */
export function getMoveTarget(index: number, direction: -1 | 1, length: number) {
    const target = index + direction;
    return target >= 0 && target < length ? target : undefined;
}

/** Queue entries that can be saved to a playlist: items from a server. */
export function getSaveableIds(items: QueueItem[]) {
    return items.filter(item => item.Id && item.ServerId).map(item => item.Id!);
}

/* eslint-disable @typescript-eslint/no-explicit-any -- playbackManager and its players are untyped JavaScript */

const listeners = new Set<() => void>();
let snapshot = EMPTY_QUEUE;
let currentPlayer: any;
// Answers can come back out of order (remote players ask their server): only the latest counts
let request = 0;

function emit(next: QueueSnapshot) {
    snapshot = next;
    listeners.forEach(listener => {
        listener();
    });
}

function load() {
    const player = currentPlayer;
    const thisRequest = ++request;
    if (!player) {
        emit(EMPTY_QUEUE);
        return;
    }
    (playbackManager.getPlaylist(player) as Promise<QueueItem[] | null | undefined>)
        .then(items => {
            if (thisRequest !== request) return;
            const currentId = (playbackManager.getCurrentPlaylistItemId(player) as string | null | undefined) ?? undefined;
            emit({ items: items ?? [], currentId });
        })
        .catch((err: unknown) => {
            console.warn('[Lantern player] could not read the queue', err);
        });
}

function onStop(_e: unknown, state?: { NextMediaType?: string | null }) {
    if (!state?.NextMediaType) emit(EMPTY_QUEUE);
}

const PLAYER_EVENTS: [string, (...args: any[]) => void][] = [
    [ 'playbackstart', load ],
    [ 'playlistitemadd', load ],
    [ 'playlistitemremove', load ],
    [ 'playlistitemmove', load ],
    [ 'shufflequeuemodechange', load ],
    [ 'playbackstop', onStop ]
];
/* eslint-enable @typescript-eslint/no-explicit-any */

function unbindPlayer() {
    if (!currentPlayer) return;
    for (const [ name, fn ] of PLAYER_EVENTS) Events.off(currentPlayer, name, fn);
}

function bindPlayer() {
    const player = playbackManager.getCurrentPlayer();
    if (player !== currentPlayer) {
        unbindPlayer();
        currentPlayer = player;
        if (currentPlayer) {
            for (const [ name, fn ] of PLAYER_EVENTS) Events.on(currentPlayer, name, fn);
        }
    }
    load();
}

function subscribe(listener: () => void) {
    if (!listeners.size) {
        Events.on(playbackManager, 'playerchange', bindPlayer);
        bindPlayer();
    }
    listeners.add(listener);

    return () => {
        listeners.delete(listener);
        if (!listeners.size) {
            Events.off(playbackManager, 'playerchange', bindPlayer);
            unbindPlayer();
            currentPlayer = undefined;
            request++;
            snapshot = EMPTY_QUEUE;
        }
    };
}

const getSnapshot = () => snapshot;

/** The current player's queue, kept up to date while shown. */
export function usePlayQueue() {
    return useSyncExternalStore(subscribe, getSnapshot);
}

/** Changes to the queue, applied to the current player. */
export const queueActions = {
    /** Jump to a queued track. */
    play: (playlistItemId: string) => playbackManager.setCurrentPlaylistItem(playlistItemId, currentPlayer),
    remove: (playlistItemId: string) => playbackManager.removeFromPlaylist([ playlistItemId ], currentPlayer),
    move: (playlistItemId: string, newIndex: number) => playbackManager.movePlaylistItem(playlistItemId, newIndex, currentPlayer),
    /** Everything but the playing track. */
    clear: () => playbackManager.clearQueue(false, currentPlayer),
    /** Opens the playlist picker with the whole queue, as the existing page does. */
    save: () => {
        const ids = getSaveableIds(snapshot.items);
        if (!ids.length) return;
        const serverId = snapshot.items.find(item => item.ServerId)?.ServerId ?? undefined;
        import('components/playlisteditor/playlisteditor')
            .then(({ default: PlaylistEditor }) => new PlaylistEditor().show({
                items: ids,
                serverId,
                enableAddToPlayQueue: false,
                defaultValue: 'new'
            }))
            // Rejects when the dialog is closed
            .catch(() => { /* no-op */ });
    }
};
