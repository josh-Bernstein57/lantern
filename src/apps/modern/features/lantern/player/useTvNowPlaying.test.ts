import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { EMPTY_SNAPSHOT, type PlayerSnapshot } from './playerStore';

const mocks = vi.hoisted(() => ({
    state: undefined as unknown as PlayerSnapshot,
    listeners: new Set<() => void>(),
    showNowPlaying: vi.fn()
}));

vi.mock('components/playback/playbackmanager', () => ({ playbackManager: {} }));
vi.mock('components/router/appRouter', () => ({ appRouter: { showNowPlaying: mocks.showNowPlaying } }));
vi.mock('./playerStore', async importOriginal => ({
    ...await importOriginal<typeof import('./playerStore')>(),
    usePlayerSelector: <T>(selector: (state: PlayerSnapshot) => T) => selector(mocks.state)
}));

import { isMusicPlaying, useTvNowPlaying } from './useTvNowPlaying';

const song: BaseItemDto = { Id: 'song', MediaType: 'Audio' };
const playing = (extra: Partial<PlayerSnapshot> = {}) => ({ ...EMPTY_SNAPSHOT, item: song, ...extra });

describe('isMusicPlaying', () => {
    it('is music the user started, not theme songs or videos', () => {
        expect(isMusicPlaying(playing())).toBe(true);
        expect(isMusicPlaying(playing({ isFullscreen: false }))).toBe(false);
        expect(isMusicPlaying(playing({ item: { Id: 'film', MediaType: 'Video' } }))).toBe(false);
        expect(isMusicPlaying(EMPTY_SNAPSHOT)).toBe(false);
    });
});

describe('useTvNowPlaying', () => {
    beforeEach(() => {
        mocks.showNowPlaying.mockClear();
        mocks.state = EMPTY_SNAPSHOT;
    });

    it('opens Now playing on TV when music starts', () => {
        const { rerender, result } = renderHook(({ path }) => useTvNowPlaying(true, path), { initialProps: { path: '/details' } });
        expect(result.current).toBe(false);
        mocks.state = playing();
        act(() => rerender({ path: '/details' }));
        expect(result.current).toBe(true);
        expect(mocks.showNowPlaying).toHaveBeenCalledTimes(1);
        // Not again for the next track or another page
        act(() => rerender({ path: '/home' }));
        expect(mocks.showNowPlaying).toHaveBeenCalledTimes(1);
    });

    it('not elsewhere, nor for music already playing', () => {
        const desktop = renderHook(() => useTvNowPlaying(false, '/home'));
        mocks.state = playing();
        desktop.rerender();
        expect(mocks.showNowPlaying).not.toHaveBeenCalled();

        renderHook(() => useTvNowPlaying(true, '/home'));
        expect(mocks.showNowPlaying).not.toHaveBeenCalled();
    });
});
