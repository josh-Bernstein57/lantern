import type { UiLayout } from 'components/ui';

/** What Now playing shows beside (or, on phones, instead of) the artwork. */
export type NowPlayingPanel = 'queue' | 'lyrics';

/** The panel to open with: lyrics when asked for (the mini-player's Lyrics button), else the queue, but none on phones. */
export function getInitialPanel(requested: string | null, layout: UiLayout): NowPlayingPanel | undefined {
    if (requested === 'lyrics') return 'lyrics';
    return layout === 'mobile' ? undefined : 'queue';
}

/** The panel to show: lyrics only when the song has them, falling back to the queue (the artwork on phones). */
export function getActivePanel(panel: NowPlayingPanel | undefined, isLyricsAvailable: boolean, layout: UiLayout) {
    if (panel === 'lyrics' && !isLyricsAvailable) return layout === 'mobile' ? undefined : 'queue';
    return panel;
}
