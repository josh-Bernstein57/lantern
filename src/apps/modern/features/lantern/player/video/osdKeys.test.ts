import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    playbackManager: {
        seekPercent: vi.fn(),
        volumeUp: vi.fn(),
        volumeDown: vi.fn(),
        toggleFullscreen: vi.fn(),
        toggleMute: vi.fn(),
        nextChapter: vi.fn(),
        previousChapter: vi.fn(),
        seekFrames: vi.fn(),
        previousTrack: vi.fn(),
        nextTrack: vi.fn(),
        decreasePlaybackRate: vi.fn(),
        increasePlaybackRate: vi.fn()
    },
    playPause: vi.fn()
}));

vi.mock('components/playback/playbackmanager', () => ({ playbackManager: mocks.playbackManager }));
vi.mock('../playerStore', () => ({ playerActions: { playPause: mocks.playPause } }));

import { type OsdKey, type OsdKeyContext, onOsdCommand, onOsdKey } from './osdKeys';

const PLAYER = { id: 'player' };

function makeContext(overrides: Partial<OsdKeyContext> = {}) {
    return {
        isTv: false,
        isVisible: true,
        isSheetOpen: false,
        isPreviewing: false,
        hasChapters: false,
        player: PLAYER,
        show: vi.fn(),
        hide: vi.fn(),
        closeSheet: vi.fn(),
        openSheet: vi.fn(),
        cancelSeek: vi.fn(),
        stepSeek: vi.fn(),
        toggleStats: vi.fn(),
        ...overrides
    };
}

const press = (key: string, extra: Partial<OsdKey> = {}): OsdKey => ({ key, isSpace: false, isShift: false, ...extra });

describe('onOsdKey', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('plays or pauses on Space, and brings the controls back on Play/Pause', () => {
        const ctx = makeContext();
        expect(onOsdKey(press(' ', { isSpace: true }), ctx)).toBe(true);
        expect(mocks.playPause).toHaveBeenCalledTimes(1);
        expect(ctx.show).toHaveBeenCalledWith('play');
    });

    it('leaves Space on a TV button to the button', () => {
        const ctx = makeContext({ isTv: true });
        expect(onOsdKey(press(' ', { isSpace: true, targetTag: 'BUTTON' }), ctx)).toBe(false);
        expect(mocks.playPause).not.toHaveBeenCalled();
    });

    describe('on TV with the controls hidden', () => {
        it('seeks with Left and Right, from the bar', () => {
            const ctx = makeContext({ isTv: true, isVisible: false });
            expect(onOsdKey(press('ArrowRight'), ctx)).toBe(true);
            expect(ctx.show).toHaveBeenCalledWith('scrubber');
            expect(ctx.stepSeek).toHaveBeenCalledWith(1);
            onOsdKey(press('ArrowLeft'), ctx);
            expect(ctx.stepSeek).toHaveBeenLastCalledWith(-1);
        });

        it('pauses on OK', () => {
            const ctx = makeContext({ isTv: true, isVisible: false });
            expect(onOsdKey(press('Enter'), ctx)).toBe(true);
            expect(mocks.playPause).toHaveBeenCalled();
            expect(ctx.show).toHaveBeenCalledWith('play');
        });

        it('leaves OK to Skip intro and the Up next card while they have focus', () => {
            const ctx = makeContext({ isTv: true, isVisible: false });
            expect(onOsdKey(press('Enter', { targetTag: 'BUTTON', isOnPrompt: true }), ctx)).toBe(false);
            expect(mocks.playPause).not.toHaveBeenCalled();
        });

        it('opens audio and subtitles on Up', () => {
            const ctx = makeContext({ isTv: true, isVisible: false });
            expect(onOsdKey(press('ArrowUp'), ctx)).toBe(true);
            expect(ctx.openSheet).toHaveBeenCalledWith('tracks');
            expect(mocks.playbackManager.volumeUp).not.toHaveBeenCalled();
        });

        it('opens the chapters on Down, or brings the controls back without any', () => {
            const ctx = makeContext({ isTv: true, isVisible: false, hasChapters: true });
            expect(onOsdKey(press('ArrowDown'), ctx)).toBe(true);
            expect(ctx.openSheet).toHaveBeenCalledWith('chapters');

            const none = makeContext({ isTv: true, isVisible: false });
            expect(onOsdKey(press('ArrowDown'), none)).toBe(true);
            expect(none.openSheet).not.toHaveBeenCalled();
            expect(none.show).toHaveBeenCalledWith('play');
            expect(mocks.playbackManager.volumeDown).not.toHaveBeenCalled();
        });
    });

    it('leaves the D-pad to focus on TV while the controls show', () => {
        const ctx = makeContext({ isTv: true });
        expect(onOsdKey(press('ArrowRight'), ctx)).toBe(false);
        expect(ctx.stepSeek).not.toHaveBeenCalled();
        expect(ctx.show).toHaveBeenCalledWith();
    });

    it('leaves Escape on TV to Back', () => {
        const ctx = makeContext({ isTv: true });
        expect(onOsdKey(press('Escape'), ctx)).toBe(false);
        expect(ctx.hide).not.toHaveBeenCalled();
    });

    it('hides the controls on Escape elsewhere, or drops a seek in progress first', () => {
        const ctx = makeContext({ isPreviewing: true });
        expect(onOsdKey(press('Escape'), ctx)).toBe(true);
        expect(ctx.cancelSeek).toHaveBeenCalled();
        expect(ctx.hide).not.toHaveBeenCalled();

        const shown = makeContext();
        expect(onOsdKey(press('Escape'), shown)).toBe(true);
        expect(shown.hide).toHaveBeenCalled();

        expect(onOsdKey(press('Escape'), makeContext({ isVisible: false }))).toBe(false);
    });

    it('has the existing shortcuts', () => {
        const ctx = makeContext();
        onOsdKey(press('KeyL'), ctx);
        expect(ctx.stepSeek).toHaveBeenLastCalledWith(1);
        onOsdKey(press('KeyJ'), ctx);
        expect(ctx.stepSeek).toHaveBeenLastCalledWith(-1);
        onOsdKey(press('ArrowUp'), ctx);
        expect(mocks.playbackManager.volumeUp).toHaveBeenCalledWith(PLAYER);
        onOsdKey(press('KeyF'), ctx);
        expect(mocks.playbackManager.toggleFullscreen).toHaveBeenCalledWith(PLAYER);
        onOsdKey(press('KeyM'), ctx);
        expect(mocks.playbackManager.toggleMute).toHaveBeenCalledWith(PLAYER);
        onOsdKey(press('PageUp'), ctx);
        expect(mocks.playbackManager.nextChapter).toHaveBeenCalledWith(PLAYER);
        onOsdKey(press('Digit3'), ctx);
        expect(mocks.playbackManager.seekPercent).toHaveBeenCalledWith(30, PLAYER);
        onOsdKey(press('KeyN', { isShift: true }), ctx);
        expect(mocks.playbackManager.nextTrack).toHaveBeenCalledWith(PLAYER);
        onOsdKey(press('Period', { isShift: true }), ctx);
        expect(mocks.playbackManager.increasePlaybackRate).toHaveBeenCalledWith(PLAYER);
        onOsdKey(press('Period'), ctx);
        expect(mocks.playbackManager.seekFrames).toHaveBeenCalledWith(1, PLAYER);
    });

    it('lets Enter press a focused button, and the volume slider keep its arrows', () => {
        const ctx = makeContext();
        expect(onOsdKey(press('Enter', { targetTag: 'BUTTON' }), ctx)).toBe(false);
        expect(onOsdKey(press('ArrowUp', { targetTag: 'INPUT' }), ctx)).toBe(false);
        expect(mocks.playbackManager.volumeUp).not.toHaveBeenCalled();
    });

    it('leaves keys to the audio and subtitles panel while it is open, closing it on Escape', () => {
        const ctx = makeContext({ isSheetOpen: true });
        expect(onOsdKey(press('ArrowLeft'), ctx)).toBe(false);
        expect(ctx.stepSeek).not.toHaveBeenCalled();
        expect(onOsdKey(press('Escape'), ctx)).toBe(true);
        expect(ctx.closeSheet).toHaveBeenCalled();
    });
});

describe('onOsdCommand', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('uses Back to close the panel, drop a seek, then hide the controls, before leaving', () => {
        const sheet = makeContext({ isSheetOpen: true });
        expect(onOsdCommand('back', sheet, false)).toBe(true);
        expect(sheet.closeSheet).toHaveBeenCalled();

        const seeking = makeContext({ isPreviewing: true });
        expect(onOsdCommand('back', seeking, false)).toBe(true);
        expect(seeking.cancelSeek).toHaveBeenCalled();

        const shown = makeContext();
        expect(onOsdCommand('back', shown, false)).toBe(true);
        expect(shown.hide).toHaveBeenCalled();

        expect(onOsdCommand('back', makeContext({ isVisible: false }), false)).toBe(false);
    });

    it('leaves Back to an open dialog', () => {
        const ctx = makeContext();
        expect(onOsdCommand('back', ctx, true)).toBe(false);
        expect(ctx.hide).not.toHaveBeenCalled();
    });

    it('shows the controls for media keys and toggles the stats', () => {
        const ctx = makeContext({ isVisible: false });
        expect(onOsdCommand('playpause', ctx, false)).toBe(false);
        expect(ctx.show).toHaveBeenCalled();
        onOsdCommand('togglestats', ctx, false);
        expect(ctx.toggleStats).toHaveBeenCalled();
    });
});
