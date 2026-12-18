import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { MediaType } from '@jellyfin/sdk/lib/generated-client/models/media-type';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import Events from 'utils/events';

import { continuesAfterStop, getNextRepeatMode, playerActions, shouldShowMiniPlayer, toSnapshot, usePlayerState } from './playerStore';

const pm = vi.hoisted(() => ({
    getCurrentPlayer: vi.fn(),
    getPlayerState: vi.fn(),
    getPlayerInfo: vi.fn(),
    currentTime: vi.fn(),
    duration: vi.fn(),
    isPlayingAudio: vi.fn(),
    getCurrentPlaylistIndex: vi.fn(),
    seekPercent: vi.fn(),
    previousTrack: vi.fn(),
    setRepeatMode: vi.fn()
}));

vi.mock('components/playback/playbackmanager', () => ({ playbackManager: pm }));

const song: BaseItemDto = { Id: 'song', Name: 'Song', MediaType: MediaType.Audio, RunTimeTicks: 2_000_000_000 };

describe('toSnapshot', () => {
    it('reads the item, play state and commands', () => {
        const snapshot = toSnapshot({
            NowPlayingItem: song,
            PlayState: { IsPaused: true, PositionTicks: 50, CanSeek: true, IsMuted: true, VolumeLevel: 40, RepeatMode: 'RepeatOne', ShuffleMode: 'Shuffle' }
        }, [ 'SetVolume' ], true, true);

        expect(snapshot).toMatchObject({
            item: song,
            isPaused: true,
            positionTicks: 50,
            runtimeTicks: 2_000_000_000,
            canSeek: true,
            isMuted: true,
            volume: 40,
            repeatMode: 'RepeatOne',
            isShuffled: true,
            commands: [ 'SetVolume' ]
        });
    });

    it('has no item when nothing is playing, and safe defaults', () => {
        const snapshot = toSnapshot({ NowPlayingItem: { RunTimeTicks: 10 }, PlayState: { RepeatMode: 'Bogus' } }, undefined, false, false);
        expect(snapshot.item).toBeUndefined();
        expect(snapshot.repeatMode).toBe('RepeatNone');
        expect(snapshot.volume).toBe(100);
        expect(snapshot.commands).toEqual([]);
        expect(snapshot.isMediaControlAllowed).toBe(false);
    });
});

describe('getNextRepeatMode', () => {
    it('steps all → one → none → all', () => {
        expect(getNextRepeatMode('RepeatNone')).toBe('RepeatAll');
        expect(getNextRepeatMode('RepeatAll')).toBe('RepeatOne');
        expect(getNextRepeatMode('RepeatOne')).toBe('RepeatNone');
    });
});

describe('continuesAfterStop', () => {
    it('keeps the controls for the next song on this device', () => {
        expect(continuesAfterStop(true, 'Audio')).toBe(true);
        expect(continuesAfterStop(true, 'Video')).toBe(false);
        expect(continuesAfterStop(true, undefined)).toBe(false);
    });

    it('keeps them for anything next on a remote player', () => {
        expect(continuesAfterStop(false, 'Video')).toBe(true);
        expect(continuesAfterStop(false, null)).toBe(false);
    });
});

describe('usePlayerState', () => {
    let player: Record<string, unknown>;

    beforeEach(() => {
        player = { isLocalPlayer: true };
        pm.getCurrentPlayer.mockReturnValue(player);
        pm.getPlayerInfo.mockReturnValue({ supportedCommands: [ 'SetRepeatMode' ] });
        pm.getPlayerState.mockReturnValue({ NowPlayingItem: song, PlayState: { IsPaused: false, RepeatMode: 'RepeatAll' } });
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    it('follows the player and stops listening when no one is', () => {
        const { result, unmount } = renderHook(() => usePlayerState());
        expect(result.current.item?.Id).toBe('song');
        expect(result.current.isPaused).toBe(false);

        pm.getPlayerState.mockReturnValue({ NowPlayingItem: song, PlayState: { IsPaused: true } });
        act(() => Events.trigger(player, 'pause'));
        expect(result.current.isPaused).toBe(true);

        unmount();
        pm.getPlayerState.mockClear();
        Events.trigger(player, 'pause');
        expect(pm.getPlayerState).not.toHaveBeenCalled();
    });

    it('hides the item on stop, unless another song follows', () => {
        const { result, unmount } = renderHook(() => usePlayerState());

        act(() => Events.trigger(player, 'playbackstop', [ { NextMediaType: 'Audio' } ]));
        expect(result.current.item?.Id).toBe('song');

        act(() => Events.trigger(player, 'playbackstop', [ {} ]));
        expect(result.current.item).toBeUndefined();
        unmount();
    });

    it('updates the position from time updates', () => {
        pm.currentTime.mockReturnValue(1500);
        pm.duration.mockReturnValue(3_000_000_000);
        const { result, unmount } = renderHook(() => usePlayerState());

        act(() => Events.trigger(player, 'timeupdate'));
        expect(result.current.positionTicks).toBe(15_000_000);
        expect(result.current.runtimeTicks).toBe(3_000_000_000);
        unmount();
    });

    it('follows pages that hide the media controls', () => {
        const { result, unmount } = renderHook(() => usePlayerState());

        act(() => {
            document.dispatchEvent(new CustomEvent('viewbeforeshow', { detail: { options: { enableMediaControl: false } } }));
        });
        expect(result.current.isMediaControlAllowed).toBe(false);

        act(() => {
            document.dispatchEvent(new CustomEvent('viewbeforeshow', { detail: { options: { enableMediaControl: true } } }));
        });
        expect(result.current.isMediaControlAllowed).toBe(true);
        unmount();
    });

    it('goes back to the start of a song that has been playing a while', () => {
        const { unmount } = renderHook(() => usePlayerState());
        pm.isPlayingAudio.mockReturnValue(true);
        pm.getCurrentPlaylistIndex.mockReturnValue(3);

        pm.currentTime.mockReturnValue(12_000);
        playerActions.previous();
        expect(pm.seekPercent).toHaveBeenCalledWith(0, player);
        expect(pm.previousTrack).not.toHaveBeenCalled();

        pm.currentTime.mockReturnValue(2000);
        playerActions.previous();
        expect(pm.previousTrack).toHaveBeenCalledWith(player);

        playerActions.cycleRepeat();
        expect(pm.setRepeatMode).toHaveBeenCalledWith('RepeatOne', player);
        unmount();
    });
});

describe('shouldShowMiniPlayer', () => {
    const playing = toSnapshot({ NowPlayingItem: song }, [], true, true);

    it('shows for music on desktop and phones, not on TV', () => {
        expect(shouldShowMiniPlayer(playing, 'desktop')).toBe(true);
        expect(shouldShowMiniPlayer(playing, 'mobile')).toBe(true);
        expect(shouldShowMiniPlayer(playing, 'tv')).toBe(false);
    });

    it('hides with nothing playing, on pages without media controls, and for video on this device', () => {
        expect(shouldShowMiniPlayer({ ...playing, item: undefined }, 'desktop')).toBe(false);
        expect(shouldShowMiniPlayer({ ...playing, isMediaControlAllowed: false }, 'desktop')).toBe(false);
        const video = { ...playing, item: { ...song, MediaType: MediaType.Video } };
        expect(shouldShowMiniPlayer(video, 'desktop')).toBe(false);
        expect(shouldShowMiniPlayer({ ...video, isLocalPlayer: false }, 'desktop')).toBe(true);
    });
});
