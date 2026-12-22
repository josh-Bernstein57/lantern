import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import type { ImageType } from '@jellyfin/sdk/lib/generated-client/models/image-type';
import Box from '@mui/material/Box';
import React, { type FC, useCallback, useMemo } from 'react';

import { TV } from 'themes/lantern/tokens';
import { type CardShape, useLayoutMode, VirtualMediaGrid } from 'components/ui';
import { LibraryTab } from 'types/libraryTab';

import { getLibraryShape } from '../utils/libraryShape';
import { PAGE_GUTTER } from './Billboard';
import ItemCard from './ItemCard';

interface LanternItemsGridProps {
    items: BaseItemDto[];
    viewType: string;
    imageType?: ImageType;
    /** The cards' shape, when it isn't for the view or the artwork to say. */
    shape?: CardShape;
    /** The library's collection type, passed on to item pages. */
    collectionType?: string;
    /** Names the grid for screen readers. */
    label?: string;
    /** The A–Z picker is shown at the right edge: keep cards clear of it. */
    hasAlphabetPicker?: boolean;
    onChanged: () => void;
}

/** Room for the A–Z picker that sits fixed at the right edge. */
const PICKER_ROOM = { desktop: 'max(4vw, 56px)', mobile: '36px', tv: `calc(${TV.safeAreaX} + 48px)` } as const;

const getKey = (item: BaseItemDto) => item.Id ?? item.Name ?? '';

/**
 * A library's items in the Lantern interface: a virtualised grid of cards, so a page of thousands stays quick.
 * The library toolbar above it (view, sort, filters, paging) is the existing one.
 */
const LanternItemsGrid: FC<LanternItemsGridProps> = ({
    items, viewType, imageType, shape: givenShape, collectionType, label, hasAlphabetPicker, onChanged
}) => {
    const layout = useLayoutMode();
    const shape = useMemo(
        () => givenShape ?? getLibraryShape(viewType, imageType, items),
        [ givenShape, imageType, items, viewType ]
    );
    const isEpisodes = viewType === LibraryTab.Episodes;
    const gutter = layout === 'tv' ? TV.safeAreaX : PAGE_GUTTER[layout];

    const renderItem = useCallback((item: BaseItemDto) => (
        <ItemCard
            item={item}
            shape={shape}
            onChanged={onChanged}
            context={collectionType}
            preferEpisodeImage={isEpisodes || undefined}
        />
    ), [ collectionType, isEpisodes, onChanged, shape ]);

    return (
        <Box
            sx={{
                // The items container is a flex row: without a width, a library of a few titles shrinks to one column
                width: '100%',
                boxSizing: 'border-box',
                pl: gutter,
                pr: hasAlphabetPicker ? PICKER_ROOM[layout] : gutter,
                pt: '16px'
            }}
        >
            <VirtualMediaGrid
                aria-label={label}
                items={items}
                getKey={getKey}
                shape={shape}
                renderItem={renderItem}
            />
        </Box>
    );
};

export default LanternItemsGrid;
