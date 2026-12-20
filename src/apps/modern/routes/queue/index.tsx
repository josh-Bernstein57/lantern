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
 * Now playing. With the Lantern interface on, Lantern's full-screen player; the existing page otherwise, and for a
 * video playing on another device, whose remote control (subtitles, audio tracks, navigation) only that page has.
 */
const Queue = () => {
    const mediaType = usePlayerSelector(state => state.item?.MediaType);
    if (!layoutManager.lantern || mediaType === 'Video') return <LegacyQueue />;
    return <NowPlayingPage />;
};

export default Queue;
