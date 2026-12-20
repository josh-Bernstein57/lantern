import { describe, expect, it } from 'vitest';

import { getActivePanel, getInitialPanel } from './panels';

describe('Now playing panels', () => {
    it('opens on the queue, on lyrics when asked, and on the artwork on phones', () => {
        expect(getInitialPanel(null, 'desktop')).toBe('queue');
        expect(getInitialPanel(null, 'tv')).toBe('queue');
        expect(getInitialPanel(null, 'mobile')).toBeUndefined();
        expect(getInitialPanel('lyrics', 'mobile')).toBe('lyrics');
    });

    it('falls back when the song has no lyrics', () => {
        expect(getActivePanel('lyrics', true, 'desktop')).toBe('lyrics');
        expect(getActivePanel('lyrics', false, 'desktop')).toBe('queue');
        expect(getActivePanel('lyrics', false, 'mobile')).toBeUndefined();
        expect(getActivePanel('queue', false, 'tv')).toBe('queue');
    });

    it('offers audio and subtitles only for a video', () => {
        expect(getActivePanel('tracks', false, 'desktop', true)).toBe('tracks');
        expect(getActivePanel('tracks', false, 'desktop')).toBe('queue');
        expect(getActivePanel('tracks', false, 'mobile')).toBeUndefined();
    });
});
