import React from 'react';

import layoutManager from 'components/layoutManager';
import ViewManagerPage from 'components/viewManager/ViewManagerPage';

import NowPlayingPage from '../../features/lantern/player/NowPlayingPage';
import { usePlayerSelector } from '../../features/lantern/player/playerStore';

const LegacyQueue = () => (
    <ViewManagerPage
        controller='playback/queue/index'
        view='playback/queue/index.html'
        isFullscreen
        isNowPlayingBarEnabled={false}
        isThemeMediaSupported
    />
);

/**
 * Now playing, and the remote control of a video playing on another device. With the Lantern interface on, Lantern's
 * full-screen player; the existing page otherwise, and for live TV on another device (its channel controls are there).
 */
const Queue = () => {
    const isLiveTv = usePlayerSelector(state => state.item?.Type === 'TvChannel' || state.item?.Type === 'Program');
    if (!layoutManager.lantern || isLiveTv) return <LegacyQueue />;
    return <NowPlayingPage />;
};

export default Queue;
