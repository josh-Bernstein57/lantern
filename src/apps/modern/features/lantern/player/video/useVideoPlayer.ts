import type { MediaStream } from '@jellyfin/sdk/lib/generated-client/models/media-stream';
import { useEffect, useState } from 'react';

import loading from 'components/loading/loading';
import { playbackManager } from 'components/playback/playbackmanager';
import Events from 'utils/events';

/* eslint-disable @typescript-eslint/no-explicit-any -- playbackManager and its players are untyped JavaScript */

/** What the video controls need beyond the shared player state: tracks, the media source and the player's abilities. */
export interface VideoPlayerInfo {
    player?: any;
    mediaSourceId?: string;
    audioTracks: MediaStream[];
    audioIndex?: number;
    subtitleTracks: MediaStream[];
    /** -1 when off. */
    subtitleIndex: number;
    canUseSecondarySubtitles: boolean;
    secondarySubtitleTracks: MediaStream[];
    secondarySubtitleIndex: number;
    canTranscode: boolean;
    isFullscreen: boolean;
    isFetching: boolean;
    /** More than one item in the queue, so previous and next mean something. */
    hasPlaylist: boolean;
}

const EMPTY_INFO: VideoPlayerInfo = {
    audioTracks: [],
    subtitleTracks: [],
    subtitleIndex: -1,
    canUseSecondarySubtitles: false,
    secondarySubtitleTracks: [],
    secondarySubtitleIndex: -1,
    canTranscode: false,
    isFullscreen: false,
    isFetching: false,
    hasPlaylist: false
};

function readInfo(player: any, isFetching: boolean, hasPlaylist: boolean): VideoPlayerInfo {
    if (!player) return EMPTY_INFO;
    try {
        const state = playbackManager.getPlayerState(player) as { MediaSource?: { Id?: string; SupportsTranscoding?: boolean } };
        const subtitleIndex = playbackManager.getSubtitleStreamIndex(player) as number | null;
        const subtitleTracks = playbackManager.subtitleTracks(player) as MediaStream[];
        const currentSubtitle = subtitleIndex != null && subtitleIndex !== -1 ?
            playbackManager.getSubtitleStream(player, subtitleIndex) : undefined;
        const secondaryTracks = playbackManager.secondarySubtitleTracks(player) as MediaStream[];

        return {
            player,
            mediaSourceId: player.streamInfo?.mediaSource?.Id ?? state.MediaSource?.Id,
            audioTracks: playbackManager.audioTracks(player) as MediaStream[],
            audioIndex: playbackManager.getAudioStreamIndex(player) as number | undefined,
            subtitleTracks,
            subtitleIndex: subtitleIndex ?? -1,
            canUseSecondarySubtitles: Boolean(
                playbackManager.playerHasSecondarySubtitleSupport(player)
                && subtitleTracks.length > 1
                && secondaryTracks.length > 0
                && currentSubtitle
                && playbackManager.trackHasSecondarySubtitleSupport(currentSubtitle, player)
            ),
            secondarySubtitleTracks: secondaryTracks,
            secondarySubtitleIndex: playbackManager.getSecondarySubtitleStreamIndex(player) ?? -1,
            canTranscode: Boolean(state.MediaSource?.SupportsTranscoding),
            isFullscreen: Boolean(playbackManager.isFullscreen(player)),
            isFetching,
            hasPlaylist
        };
    } catch (err) {
        console.warn('[Lantern video] could not read the player', err);
        return { ...EMPTY_INFO, player };
    }
}

const PLAYER_EVENTS = [ 'playbackstart', 'statechange', 'mediastreamschange', 'fullscreenchange', 'playbackstop' ];

/**
 * The current video player's tracks and abilities, kept up to date; also shows the loading spinner while the video
 * waits for data, as the existing player does.
 */
export function useVideoPlayer() {
    const [ info, setInfo ] = useState<VideoPlayerInfo>(() => readInfo(playbackManager.getCurrentPlayer(), false, false));

    useEffect(() => {
        let player: any;
        let isFetching = false;
        let hasPlaylist = false;
        let loadingTimeout: ReturnType<typeof setTimeout> | undefined;
        let isActive = true;

        const update = () => {
            if (isActive) setInfo(readInfo(player, isFetching, hasPlaylist));
        };
        const updatePlaylist = () => {
            playbackManager.getPlaylist(player).then((items: unknown[]) => {
                hasPlaylist = items?.length > 1;
                update();
            }).catch((err: unknown) => {
                console.warn('[Lantern video] could not read the queue', err);
            });
        };
        const onChange = () => {
            update();
            updatePlaylist();
        };
        const onBeginFetch = () => {
            isFetching = true;
            update();
        };
        const onEndFetch = () => {
            isFetching = false;
            update();
        };
        const onWaiting = () => {
            clearTimeout(loadingTimeout);
            loadingTimeout = setTimeout(() => loading.show(), 500);
        };
        const onCanPlay = () => {
            clearTimeout(loadingTimeout);
            loadingTimeout = undefined;
            loading.hide();
        };
        const listeners: [string, () => void][] = [
            ...PLAYER_EVENTS.map(name => [ name, onChange ] as [string, () => void]),
            [ 'beginFetch', onBeginFetch ],
            [ 'endFetch', onEndFetch ],
            [ 'waiting', onWaiting ],
            [ 'canplay', onCanPlay ]
        ];

        const unbind = () => {
            if (!player) return;
            listeners.forEach(([ name, fn ]) => {
                Events.off(player, name, fn);
            });
        };
        const bind = () => {
            unbind();
            player = playbackManager.getCurrentPlayer();
            isFetching = Boolean(player?.isFetching);
            if (player) {
                listeners.forEach(([ name, fn ]) => {
                    Events.on(player, name, fn);
                });
            }
            onChange();
        };

        bind();
        Events.on(playbackManager, 'playerchange', bind);
        return () => {
            isActive = false;
            Events.off(playbackManager, 'playerchange', bind);
            unbind();
            clearTimeout(loadingTimeout);
            loading.hide();
        };
    }, []);

    return info;
}
/* eslint-enable @typescript-eslint/no-explicit-any */
