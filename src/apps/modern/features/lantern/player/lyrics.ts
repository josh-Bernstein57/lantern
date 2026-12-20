import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import type { LyricLine } from '@jellyfin/sdk/lib/generated-client/models/lyric-line';
import { getLyricApi } from '@jellyfin/sdk/lib/utils/api/lyric-api';
import { useQuery } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';

/** Whether a song has lyrics to show. */
export function hasLyrics(item: BaseItemDto | undefined) {
    return item?.Type === 'Audio' && Boolean(item.HasLyrics);
}

/** Synced lyrics have a start time on each line, so the current one can be followed. */
export function isSynced(lines: LyricLine[]) {
    return lines.length > 0 && lines.every(line => typeof line.Start === 'number');
}

/** The line being sung at this position, in ticks; -1 before the first. */
export function getCurrentLine(lines: LyricLine[], positionTicks: number) {
    let current = -1;
    lines.forEach((line, index) => {
        if (typeof line.Start === 'number' && line.Start <= positionTicks) current = index;
    });
    return current;
}

/** A song's lyrics, from its server. */
export function useLyrics(item: BaseItemDto | undefined) {
    const { api, user } = useApi();
    const itemId = hasLyrics(item) ? item?.Id : undefined;
    // A song playing from another server can't be asked for here
    const isSameServer = !item?.ServerId || item.ServerId === user?.ServerId;

    return useQuery({
        queryKey: [ 'Lantern', 'Lyrics', itemId ],
        queryFn: async ({ signal }) => {
            const { data } = await getLyricApi(api!).getLyrics({ itemId: itemId! }, { signal });
            return data.Lyrics ?? [];
        },
        enabled: Boolean(api && itemId && isSameServer),
        staleTime: Infinity
    });
}
