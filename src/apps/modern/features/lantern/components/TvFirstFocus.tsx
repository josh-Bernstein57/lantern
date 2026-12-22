import Box from '@mui/material/Box';
import React, { type FC, type PropsWithChildren, useEffect, useRef } from 'react';

import focusManager from 'components/focusManager';
import { useLayoutMode } from 'components/ui';

/** Stop waiting for something to focus after this long. */
const GIVE_UP_MS = 15 * 1000;

/** The guide says where to start (what's on now); elsewhere it's the first title. */
const findFirst = (content: HTMLElement) => (
    content.querySelector<HTMLElement>('[data-guide-cell]:not([tabindex="-1"])') ?? content.querySelector<HTMLElement>('li a, li button')
);

/**
 * On TV, puts the focus on the first title once a page has loaded, so the remote starts in the content and not in
 * the navigation. It never takes the focus from where the viewer has moved it meanwhile.
 */
const TvFirstFocus: FC<PropsWithChildren<{ pageKey: string }>> = ({ pageKey, children }) => {
    const layout = useLayoutMode();
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const content = ref.current;
        const before = document.activeElement;
        const startsHere = !before || before === document.body || before.closest('nav');
        if (layout !== 'tv' || !content || !startsHere) return;

        const observer = new MutationObserver(() => tryFocus());
        const timer = setTimeout(() => observer.disconnect(), GIVE_UP_MS);
        const tryFocus = () => {
            const active = document.activeElement;
            const hasMoved = active !== before && active !== document.body;
            const first = findFirst(content);
            if (!hasMoved && !first) return;
            observer.disconnect();
            if (!hasMoved && first) focusManager.focus(first);
        };
        observer.observe(content, { childList: true, subtree: true });
        tryFocus();
        return () => {
            clearTimeout(timer);
            observer.disconnect();
        };
    }, [ layout, pageKey ]);

    return <Box ref={ref} sx={{ display: 'contents' }}>{children}</Box>;
};

export default TvFirstFocus;
