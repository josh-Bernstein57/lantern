import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import Events from 'utils/events';

import { getCurrentIndex, getMoveTarget, getSaveableIds, queueActions, usePlayQueue } from './playQueue';

const pm = vi.hoisted(() => ({
    getCurrentPlayer: vi.fn(),
    getPlaylist: vi.fn(),
    getCurrentPlaylistItemId: vi.fn(),
    setCurrentPlaylistItem: vi.fn(),
    removeFromPlaylist: vi.fn(),
    movePlaylistItem: vi.fn(),
    clearQueue: vi.fn()
}));

vi.mock('components/playback/playbackmanager', () => ({ playbackManager: pm }));

const a = { Id: 'a', ServerId: 's', PlaylistItemId: 'p1' };
const b = { Id: 'b', ServerId: 's', PlaylistItemId: 'p2' };
const c = { Id: 'c', ServerId: 's', PlaylistItemId: 'p3' };

describe('queue helpers', () => {
    it('finds the playing entry', () => {
        expect(getCurrentIndex({ items: [ a, b, c ], currentId: 'p2' })).toBe(1);
        expect(getCurrentIndex({ items: [ a, b ], currentId: 'gone' })).toBe(-1);
        expect(getCurrentIndex({ items: [ a, b ] })).toBe(-1);
    });

    it('moves within the queue only', () => {
        expect(getMoveTarget(0, -1, 3)).toBeUndefined();
        expect(getMoveTarget(0, 1, 3)).toBe(1);
        expect(getMoveTarget(2, 1, 3)).toBeUndefined();
        expect(getMoveTarget(2, -1, 3)).toBe(1);
    });

    it('saves only items from a server', () => {
        expect(getSaveableIds([ a, { Name: 'local file', PlaylistItemId: 'x' }, b ])).toEqual([ 'a', 'b' ]);
    });
});

describe('usePlayQueue', () => {
    const player = { isLocalPlayer: true };

    beforeEach(() => {
        pm.getCurrentPlayer.mockReturnValue(player);
        pm.getPlaylist.mockResolvedValue([ a, b, c ]);
        pm.getCurrentPlaylistItemId.mockReturnValue('p1');
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    it('reads the queue and the playing entry', async () => {
        const { result, unmount } = renderHook(() => usePlayQueue());
        await waitFor(() => expect(result.current.items).toHaveLength(3));
        expect(result.current.currentId).toBe('p1');
        unmount();
    });

    it('reloads when the queue changes', async () => {
        const { result, unmount } = renderHook(() => usePlayQueue());
        await waitFor(() => expect(result.current.items).toHaveLength(3));

        pm.getPlaylist.mockResolvedValue([ a, c ]);
        pm.getCurrentPlaylistItemId.mockReturnValue('p3');
        act(() => {
            Events.trigger(player, 'playlistitemremove', [ { playlistItemIds: [ 'p2' ] } ]);
        });
        await waitFor(() => expect(result.current.items).toEqual([ a, c ]));
        expect(result.current.currentId).toBe('p3');
        unmount();
    });

    it('ignores an answer overtaken by a newer one', async () => {
        const first: { resolve?: (items: unknown[]) => void } = {};
        pm.getPlaylist.mockReturnValueOnce(new Promise(resolve => {
            first.resolve = resolve;
        }));
        const { result, unmount } = renderHook(() => usePlayQueue());

        pm.getPlaylist.mockResolvedValue([ c ]);
        act(() => {
            Events.trigger(player, 'playlistitemadd');
        });
        await waitFor(() => expect(result.current.items).toEqual([ c ]));
        await act(async () => {
            first.resolve?.([ a, b ]);
            await Promise.resolve();
        });
        expect(result.current.items).toEqual([ c ]);
        unmount();
    });

    it('empties when playback ends', async () => {
        const { result, unmount } = renderHook(() => usePlayQueue());
        await waitFor(() => expect(result.current.items).toHaveLength(3));
        act(() => {
            Events.trigger(player, 'playbackstop', [ { NextMediaType: null } ]);
        });
        expect(result.current.items).toEqual([]);
        unmount();
    });

    it('applies changes to the current player', async () => {
        const { result, unmount } = renderHook(() => usePlayQueue());
        await waitFor(() => expect(result.current.items).toHaveLength(3));

        queueActions.play('p2');
        queueActions.move('p3', 0);
        queueActions.remove('p1');
        queueActions.clear();
        expect(pm.setCurrentPlaylistItem).toHaveBeenCalledWith('p2', player);
        expect(pm.movePlaylistItem).toHaveBeenCalledWith('p3', 0, player);
        expect(pm.removeFromPlaylist).toHaveBeenCalledWith([ 'p1' ], player);
        // Keeps the playing track
        expect(pm.clearQueue).toHaveBeenCalledWith(false, player);
        unmount();
    });
});
