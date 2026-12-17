import useResizeObserver from '@react-hook/resize-observer';
import Box from '@mui/material/Box';
import React, { type FocusEvent, type KeyboardEvent, type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import ResizeObserver from 'resize-observer-polyfill';

import { scrollItemIntoView } from '../focus/scrollIntoView';
import { hasModifier } from '../focus/keys';
import { FOCUS_ITEM_ATTR, getNextIndex, useRovingFocus } from '../focus/useRovingFocus';
import { useLayoutMode } from '../layout/useLayoutMode';
import { CARD_ASPECT, CARD_GAP, GRID_MIN_WIDTH, type CardShape } from '../MediaCard/cardSizes';
import { getColumnCount, getGridWindow, includeRow } from './virtualWindow';

/** Room for the title and second line under each card, before the real height has been measured. */
const TEXT_ALLOWANCE = 56;

export interface VirtualMediaGridProps<T> {
    items: T[];
    getKey: (item: T) => string;
    renderItem: (item: T, index: number) => ReactNode;
    /** Shape of the cards, which sets the minimum column width. */
    shape?: CardShape;
    /** Names the grid for screen readers, such as the library name. */
    'aria-label'?: string;
    /** Rows kept rendered above and below the screen. Default 3. */
    overscanRows?: number;
}

/**
 * A grid of cards that only renders the rows near the screen, for libraries with thousands of items. It scrolls
 * with the page. Arrow keys / D-pad move by card and by row, and because the rows either side of the screen are
 * always there, moving down never runs into a gap. Screen readers hear each card's position in the whole list.
 */
function VirtualMediaGrid<T>({
    items,
    getKey,
    renderItem,
    shape = 'portrait',
    'aria-label': ariaLabel,
    overscanRows = 3
}: Readonly<VirtualMediaGridProps<T>>) {
    const layout = useLayoutMode();
    const gap = CARD_GAP[layout];
    const rowGap = Math.round(gap * 1.5);
    const minWidth = GRID_MIN_WIDTH[layout][shape];

    const [ width, setWidth ] = useState(0);
    const [ measuredRowHeight, setMeasuredRowHeight ] = useState<number>();
    const [ scrolledPast, setScrolledPast ] = useState(0);
    const [ viewportHeight, setViewportHeight ] = useState(() => window.innerHeight);

    // The list is wider than its box by one gap (negative margins), and each card carries half a gap either side
    const columns = getColumnCount(width - gap, minWidth, gap);
    const estimatedRowHeight = (width / columns - gap) * CARD_ASPECT[shape] + TEXT_ALLOWANCE + rowGap;
    const rowHeight = measuredRowHeight ?? Math.max(estimatedRowHeight, minWidth * CARD_ASPECT[shape]);
    const rowCount = Math.ceil(items.length / columns);

    // The focused card, by its position in the whole list. It stays rendered while it's near the screen, so focus
    // isn't lost when it scrolls just out of the window.
    const [ focusIndex, setFocusIndex ] = useState<number | null>(null);
    const focusRef = useRef<number | null>(null);
    const pendingFocus = useRef<number | null>(null);

    const visible = getGridWindow({ scrolledPast, viewportHeight, rowHeight, rowCount, overscan: overscanRows });
    const { firstRow, lastRow } = focusIndex === null ? visible : includeRow(visible, Math.floor(focusIndex / columns));
    const start = firstRow * columns;
    const end = Math.min(items.length, (lastRow + 1) * columns);

    const onItemFocus = useCallback((item: HTMLElement) => {
        scrollItemIntoView(item.closest('li') ?? item);
    }, []);
    // Keys are handled below, by position in the whole list; this keeps a single tab stop among the rendered cards
    const { ref, containerProps } = useRovingFocus<HTMLUListElement>({ columns, rememberLast: false, onItemFocus });

    const indexOf = (target: EventTarget) => {
        const li = (target as HTMLElement).closest<HTMLElement>('li[data-index]');
        return li ? Number(li.dataset.index) : null;
    };

    const onFocus = useCallback((event: FocusEvent<HTMLUListElement>) => {
        const index = indexOf(event.target);
        focusRef.current = index;
        setFocusIndex(index);
        containerProps.onFocus(event);
    }, [ containerProps ]);

    const onBlur = useCallback((event: FocusEvent<HTMLUListElement>) => {
        if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
        focusRef.current = null;
        setFocusIndex(null);
    }, []);

    // Arrow keys and the D-pad move by card and by row through the whole list, however fast they repeat: the
    // target card is rendered first if it isn't yet, then focused
    const onKeyDown = useCallback((event: KeyboardEvent<HTMLUListElement>) => {
        const current = focusRef.current ?? indexOf(event.target);
        if (current === null || event.defaultPrevented || hasModifier(event)) return;
        const isRtl = getComputedStyle(event.currentTarget).direction === 'rtl';
        const next = getNextIndex(event.key, current, items.length, columns, isRtl);
        if (next === undefined) return;
        event.preventDefault();
        focusRef.current = next;
        pendingFocus.current = next;
        setFocusIndex(next);
        // A jump (End, Home) goes beyond the rendered rows: bring the target row on screen
        const row = Math.floor(next / columns);
        const list = ref.current;
        if (list && Math.abs(row - Math.floor(current / columns)) > overscanRows) {
            const listTop = list.getBoundingClientRect().top + window.pageYOffset;
            window.scrollTo(window.pageXOffset, listTop + row * rowHeight - (window.innerHeight - rowHeight) / 2);
        }
    }, [ columns, items.length, overscanRows, ref, rowHeight ]);

    useLayoutEffect(() => {
        const index = pendingFocus.current;
        if (index === null) return;
        const item = ref.current?.querySelector<HTMLElement>(`li[data-index="${index}"] [${FOCUS_ITEM_ATTR}]`);
        if (!item) return;
        pendingFocus.current = null;
        item.focus({ preventScroll: true });
        onItemFocus(item);
    });

    useResizeObserver(ref, entry => setWidth(entry.contentRect.width), { polyfill: ResizeObserver });

    const updateScroll = useCallback(() => {
        const list = ref.current;
        if (!list) return;
        setScrolledPast(-list.getBoundingClientRect().top);
        setViewportHeight(window.innerHeight);
    }, [ ref ]);

    useEffect(() => {
        let frame: number | undefined;
        const onScroll = () => {
            if (frame !== undefined) return;
            frame = requestAnimationFrame(() => {
                frame = undefined;
                updateScroll();
            });
        };
        updateScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', onScroll);
        return () => {
            if (frame !== undefined) cancelAnimationFrame(frame);
            window.removeEventListener('scroll', onScroll);
            window.removeEventListener('resize', onScroll);
        };
    }, [ updateScroll ]);

    // Measure a real row once cards have rendered (titles, fonts and the TV type scale change it)
    useLayoutEffect(() => {
        const first = ref.current?.querySelector('li');
        const height = first?.offsetHeight;
        if (height && Math.abs(height - (measuredRowHeight ?? 0)) > 1) setMeasuredRowHeight(height);
    }, [ ref, measuredRowHeight, columns, layout, start, end ]);

    return (
        <Box
            component='ul'
            aria-label={ariaLabel}
            {...containerProps}
            onFocus={onFocus}
            onBlur={onBlur}
            onKeyDown={onKeyDown}
            sx={{
                listStyle: 'none',
                display: 'flex',
                flexWrap: 'wrap',
                // Flex rather than grid so older TV browsers lay it out the same way
                margin: `-${rowGap / 2}px -${gap / 2}px`,
                paddingLeft: 0,
                paddingRight: 0,
                '& > li': {
                    width: `${100 / columns}%`,
                    padding: `${rowGap / 2}px ${gap / 2}px`,
                    boxSizing: 'border-box'
                }
            }}
            style={{
                paddingTop: firstRow * rowHeight,
                paddingBottom: Math.max(0, rowCount - 1 - lastRow) * rowHeight
            }}
        >
            {items.slice(start, end).map((item, offset) => (
                <li
                    key={getKey(item)}
                    data-index={start + offset}
                    aria-posinset={start + offset + 1}
                    aria-setsize={items.length}
                >
                    {renderItem(item, start + offset)}
                </li>
            ))}
        </Box>
    );
}

export default VirtualMediaGrid;
