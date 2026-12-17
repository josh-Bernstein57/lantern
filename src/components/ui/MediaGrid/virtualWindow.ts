export interface GridWindowParams {
    /** How far the top of the grid is above the top of the viewport (negative while it's still below it). */
    scrolledPast: number;
    viewportHeight: number;
    /** Height of one row including the space between rows. */
    rowHeight: number;
    rowCount: number;
    /** Extra rows kept above and below the viewport, so arrow keys and fast scrolling never reach a gap. */
    overscan: number;
}

export interface GridWindow {
    firstRow: number;
    lastRow: number;
}

/** The rows of a virtualised grid to render: the ones on screen, plus `overscan` either side. */
export function getGridWindow({ scrolledPast, viewportHeight, rowHeight, rowCount, overscan }: GridWindowParams): GridWindow {
    if (rowCount <= 0) return { firstRow: 0, lastRow: -1 };
    const height = Math.max(1, rowHeight);
    const firstVisible = Math.floor(Math.max(0, scrolledPast) / height);
    const lastVisible = Math.floor(Math.max(0, scrolledPast + viewportHeight) / height);
    const firstRow = Math.min(rowCount - 1, Math.max(0, firstVisible - overscan));
    const lastRow = Math.min(rowCount - 1, Math.max(firstRow, lastVisible + overscan));
    return { firstRow, lastRow };
}

/** Rows a focused card may be off the window and still kept rendered; further than that, it's let go. */
export const KEEP_FOCUSED_ROWS = 12;

/**
 * Widens the window to keep the focused card's row rendered, so focus isn't lost when it scrolls just out of
 * view. A card scrolled far away (with a mouse wheel, say) isn't kept: that would render every row in between.
 */
export function includeRow(range: GridWindow, row: number): GridWindow {
    if (row < range.firstRow - KEEP_FOCUSED_ROWS || row > range.lastRow + KEEP_FOCUSED_ROWS) return range;
    return { firstRow: Math.min(range.firstRow, row), lastRow: Math.max(range.lastRow, row) };
}

/** Columns that fit: as many cards of at least `minWidth` as the width allows, with `gap` between them. */
export function getColumnCount(width: number, minWidth: number, gap: number) {
    return Math.max(1, Math.floor((width + gap) / (minWidth + gap)));
}
