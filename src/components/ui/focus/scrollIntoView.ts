function prefersReducedMotion(): boolean {
    return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Scrolls a focused item into view. `start` keeps it at the scroller's start edge (TV: a fixed anchor column);
 * `nearest` only scrolls when it's cut off. The scroller's `scroll-padding` sets where the edge is.
 */
export function scrollItemIntoView(item: HTMLElement, align: 'start' | 'nearest' = 'nearest'): void {
    if (typeof item.scrollIntoView !== 'function') return;
    item.scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        block: 'nearest',
        inline: align
    });
}
