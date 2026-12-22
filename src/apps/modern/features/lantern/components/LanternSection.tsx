import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import type { TimerInfoDto } from '@jellyfin/sdk/lib/generated-client/models/timer-info-dto';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { useQueryClient, type QueryKey } from '@tanstack/react-query';
import React, { type FC, useCallback, useMemo } from 'react';

import { type CardShape, useLayoutMode, VirtualMediaGrid } from 'components/ui';
import { CardShape as LegacyShape } from 'components/cardbuilder/utils/shape';
import type { ItemDto } from 'types/base/models/item-dto';

import { shapeFromArtwork } from '../utils/libraryShape';
import { PAGE_GUTTER } from './Billboard';
import ItemCard from './ItemCard';
import ItemRow from './ItemRow';

/** "See all" is worth a link when the row doesn't show everything at a glance. */
const SEE_ALL_FROM = 6;

const SHAPES: Partial<Record<string, CardShape>> = {
    [LegacyShape.Portrait]: 'portrait',
    [LegacyShape.PortraitOverflow]: 'portrait',
    [LegacyShape.Square]: 'square',
    [LegacyShape.SquareOverflow]: 'square',
    [LegacyShape.Backdrop]: 'landscape',
    [LegacyShape.BackdropOverflow]: 'landscape'
};

/** A planned recording as the programme it will record, which is what its card shows and leads to. */
const toProgram = (item: BaseItemDto): BaseItemDto => {
    const timer = item as unknown as TimerInfoDto;
    if (timer.Type !== 'Timer' || !timer.ProgramInfo) return item;
    return { ...timer.ProgramInfo, TimerId: timer.Id, SeriesTimerId: timer.SeriesTimerId, Status: timer.Status, ChannelName: timer.ChannelName };
};

interface LanternSectionProps {
    title: string;
    /** Where the title leads, from the router's root. */
    url?: string;
    items: ItemDto[];
    shape?: string;
    isGrid: boolean;
    queryKey?: QueryKey;
    context?: string;
}

const getKey = (item: BaseItemDto) => item.Id!;

/** A titled part of a library's tab (suggestions, a genre, what's on), in Lantern's style: a row, or a grid. */
const LanternSection: FC<LanternSectionProps> = ({ title, url, items: allItems, shape: legacyShape, isGrid, queryKey, context }) => {
    const layout = useLayoutMode();
    const queryClient = useQueryClient();
    const items = useMemo(() => (allItems as BaseItemDto[]).map(toProgram), [ allItems ]);
    // Programmes are wide whatever kind they are: guides rarely have posters
    const shape = items[0]?.Type === 'Program' ? shapeFromArtwork(items) : SHAPES[legacyShape ?? ''] ?? shapeFromArtwork(items);

    const onChanged = useCallback(() => {
        void queryClient.invalidateQueries(queryKey ? { queryKey } : undefined);
    }, [ queryClient, queryKey ]);
    const renderItem = useCallback((item: BaseItemDto) => (
        <ItemCard item={item} shape={shape} context={context} onChanged={onChanged} />
    ), [ context, onChanged, shape ]);

    if (!items.length) return null;
    if (!isGrid) {
        return (
            <ItemRow
                title={title}
                items={items}
                shape={shape}
                context={context}
                seeAllHref={url && items.length >= SEE_ALL_FROM ? `#${url}` : undefined}
                onChanged={onChanged}
            />
        );
    }
    return (
        <Box component='section' sx={{ px: PAGE_GUTTER[layout], py: '16px' }}>
            <Typography variant={layout === 'mobile' ? 'h4' : 'h3'} component='h2' sx={{ fontWeight: 700, mb: '16px' }}>{title}</Typography>
            <VirtualMediaGrid aria-label={title} items={items} getKey={getKey} shape={shape} renderItem={renderItem} />
        </Box>
    );
};

export default LanternSection;
