export interface Size {
    width: number;
    height: number;
}

export interface Rect extends Size {
    top: number;
    left: number;
}

/** Space kept between the preview and the edges of the window, in px. */
const EDGE = 12;
const MIN_WIDTH = 320;
const MAX_WIDTH = 420;
/** How much wider than its card a preview is. */
const GROWTH = 1.35;

/** Preview width for a card this wide: visibly bigger, but never too narrow for its buttons. */
export function getPreviewWidth(cardWidth: number) {
    return Math.round(Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, cardWidth * GROWTH)));
}

const clamp = (value: number, size: number, available: number) => (
    Math.round(Math.max(EDGE, Math.min(value, available - size - EDGE)))
);

/** Centres the preview over its card, moved in just enough to stay inside the window. */
export function getPreviewPosition(card: Rect, preview: Size, viewport: Size) {
    return {
        top: clamp(card.top + (card.height - preview.height) / 2, preview.height, viewport.height),
        left: clamp(card.left + (card.width - preview.width) / 2, preview.width, viewport.width)
    };
}
