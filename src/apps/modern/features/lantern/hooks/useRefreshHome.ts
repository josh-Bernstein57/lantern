import { OutboundWebSocketMessageType } from '@jellyfin/sdk/lib/websocket';
import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect } from 'react';

import { playbackManager } from 'components/playback/playbackmanager';
import { useApi } from 'hooks/useApi';
import Events from 'utils/events';

/** Queries whose results change when something is played, finished, favourited, recorded, added or deleted. */
export const HOME_QUERY_KINDS = [
    'ResumeItems', 'NextUp', 'LatestMedia', 'LanternWatchlist', 'LanternFavorites', 'LanternHistory',
    'LanternBillboardUserData', 'RecommendedPrograms', 'Recordings'
];

/** Server messages after which Home's rows may be out of date. */
const HOME_CHANGE_MESSAGES = [
    OutboundWebSocketMessageType.UserDataChanged,
    OutboundWebSocketMessageType.LibraryChanged,
    OutboundWebSocketMessageType.TimerCreated,
    OutboundWebSocketMessageType.TimerCancelled
];

/**
 * Marks Home's rows out of date. Those on screen refetch now; the rest refetch when they are next shown, however
 * recently they were fetched (and also after a reload, as the cache keeps the mark).
 */
export function invalidateHomeQueries(queryClient: QueryClient, userId: string | undefined) {
    return queryClient.invalidateQueries({
        predicate: ({ queryKey }) => (
            queryKey[0] === 'User' && queryKey[1] === userId && HOME_QUERY_KINDS.includes(String(queryKey[2]))
        )
    });
}

/** Refetches Home's rows, for a card whose item was just changed. */
export function useRefreshHome() {
    const queryClient = useQueryClient();
    const { user } = useApi();
    const userId = user?.Id;

    return useCallback(() => {
        void invalidateHomeQueries(queryClient, userId);
    }, [ queryClient, userId ]);
}

/**
 * Keeps Home's rows current when playback stops here, or when the server reports that the user's data or the
 * library changed (from this device or another), so Continue watching and Next up are right when Home next opens.
 * Mount it once, somewhere that stays mounted: playback usually happens while Home isn't on screen.
 */
export function useRefreshHomeOnChange() {
    const { api } = useApi();
    const refresh = useRefreshHome();

    useEffect(() => {
        Events.on(playbackManager, 'playbackstop', refresh);
        const unsubscribe = api ? HOME_CHANGE_MESSAGES.map(type => api.subscribe([ type ], refresh)) : [];

        return () => {
            Events.off(playbackManager, 'playbackstop', refresh);
            unsubscribe.forEach(stop => {
                stop();
            });
        };
    }, [ api, refresh ]);
}
