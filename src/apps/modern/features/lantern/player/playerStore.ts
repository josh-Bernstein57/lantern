import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { useSyncExternalStore } from 'react';

import { playbackManager } from 'components/playback/playbackmanager';
import Events from 'utils/events';

export type RepeatMode = 'RepeatNone' | 'RepeatAll' | 'RepeatOne';

/** What the current player is doing, as the Lantern player controls need it. */
export interface PlayerSnapshot {
    item?: BaseItemDto;
    isLocalPlayer: boolean;
    isPaused: boolean;
    positionTicks: number;
    runtimeTicks: number;
    canSeek: boolean;
    isMuted: boolean;
    /** 0–100 */
    volume: number;
    repeatMode: RepeatMode;
    isShuffled: boolean;
    /** Commands the player accepts, such as SetRepeatMode, ToggleMute, SetVolume. */
    commands: string[];
    /** A remote player that isn't showing its player full screen (legacy behaviour: no bar then). */
    isFullscreen?: boolean;
    /** False on pages that hide the media controls (the queue, the video player). */
    isMediaControlAllowed: boolean;
}

export const EMPTY_SNAPSHOT: PlayerSnapshot = {
    isLocalPlayer: true,
    isPaused: true,
    positionTicks: 0,
    runtimeTicks: 0,
    canSeek: false,
    isMuted: false,
    volume: 100,
    repeatMode: 'RepeatNone',
    isShuffled: false,
    commands: [],
    isMediaControlAllowed: true
};

/** The parts of playbackManager's player state that the snapshot reads. */
export interface PlayerStateLike {
    NowPlayingItem?: BaseItemDto | null;
    IsFullscreen?: boolean;
    PlayState?: {
        IsPaused?: boolean;
        PositionTicks?: number | null;
        CanSeek?: boolean;
        IsMuted?: boolean;
        VolumeLevel?: number | null;
        RepeatMode?: string | null;
        ShuffleMode?: string | null;
    };
}

const REPEAT_MODES: RepeatMode[] = [ 'RepeatNone', 'RepeatAll', 'RepeatOne' ];

/** Turns playbackManager's player state into a snapshot. */
export function toSnapshot(
    state: PlayerStateLike | undefined,
    commands: string[] | undefined,
    isLocalPlayer: boolean,
    isMediaControlAllowed: boolean
): PlayerSnapshot {
    const playState = state?.PlayState ?? {};
    const item = state?.NowPlayingItem ?? undefined;
    const repeatMode = REPEAT_MODES.find(mode => mode === playState.RepeatMode) ?? 'RepeatNone';

    return {
        item: item?.Id ? item : undefined,
        isLocalPlayer,
        isPaused: Boolean(playState.IsPaused),
        positionTicks: playState.PositionTicks ?? 0,
        runtimeTicks: item?.RunTimeTicks ?? 0,
        canSeek: Boolean(playState.CanSeek),
        isMuted: Boolean(playState.IsMuted),
        volume: playState.VolumeLevel ?? 100,
        repeatMode,
        isShuffled: playState.ShuffleMode === 'Shuffle',
        commands: commands ?? [],
        isFullscreen: state?.IsFullscreen,
        isMediaControlAllowed
    };
}

/** The order the repeat button steps through, as in the existing bar. */
export function getNextRepeatMode(mode: RepeatMode): RepeatMode {
    switch (mode) {
        case 'RepeatAll':
            return 'RepeatOne';
        case 'RepeatOne':
            return 'RepeatNone';
        default:
            return 'RepeatAll';
    }
}

/**
 * Whether playback should carry on showing the controls after a stop: when another item of the same kind follows
 * (the next track of an album), so they don't slide away and back between tracks.
 */
export function continuesAfterStop(isLocalPlayer: boolean, nextMediaType: string | null | undefined) {
    return isLocalPlayer ? nextMediaType === 'Audio' : Boolean(nextMediaType);
}

/* eslint-disable @typescript-eslint/no-explicit-any -- playbackManager and its players are untyped JavaScript */

/** How often the position may update, in ms: twice a second is smooth enough for a progress bar. */
const TIME_UPDATE_INTERVAL = 500;

const listeners = new Set<() => void>();
let snapshot = EMPTY_SNAPSHOT;
let currentPlayer: any;
let lastTimeUpdate = 0;
// Pages announce whether they allow the media controls before the shell's effects run, so listen from the start
let isMediaControlAllowed = true;

function emit(next: PlayerSnapshot) {
    snapshot = next;
    listeners.forEach(listener => {
        listener();
    });
}

function readPlayer(player: any) {
    try {
        const state = playbackManager.getPlayerState(player) as PlayerStateLike;
        const info = playbackManager.getPlayerInfo() as { supportedCommands?: string[] } | null;
        return toSnapshot(state, info?.supportedCommands, Boolean(player.isLocalPlayer), isMediaControlAllowed);
    } catch (err) {
        console.warn('[Lantern player] could not read the player state', err);
        return { ...EMPTY_SNAPSHOT, isMediaControlAllowed };
    }
}

function refresh() {
    emit(currentPlayer ? readPlayer(currentPlayer) : { ...EMPTY_SNAPSHOT, isMediaControlAllowed });
}

function onTimeUpdate() {
    const now = Date.now();
    if (!currentPlayer || !snapshot.item || now - lastTimeUpdate < TIME_UPDATE_INTERVAL) return;
    lastTimeUpdate = now;

    const positionTicks = Math.round((playbackManager.currentTime(currentPlayer) as number || 0) * 10000);
    const runtimeTicks = (playbackManager.duration(currentPlayer) as number | null) || snapshot.runtimeTicks;
    if (positionTicks !== snapshot.positionTicks || runtimeTicks !== snapshot.runtimeTicks) {
        emit({ ...snapshot, positionTicks, runtimeTicks });
    }
}

function onPlaybackStop(_e: unknown, state?: { NextMediaType?: string | null }) {
    if (continuesAfterStop(snapshot.isLocalPlayer, state?.NextMediaType)) return;
    emit({ ...snapshot, item: undefined, isPaused: true, positionTicks: 0 });
}

const PLAYER_EVENTS: [string, (...args: any[]) => void][] = [
    [ 'playbackstart', refresh ],
    [ 'statechange', refresh ],
    [ 'pause', refresh ],
    [ 'unpause', refresh ],
    [ 'volumechange', refresh ],
    [ 'repeatmodechange', refresh ],
    [ 'shufflequeuemodechange', refresh ],
    [ 'timeupdate', onTimeUpdate ],
    [ 'playbackstop', onPlaybackStop ]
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
    refresh();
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
        }
    };
}

const getSnapshot = () => snapshot;

if (typeof document !== 'undefined') {
    document.addEventListener('viewbeforeshow', event => {
        const options = (event as CustomEvent<{ options?: { enableMediaControl?: boolean } }>).detail?.options;
        const isAllowed = Boolean(options?.enableMediaControl);
        if (isAllowed === isMediaControlAllowed) return;
        isMediaControlAllowed = isAllowed;
        if (listeners.size) emit({ ...snapshot, isMediaControlAllowed });
    });
}

/** The current player's state, shared by every component that shows it; the player is watched while any is shown. */
export function usePlayerState() {
    return useSyncExternalStore(subscribe, getSnapshot);
}

/**
 * One value from the player's state, for components that would otherwise redraw on every position update. The
 * selector must return a plain value (or the same object) for unchanged state.
 */
export function usePlayerSelector<T>(selector: (state: PlayerSnapshot) => T) {
    return useSyncExternalStore(subscribe, () => selector(getSnapshot()));
}

/** The controls, applied to the current player. */
export const playerActions = {
    playPause: () => playbackManager.playPause(currentPlayer),
    next: () => playbackManager.nextTrack(currentPlayer),
    /** Back to the start of a song, unless it has only just started (or is the first): then the previous one. */
    previous: () => {
        const player = currentPlayer;
        if (!player) return;
        if (
            playbackManager.isPlayingAudio(player)
            && (playbackManager.currentTime(player) >= 5000 || playbackManager.getCurrentPlaylistIndex(player) <= 0)
        ) {
            playbackManager.seekPercent(0, player);
            return;
        }
        playbackManager.previousTrack(player);
    },
    seekPercent: (percent: number) => playbackManager.seekPercent(percent, currentPlayer),
    /** To a position, in ticks (a lyric line); playing again if paused. */
    seekTo: (ticks: number) => {
        playbackManager.seek(ticks, currentPlayer);
        if (snapshot.isPaused) playbackManager.playPause(currentPlayer);
    },
    /** To a position, in ticks, leaving it paused or playing (the video scrubber). */
    seek: (ticks: number) => {
        playbackManager.seek(ticks, currentPlayer);
        emit({ ...snapshot, positionTicks: ticks });
    },
    /** Forward or back by some seconds, within the track (the TV seek bar). */
    seekBy: (seconds: number) => {
        const { positionTicks, runtimeTicks } = snapshot;
        if (!runtimeTicks) return;
        const target = Math.max(0, Math.min(runtimeTicks - 10_000_000, positionTicks + seconds * 10_000_000));
        playbackManager.seek(target, currentPlayer);
        emit({ ...snapshot, positionTicks: target });
    },
    toggleMute: () => playbackManager.toggleMute(undefined, currentPlayer),
    setVolume: (volume: number) => playbackManager.setVolume(volume, currentPlayer),
    cycleRepeat: () => playbackManager.setRepeatMode(getNextRepeatMode(snapshot.repeatMode), currentPlayer),
    toggleShuffle: () => playbackManager.toggleQueueShuffleMode(currentPlayer),
    stop: () => playbackManager.stop(currentPlayer)
};

/**
 * Whether the mini-player shows: something is playing, the page allows it, and it isn't a video on this device
 * (the video has its own controls). Not on TV, which gets the full-screen player instead.
 */
export function shouldShowMiniPlayer(state: PlayerSnapshot, layout: string) {
    if (!state.item || layout === 'tv' || !state.isMediaControlAllowed || state.isFullscreen === false) return false;
    return !(state.isLocalPlayer && state.item.MediaType === 'Video');
}
