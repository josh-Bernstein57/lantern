import { OutboundWebSocketMessageType } from '@jellyfin/sdk/lib/websocket';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect } from 'react';

import { playbackManager } from 'components/playback/playbackmanager';
import { useApi } from 'hooks/useApi';
import Events from 'utils/events';

/** Queries whose results change when something is played, finished, favourited, recorded, added or deleted. */
export const HOME_QUERY_KINDS = [ 'ResumeItems', 'NextUp', 'LatestMedia', 'LanternWatchlist', 'LanternFavorites', 'LanternHistory', 'RecommendedPrograms', 'Recordings' ];

/**
 * Refetches Home's rows when playback stops here, or when the server reports that the user's data or the library
 * changed (from this device or another), so Continue watching and Next up stay current.
 */
export function useRefreshHome() {
    const queryClient = useQueryClient();
    const { api, user } = useApi();
    const userId = user?.Id;

    const refresh = useCallback(() => {
        void queryClient.invalidateQueries({
            predicate: ({ queryKey }) => (
                queryKey[0] === 'User' && queryKey[1] === userId && HOME_QUERY_KINDS.includes(String(queryKey[2]))
            )
        });
    }, [ queryClient, userId ]);

    useEffect(() => {
        Events.on(playbackManager, 'playbackstop', refresh);
        const unsubscribe = api ? [
            api.subscribe([ OutboundWebSocketMessageType.UserDataChanged ], refresh),
            api.subscribe([ OutboundWebSocketMessageType.LibraryChanged ], refresh),
            api.subscribe([ OutboundWebSocketMessageType.TimerCreated ], refresh),
            api.subscribe([ OutboundWebSocketMessageType.TimerCancelled ], refresh)
        ] : [];

        return () => {
            Events.off(playbackManager, 'playbackstop', refresh);
            unsubscribe.forEach(stop => {
                stop();
            });
        };
    }, [ api, refresh ]);

    return refresh;
}
