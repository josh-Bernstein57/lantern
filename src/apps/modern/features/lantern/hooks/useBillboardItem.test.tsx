import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import React, { type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    getItems: vi.fn(),
    getItemUserData: vi.fn()
}));

vi.mock('hooks/useApi', () => ({ useApi: () => ({ api: {}, user: { Id: 'u' } }) }));
vi.mock('components/playback/playbackmanager', () => ({ playbackManager: {} }));
vi.mock('scripts/settings/userSettings', () => ({ maxDaysForNextUp: () => 365, enableRewatchingInNextUp: () => false }));
vi.mock('@jellyfin/sdk/lib/utils/api/library-api', () => ({ getLibraryApi: () => ({ getItems: mocks.getItems }) }));
vi.mock('@jellyfin/sdk/lib/utils/api/user-data-api', () => ({ getUserDataApi: () => ({ getItemUserData: mocks.getItemUserData }) }));

import { useBillboardItem } from './useHomeQueries';
import { invalidateHomeQueries } from './useRefreshHome';

describe('useBillboardItem', () => {
    it('keeps its pick but shows where the user stopped once Home is out of date', async () => {
        mocks.getItems.mockResolvedValue({ data: { Items: [ { Id: 'film', Name: 'Film', UserData: { PlaybackPositionTicks: 0 } } ] } });
        mocks.getItemUserData.mockResolvedValue({ data: { PlaybackPositionTicks: 1_200_000_000, PlayedPercentage: 20 } });
        const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, retry: false } } });
        const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;

        const { result } = renderHook(useBillboardItem, { wrapper });
        await waitFor(() => expect(result.current.data?.Id).toBe('film'));
        // The pick came with its watch state: nothing more to ask for
        expect(result.current.data?.UserData?.PlaybackPositionTicks).toBe(0);
        expect(mocks.getItemUserData).not.toHaveBeenCalled();

        await act(() => invalidateHomeQueries(queryClient, 'u'));

        await waitFor(() => expect(result.current.data?.UserData?.PlaybackPositionTicks).toBe(1_200_000_000));
        expect(mocks.getItemUserData).toHaveBeenCalledWith({ itemId: 'film', userId: 'u' }, expect.anything());
        expect(result.current.data?.Name).toBe('Film');
        expect(mocks.getItems).toHaveBeenCalledTimes(1);
    });
});
