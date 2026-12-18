import { useEffect } from 'react';

/** On TV, focus in a page's artwork shows the whole of it (see the headers' `data-scroll-mode-y`). */
export const scrollToTop = () => window.scrollTo(0, 0);

/**
 * On TV, coming Back to a details page puts focus on Play, so the page must open at the top. The browser would
 * scroll back to where the page was left, leaving the focused button off screen: this page's history entry opts out.
 */
export function useTvOpensAtTop(isTv: boolean) {
    useEffect(() => {
        // Older TV browsers lack it; then they keep their usual behaviour
        const history: { scrollRestoration?: string } = window.history;
        if (!isTv || !history.scrollRestoration) return;
        const previous = history.scrollRestoration;
        history.scrollRestoration = 'manual';
        // By the time this runs the next page's entry is current, so this entry keeps 'manual'
        return () => {
            history.scrollRestoration = previous;
        };
    }, [ isTv ]);
}
