import { useSyncExternalStore } from 'react';

/** The three layouts every Lantern component supports. */
export type UiLayout = 'desktop' | 'mobile' | 'tv';

/**
 * Reads the layout from the `layout-*` class that `components/layoutManager` puts on <html>.
 * Reading the class (instead of importing layoutManager) keeps components usable in Storybook and tests,
 * where the class is set directly.
 */
export function getLayoutMode(root: Element = document.documentElement): UiLayout {
    if (root.classList.contains('layout-tv')) return 'tv';
    if (root.classList.contains('layout-mobile')) return 'mobile';
    return 'desktop';
}

function subscribe(onChange: () => void) {
    const observer = new MutationObserver(onChange);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: [ 'class' ] });
    return () => observer.disconnect();
}

const getSnapshot = () => getLayoutMode();
const getServerSnapshot = (): UiLayout => 'desktop';

/** Current layout mode; re-renders when the layout changes. */
export function useLayoutMode(): UiLayout {
    return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
