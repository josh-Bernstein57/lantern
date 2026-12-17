import {
    type FocusEvent,
    type KeyboardEvent,
    useCallback,
    useLayoutEffect,
    useRef
} from 'react';

import { hasModifier } from './keys';

/** Put this attribute on each focusable item that a roving-focus container manages. */
export const FOCUS_ITEM_ATTR = 'data-focus-item';
const CONTAINER_ATTR = 'data-focus-container';

export interface RovingFocusOptions {
    /**
     * Items per row. Leave out for a single horizontal row; use 1 for a vertical list. Pass a function for
     * responsive grids: it's called on each key press.
     */
    columns?: number | ((container: HTMLElement) => number);
    /**
     * When focus comes back into the container from outside with the keyboard or a remote, move it to the item
     * that was focused last (so Up/Down between rows keeps each row's position). Default true.
     */
    rememberLast?: boolean;
    /** The tab stop before anything has been focused. Default 0. */
    initialIndex?: number;
    /**
     * Item to focus every time focus enters from outside, such as the current page in a nav rail. Overrides
     * `rememberLast`.
     */
    entryIndex?: number;
    /** Called when an item gains focus, for example to scroll it into view. Focus then doesn't scroll by itself. */
    onItemFocus?: (item: HTMLElement, index: number) => void;
}

function getItems(container: HTMLElement): HTMLElement[] {
    return Array.from(container.querySelectorAll<HTMLElement>(`[${FOCUS_ITEM_ATTR}]`))
        // Skip items that belong to a nested roving container
        .filter(item => item.parentElement?.closest(`[${CONTAINER_ATTR}]`) === container);
}

function getVerticalIndex(key: string, index: number, count: number, cols: number): number | undefined {
    const row = Math.floor(index / cols);
    const lastRow = Math.floor((count - 1) / cols);
    if (key === 'ArrowUp') {
        return row > 0 ? index - cols : undefined;
    }
    if (index + cols < count) return index + cols;
    // From a full row onto a shorter last row: land on its last item
    return row < lastRow ? count - 1 : undefined;
}

/** Index to move to for a key, or undefined if the key leaves the container (or isn't a navigation key). */
export function getNextIndex(key: string, index: number, count: number, columns: number, isRtl = false): number | undefined {
    const cols = Math.max(1, Math.min(columns, count));
    const col = index % cols;
    const back = isRtl ? 'ArrowRight' : 'ArrowLeft';
    const forward = isRtl ? 'ArrowLeft' : 'ArrowRight';

    switch (key) {
        case back:
            return col > 0 ? index - 1 : undefined;
        case forward:
            return col < cols - 1 && index + 1 < count ? index + 1 : undefined;
        case 'ArrowUp':
        case 'ArrowDown':
            return getVerticalIndex(key, index, count, cols);
        case 'Home':
            return index > 0 ? 0 : undefined;
        case 'End':
            return index < count - 1 ? count - 1 : undefined;
        default:
            return undefined;
    }
}

/**
 * Keyboard and remote (D-pad) navigation for a row, grid or list, using a roving tabindex: only one item is a tab
 * stop, arrow keys move between items, and keys that leave the container are not handled, so they reach the app's
 * spatial navigation (scripts/keyboardNavigation.js → focusManager), which then moves to the next row or the nav
 * rail. Handled keys call preventDefault, which that global handler respects.
 */
export function useRovingFocus<T extends HTMLElement = HTMLElement>(options: RovingFocusOptions = {}) {
    const { columns, rememberLast = true, initialIndex = 0, entryIndex, onItemFocus } = options;
    const ref = useRef<T>(null);
    const lastIndex = useRef<number | null>(null);
    const fromPointer = useRef(false);

    const syncTabIndex = useCallback(() => {
        const container = ref.current;
        if (!container) return;
        const items = getItems(container);
        const active = Math.min(lastIndex.current ?? entryIndex ?? initialIndex, items.length - 1);
        items.forEach((item, i) => {
            item.tabIndex = i === active ? 0 : -1;
        });
    }, [ entryIndex, initialIndex ]);

    // Keep exactly one tab stop as items are added and removed
    useLayoutEffect(() => {
        const container = ref.current;
        if (!container) return;
        syncTabIndex();
        const observer = new MutationObserver(syncTabIndex);
        observer.observe(container, { childList: true, subtree: true });
        return () => observer.disconnect();
    }, [ syncTabIndex ]);

    const focusItem = useCallback((item: HTMLElement) => {
        item.focus(onItemFocus ? { preventScroll: true } : undefined);
    }, [ onItemFocus ]);

    const onKeyDown = useCallback((event: KeyboardEvent<T>) => {
        const container = ref.current;
        if (!container || event.defaultPrevented || hasModifier(event)) return;

        const item = (event.target as HTMLElement).closest<HTMLElement>(`[${FOCUS_ITEM_ATTR}]`);
        if (!item) return;
        const items = getItems(container);
        const index = items.indexOf(item);
        if (index === -1) return;

        const cols = typeof columns === 'function' ? columns(container) : (columns ?? items.length);
        const isRtl = getComputedStyle(container).direction === 'rtl';
        const next = getNextIndex(event.key, index, items.length, cols, isRtl);
        if (next === undefined) return;

        event.preventDefault();
        focusItem(items[next]);
    }, [ columns, focusItem ]);

    const onFocus = useCallback((event: FocusEvent<T>) => {
        const container = ref.current;
        if (!container) return;
        const item = (event.target as HTMLElement).closest<HTMLElement>(`[${FOCUS_ITEM_ATTR}]`);
        if (!item) return;
        const items = getItems(container);
        const index = items.indexOf(item);
        if (index === -1) return;

        const cameFromOutside = !(event.relatedTarget instanceof Node && container.contains(event.relatedTarget));
        const wasPointer = fromPointer.current;
        fromPointer.current = false;

        if ((rememberLast || entryIndex !== undefined) && cameFromOutside && !wasPointer) {
            // The first time in, keep the item spatial navigation picked (the one nearest to where focus was)
            const target = entryIndex ?? lastIndex.current;
            if (target !== null && target !== index && items[target]) {
                focusItem(items[target]);
                return;
            }
        }

        lastIndex.current = index;
        syncTabIndex();
        onItemFocus?.(item, index);
    }, [ entryIndex, focusItem, initialIndex, onItemFocus, rememberLast, syncTabIndex ]);

    // A click focuses the clicked item; don't redirect that to the remembered one
    const onPointerDown = useCallback(() => {
        fromPointer.current = true;
        setTimeout(() => {
            fromPointer.current = false;
        }, 0);
    }, []);

    return {
        ref,
        containerProps: {
            ref,
            onKeyDown,
            onFocus,
            onPointerDown,
            [CONTAINER_ATTR]: ''
        }
    };
}
