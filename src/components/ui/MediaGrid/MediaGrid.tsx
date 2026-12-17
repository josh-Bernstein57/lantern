import Box from '@mui/material/Box';
import React, { Children, type FC, type ReactNode, useCallback } from 'react';

import { scrollItemIntoView } from '../focus/scrollIntoView';
import { useRovingFocus } from '../focus/useRovingFocus';
import { useLayoutMode } from '../layout/useLayoutMode';
import { CARD_GAP, GRID_MIN_WIDTH, type CardShape } from '../MediaCard/cardSizes';

export interface MediaGridProps {
    /** Shape of the cards inside, which sets the minimum column width. */
    shape?: CardShape;
    /** Fixed number of columns. Leave out to fit as many as the width allows. */
    columns?: number;
    /** Names the grid for screen readers, such as the library name. */
    'aria-label'?: string;
    /** The cards: usually `MediaCard`s. */
    children: ReactNode;
}

/** Counts the columns the browser laid out, so Up/Down move by a whole row. */
export function countColumns(grid: HTMLElement, minWidth: number, gap: number): number {
    const tracks = getComputedStyle(grid).gridTemplateColumns;
    if (tracks && tracks !== 'none' && !tracks.includes('repeat')) {
        return tracks.trim().split(/\s+/).length;
    }
    // No resolved grid (older browsers use the flex fallback): work it out from the width
    return Math.max(1, Math.floor((grid.clientWidth + gap) / (minWidth + gap)));
}

/**
 * A wrapping grid of cards for search results and other short lists. Arrow keys / D-pad move by card and by row.
 * For whole libraries, use `VirtualMediaGrid`, which only renders the rows near the screen.
 */
const MediaGrid: FC<MediaGridProps> = ({ shape = 'portrait', columns, 'aria-label': ariaLabel, children }) => {
    const layout = useLayoutMode();
    const gap = CARD_GAP[layout];
    const minWidth = GRID_MIN_WIDTH[layout][shape];

    const getColumns = useCallback(
        (grid: HTMLElement) => columns ?? countColumns(grid, minWidth, gap),
        [ columns, gap, minWidth ]
    );
    const onItemFocus = useCallback((item: HTMLElement) => {
        scrollItemIntoView(item.closest('li') ?? item);
    }, []);

    const { containerProps } = useRovingFocus<HTMLUListElement>({ columns: getColumns, onItemFocus });

    return (
        <Box
            component='ul'
            aria-label={ariaLabel}
            {...containerProps}
            sx={{
                m: 0,
                p: 0,
                listStyle: 'none',
                // Older TV browsers without CSS grid wrap fixed-width cards instead
                display: 'flex',
                flexWrap: 'wrap',
                '& > li': {
                    width: minWidth + gap,
                    padding: `${gap / 2}px`,
                    boxSizing: 'border-box'
                },
                '@supports (display: grid)': {
                    display: 'grid',
                    gridTemplateColumns: columns ?
                        `repeat(${columns}, minmax(0, 1fr))` :
                        `repeat(auto-fill, minmax(${minWidth}px, 1fr))`,
                    gridGap: `${gap * 1.5}px ${gap}px`,
                    '& > li': {
                        width: 'auto',
                        padding: 0
                    }
                }
            }}
        >
            {Children.map(children, child => child && <li>{child}</li>)}
        </Box>
    );
};

export default MediaGrid;
