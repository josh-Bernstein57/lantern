import Box from '@mui/material/Box';
import { keyframes } from '@mui/material/styles';
import React, {
    type FC, type MouseEvent, type PointerEvent, type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState
} from 'react';
import { createPortal } from 'react-dom';

import { MOTION, RADIUS } from 'themes/lantern/tokens';

import { getPreviewPosition, getPreviewWidth, type Rect } from './previewPosition';

/** How long the mouse rests on a card before its preview opens, so crossing a row doesn't set them off. */
export const HOVER_DELAY_MS = 400;

const grow = keyframes({
    from: { opacity: 0, transform: 'scale(0.8)' },
    to: { opacity: 1, transform: 'scale(1)' }
});

export interface HoverPreviewProps {
    /** Names the preview for screen readers, such as the item's title. */
    label: string;
    /** The preview's content. Only rendered while it's open; call `close` before opening a menu or leaving the page. */
    renderPreview: (close: () => void) => ReactNode;
    /** The card. */
    children: ReactNode;
}

/** Clicking in the preview leaves keyboard focus where it was, so closing the preview never loses it. */
const keepFocus = (event: MouseEvent) => event.preventDefault();

/**
 * Grows a card into a larger preview when the mouse rests on it. It's an extra for mouse users: touch, keyboard and
 * remotes don't open it, so everything in it must also be reachable another way (the item's page or its menu).
 * It closes when the mouse leaves, on Escape, and when anything scrolls.
 */
const HoverPreview: FC<HoverPreviewProps> = ({ label, renderPreview, children }) => {
    const cardRef = useRef<HTMLDivElement>(null);
    const previewRef = useRef<HTMLDivElement>(null);
    const [ isHovered, setIsHovered ] = useState(false);
    const [ card, setCard ] = useState<Rect | null>(null);

    const close = useCallback(() => {
        setIsHovered(false);
        setCard(null);
    }, []);

    // The preview is a React child of this wrapper, so moving from the card onto it doesn't count as leaving
    const onPointerEnter = useCallback((event: PointerEvent) => {
        if (event.pointerType === 'mouse' && !event.buttons) setIsHovered(true);
    }, []);

    // Pressing the card means a click, a drag or its menu: don't open on top of that
    const onPointerDown = useCallback((event: PointerEvent) => {
        if (cardRef.current?.contains(event.target as Node)) setIsHovered(false);
    }, []);

    const isOpen = card !== null;

    useEffect(() => {
        if (!isHovered || isOpen) return;
        let timer: ReturnType<typeof setTimeout>;
        const wait = () => {
            clearTimeout(timer);
            timer = setTimeout(() => {
                const rect = cardRef.current?.getBoundingClientRect();
                if (rect) setCard({ top: rect.top, left: rect.left, width: rect.width, height: rect.height });
            }, HOVER_DELAY_MS);
        };
        wait();
        // While scrolling, cards pass under the mouse: wait until the page rests
        window.addEventListener('scroll', wait, { capture: true, passive: true });
        return () => {
            clearTimeout(timer);
            window.removeEventListener('scroll', wait, { capture: true });
        };
    }, [ isHovered, isOpen ]);

    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return;
            // Close only the preview, not whatever else listens for Escape
            event.preventDefault();
            event.stopPropagation();
            close();
        };
        window.addEventListener('scroll', close, { capture: true, passive: true });
        window.addEventListener('resize', close);
        window.addEventListener('keydown', onKeyDown, { capture: true });
        return () => {
            window.removeEventListener('scroll', close, { capture: true });
            window.removeEventListener('resize', close);
            window.removeEventListener('keydown', onKeyDown, { capture: true });
        };
    }, [ close, isOpen ]);

    const width = card ? getPreviewWidth(card.width) : 0;

    // The height depends on the content, so place it once it has rendered and before it's painted
    useLayoutEffect(() => {
        const preview = previewRef.current;
        if (!card || !preview) return;
        const { top, left } = getPreviewPosition(
            card,
            { width, height: preview.offsetHeight },
            { width: document.documentElement.clientWidth, height: window.innerHeight }
        );
        preview.style.top = `${top}px`;
        preview.style.left = `${left}px`;
    }, [ card, width ]);

    return (
        <Box
            ref={cardRef}
            onPointerEnter={onPointerEnter}
            onPointerLeave={close}
            onPointerDown={onPointerDown}
        >
            {children}
            {/* Not MUI's Portal: that mounts its content a step later, after the preview has been positioned */}
            {card && createPortal(
                <Box
                    ref={previewRef}
                    role='group'
                    aria-label={label}
                    onMouseDown={keepFocus}
                    sx={{
                        position: 'fixed',
                        width,
                        zIndex: 'drawer',
                        overflow: 'hidden',
                        borderRadius: `${RADIUS.md}px`,
                        bgcolor: 'background.paper',
                        color: 'text.primary',
                        boxShadow: 16,
                        animation: `${grow} ${MOTION.durationBase}ms ${MOTION.easingStandard}`,
                        '@media (prefers-reduced-motion: reduce)': { animation: 'none' }
                    }}
                >
                    {renderPreview(close)}
                </Box>,
                document.body
            )}
        </Box>
    );
};

export default HoverPreview;
