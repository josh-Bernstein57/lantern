import { OutboundWebSocketMessageType } from '@jellyfin/sdk/lib/websocket';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import React, { type ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import Events from 'utils/events';

const mocks = vi.hoisted(() => ({
    playbackManager: {},
    listeners: new Map<string, () => void>()
}));

vi.mock('components/playback/playbackmanager', () => ({ playbackManager: mocks.playbackManager }));
vi.mock('hooks/useApi', () => ({
    useApi: () => ({
        user: { Id: 'u' },
        api: {
            subscribe: ([ type ]: string[], listener: () => void) => {
                mocks.listeners.set(type, listener);
                return () => mocks.listeners.delete(type);
            }
        }
    })
}));

import { useRefreshHomeOnChange } from './useRefreshHome';

/** Home's rows as they are while something plays: fetched moments ago, and with nothing on screen showing them. */
function setUp() {
    const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000 } } });
    for (const kind of [ 'ResumeItems', 'NextUp', 'LanternBillboardUserData' ]) queryClient.setQueryData([ 'User', 'u', kind ], []);
    queryClient.setQueryData([ 'User', 'u', 'LanternBillboard' ], { Id: 'pick' });
    queryClient.setQueryData([ 'User', 'someone else', 'ResumeItems' ], []);
    const isStale = (...key: string[]) => queryClient.getQueryCache().find({ queryKey: key, exact: true })!.isStale();
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
    const { unmount } = renderHook(useRefreshHomeOnChange, { wrapper });
    return { isStale, unmount };
}

describe('useRefreshHomeOnChange', () => {
    beforeEach(() => {
        mocks.listeners.clear();
    });

    it('marks Home out of date when playback stops, though Home is not on screen', () => {
        const { isStale } = setUp();
        expect(isStale('User', 'u', 'ResumeItems')).toBe(false);

        act(() => Events.trigger(mocks.playbackManager, 'playbackstop'));

        expect(isStale('User', 'u', 'ResumeItems')).toBe(true);
        expect(isStale('User', 'u', 'NextUp')).toBe(true);
        expect(isStale('User', 'u', 'LanternBillboardUserData')).toBe(true);
        // The billboard keeps its pick, and other users' rows are left alone
        expect(isStale('User', 'u', 'LanternBillboard')).toBe(false);
        expect(isStale('User', 'someone else', 'ResumeItems')).toBe(false);
    });

    it('marks Home out of date when the server says the user\'s data changed', () => {
        const { isStale } = setUp();

        act(() => mocks.listeners.get(OutboundWebSocketMessageType.UserDataChanged)!());

        expect(isStale('User', 'u', 'ResumeItems')).toBe(true);
    });

    it('stops listening when unmounted', () => {
        const { isStale, unmount } = setUp();
        unmount();

        Events.trigger(mocks.playbackManager, 'playbackstop');

        expect(isStale('User', 'u', 'ResumeItems')).toBe(false);
        expect(mocks.listeners.size).toBe(0);
    });
});
