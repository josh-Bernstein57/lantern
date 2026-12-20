import { useEffect, useRef } from 'react';

import { appRouter } from 'components/router/appRouter';

import { type PlayerSnapshot, usePlayerSelector } from './playerStore';

/** Music the user started (not a page's theme song, which plays with `fullscreen: false`). */
export function isMusicPlaying(state: PlayerSnapshot) {
    return state.item?.MediaType === 'Audio' && state.isFullscreen !== false;
}

/**
 * On TV, which has no mini-player, Now playing is the music's screen: it opens when music starts, and the rail
 * offers it while music plays. Returns whether music is playing, for the rail.
 */
export function useTvNowPlaying(isTv: boolean, pathname: string) {
    const isPlaying = usePlayerSelector(isMusicPlaying);
    // Music already playing when the shell appears (after signing in, say) doesn't open it
    const wasPlaying = useRef(isPlaying);

    useEffect(() => {
        const started = isPlaying && !wasPlaying.current;
        wasPlaying.current = isPlaying;
        if (isTv && started && pathname !== '/queue') void appRouter.showNowPlaying();
    }, [ isPlaying, isTv, pathname ]);

    return isPlaying;
}
