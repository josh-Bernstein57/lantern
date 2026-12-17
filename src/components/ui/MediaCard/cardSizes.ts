import type { UiLayout } from '../layout/useLayoutMode';

/** Card artwork shapes: posters, episode/landscape thumbnails, albums, people. */
export type CardShape = 'portrait' | 'landscape' | 'square' | 'circle';

/** Height ÷ width for each shape. Fixed ratios mean no layout shift while artwork loads. */
export const CARD_ASPECT: Record<CardShape, number> = {
    portrait: 3 / 2,
    landscape: 9 / 16,
    square: 1,
    circle: 1
};

/** Card width in px, per layout. Rows use these widths; grids use them as the minimum column width. */
export const CARD_WIDTH: Record<UiLayout, Record<CardShape, number>> = {
    desktop: { portrait: 168, landscape: 296, square: 168, circle: 152 },
    mobile: { portrait: 120, landscape: 232, square: 128, circle: 112 },
    tv: { portrait: 240, landscape: 400, square: 240, circle: 200 }
};

/** Gap between cards in px, per layout. */
export const CARD_GAP: Record<UiLayout, number> = {
    desktop: 16,
    mobile: 12,
    tv: 32
};
