import { useLayoutEffect, useRef } from 'react';

import { MOTION } from 'themes/lantern/tokens';

/**
 * Fades a page in when the address changes, so one page gives way to the next instead of snapping. Opacity alone:
 * the browser's compositor does it even on slow TVs, and nothing moves under the remote's focus.
 */
export function usePageFade(pathname: string) {
    const ref = useRef<HTMLDivElement>(null);
    const shownPath = useRef(pathname);
    useLayoutEffect(() => {
        if (shownPath.current === pathname) return;
        shownPath.current = pathname;
        const element = ref.current;
        // Older TV browsers have no animate()
        if (!element?.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const fade = element.animate([ { opacity: 0 }, { opacity: 1 } ], { duration: MOTION.durationBase, easing: MOTION.easingStandard });
        return () => fade.cancel();
    }, [ pathname ]);
    return ref;
}
