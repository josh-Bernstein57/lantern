import type { UiLayout } from 'components/ui';

/** What Now playing shows beside (or, on phones, instead of) the artwork; audio and subtitles for a video. */
export type NowPlayingPanel = 'queue' | 'lyrics' | 'tracks';

/** The panel to open with: lyrics when asked for (the mini-player's Lyrics button), else the queue, but none on phones. */
export function getInitialPanel(requested: string | null, layout: UiLayout): NowPlayingPanel | undefined {
    if (requested === 'lyrics') return 'lyrics';
    return layout === 'mobile' ? undefined : 'queue';
}

/**
 * The panel to show: lyrics only when the song has them, audio and subtitles only for a video, falling back to the
 * queue (the artwork on phones).
 */
export function getActivePanel(panel: NowPlayingPanel | undefined, isLyricsAvailable: boolean, layout: UiLayout, isVideo = false) {
    if ((panel === 'lyrics' && !isLyricsAvailable) || (panel === 'tracks' && !isVideo)) return layout === 'mobile' ? undefined : 'queue';
    return panel;
}
