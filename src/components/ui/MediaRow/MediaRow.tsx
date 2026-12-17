import ChevronLeftRounded from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import useResizeObserver from '@react-hook/resize-observer';
import React, { Children, type FC, type ReactNode, useCallback, useId, useLayoutEffect, useState } from 'react';
import ResizeObserver from 'resize-observer-polyfill';

import globalize from 'lib/globalize';
import { TV } from 'themes/lantern/tokens';

import { scrollItemIntoView } from '../focus/scrollIntoView';
import { useRovingFocus } from '../focus/useRovingFocus';
import { useLayoutMode } from '../layout/useLayoutMode';
import { CARD_GAP, CARD_WIDTH, type CardShape } from '../MediaCard/cardSizes';

export interface MediaRowProps {
    title: string;
    /** Shows a "See all" link to the full list. */
    seeAllHref?: string;
    /** Shape of the cards inside, which sets their width. */
    shape?: CardShape;
    /**
     * Space before the first card and after the last, so the row lines up with the page content while still
     * scrolling edge to edge. Default 0, or the title-safe margin on TV.
     */
    gutter?: number | string;
    /** The cards: usually `MediaCard`s. */
    children: ReactNode;
}

/**
 * A titled, horizontally scrolling shelf of cards ("Continue watching", "Recently added").
 * Arrow keys / D-pad move along the row; Up/Down are left to the page, and coming back to the row returns to the
 * card that was focused last. On TV the focused card stays at the start of the row.
 */
const MediaRow: FC<MediaRowProps> = ({ title, seeAllHref, shape = 'portrait', gutter, children }) => {
    const layout = useLayoutMode();
    const titleId = useId();
    const isTv = layout === 'tv';
    const gap = CARD_GAP[layout];
    const edge = gutter ?? (isTv ? TV.safeAreaX : 0);
    // Each card carries half the gap on both sides (flex `gap` needs newer browsers than TVs have),
    // so the list's own padding is the edge minus that half gap
    const edgeCss = typeof edge === 'number' ? edge + 'px' : edge;
    const listEdge = `calc(${edgeCss} - ${gap / 2}px)`;
    const [ canScroll, setCanScroll ] = useState({ back: false, forward: false });
    // Row titles stay modest so the artwork leads; TV needs 32px+ to read from the sofa
    const titleVariant = ({ desktop: 'h3', mobile: 'h4', tv: 'h2' } as const)[layout];

    const onItemFocus = useCallback((item: HTMLElement) => {
        scrollItemIntoView(item.closest('li') ?? item, isTv ? 'start' : 'nearest');
    }, [ isTv ]);

    const { ref, containerProps } = useRovingFocus<HTMLUListElement>({ onItemFocus });

    const updateCanScroll = useCallback(() => {
        const scroller = ref.current;
        if (!scroller) return;
        // scrollLeft is negative in right-to-left layouts
        const position = Math.abs(scroller.scrollLeft);
        setCanScroll({
            back: position > 1,
            forward: position + scroller.clientWidth < scroller.scrollWidth - 1
        });
    }, [ ref ]);

    // Re-check when cards are added or removed, and when the row is resized
    useLayoutEffect(updateCanScroll, [ updateCanScroll, children ]);
    useResizeObserver(ref, updateCanScroll, { polyfill: ResizeObserver });

    const scrollByPage = useCallback((direction: 1 | -1) => {
        const scroller = ref.current;
        if (!scroller) return;
        const isRtl = getComputedStyle(scroller).direction === 'rtl';
        scroller.scrollBy({
            left: direction * (isRtl ? -1 : 1) * scroller.clientWidth * 0.8,
            behavior: 'smooth'
        });
    }, [ ref ]);
    const scrollBack = useCallback(() => scrollByPage(-1), [ scrollByPage ]);
    const scrollForward = useCallback(() => scrollByPage(1), [ scrollByPage ]);

    return (
        <Box component='section' aria-labelledby={titleId} sx={{ py: isTv ? 2 : 1 }}>
            <Box
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    minHeight: 40,
                    // A string: MUI reads a bare number here as spacing units, not px
                    paddingLeft: edgeCss,
                    paddingRight: edgeCss,
                    mb: isTv ? 1 : 0.5
                }}
            >
                <Typography id={titleId} variant={titleVariant} component='h2' noWrap sx={{ flexGrow: 1, minWidth: 0, fontWeight: 700 }}>
                    {title}
                </Typography>
                {seeAllHref && (
                    <Button variant='text' size='small' href={seeAllHref} sx={{ flexShrink: 0 }}>
                        {globalize.translate('LanternSeeAll')}
                    </Button>
                )}
                {layout === 'desktop' && (canScroll.back || canScroll.forward) && (
                    <Box sx={{ display: 'flex', flexShrink: 0, ml: 1 }}>
                        <IconButton
                            aria-label={globalize.translate('Previous')}
                            disabled={!canScroll.back}
                            onClick={scrollBack}
                            size='small'
                        >
                            <ChevronLeftRounded sx={{ '[dir="rtl"] &': { transform: 'scaleX(-1)' } }} />
                        </IconButton>
                        <IconButton
                            aria-label={globalize.translate('Next')}
                            disabled={!canScroll.forward}
                            onClick={scrollForward}
                            size='small'
                        >
                            <ChevronRightRounded sx={{ '[dir="rtl"] &': { transform: 'scaleX(-1)' } }} />
                        </IconButton>
                    </Box>
                )}
            </Box>
            <Box
                component='ul'
                {...containerProps}
                onScroll={updateCanScroll}
                sx={{
                    display: 'flex',
                    position: 'relative',
                    m: 0,
                    listStyle: 'none',
                    overflowX: 'auto',
                    overflowY: 'hidden',
                    // Room for the focused card to scale up and show its ring without being clipped
                    paddingTop: isTv ? 3 : 1.5,
                    paddingBottom: isTv ? 3 : 1.5,
                    marginTop: isTv ? -3 : -1.5,
                    marginBottom: isTv ? -3 : -1.5,
                    paddingLeft: listEdge,
                    paddingRight: listEdge,
                    scrollPaddingLeft: listEdge,
                    scrollPaddingRight: listEdge,
                    scrollSnapType: isTv ? 'none' : 'x proximity',
                    WebkitOverflowScrolling: 'touch',
                    // Desktop pages with the ‹ › buttons; touch and remotes don't need a scrollbar
                    scrollbarWidth: 'none',
                    '&::-webkit-scrollbar': { display: 'none' }
                }}
            >
                {Children.map(children, child => child && (
                    <Box
                        component='li'
                        sx={{
                            flex: `0 0 ${CARD_WIDTH[layout][shape] + gap}px`,
                            // Without this, a long title would widen its card
                            minWidth: 0,
                            paddingLeft: `${gap / 2}px`,
                            paddingRight: `${gap / 2}px`,
                            boxSizing: 'border-box',
                            scrollSnapAlign: 'start'
                        }}
                    >
                        {child}
                    </Box>
                ))}
            </Box>
        </Box>
    );
};

export default MediaRow;
