import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import React, { type FC, type FocusEvent, type KeyboardEvent, type ReactNode, useCallback, useRef } from 'react';

import globalize from 'lib/globalize';
import { MOTION, RADIUS, TV } from 'themes/lantern/tokens';

import { hasModifier } from '../focus/keys';
import { FOCUS_ITEM_ATTR, useRovingFocus } from '../focus/useRovingFocus';
import type { NavItem } from './types';

export const TV_RAIL_WIDTH = { collapsed: 120, expanded: 360 } as const;

// Collapsed: icons only, but the label stays for screen readers
const visuallyHidden = {
    position: 'absolute',
    width: 1,
    height: 1,
    overflow: 'hidden',
    clip: 'rect(0 0 0 0)'
} as const;

const RailItem: FC<{ item: NavItem; selected: boolean; expanded: boolean }> = ({ item, selected, expanded }) => (
    <li>
        <ButtonBase
            {...{ [FOCUS_ITEM_ATTR]: '' }}
            component='a'
            href={item.href}
            aria-current={selected ? 'page' : undefined}
            sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: expanded ? 'flex-start' : 'center',
                width: '100%',
                minHeight: TV.railItemHeight,
                px: expanded ? 3 : 0,
                borderRadius: `${RADIUS.lg}px`,
                color: selected ? 'text.primary' : 'text.secondary',
                transition: `background-color ${MOTION.durationFast}ms, color ${MOTION.durationFast}ms`,
                '&.Mui-focusVisible': { color: 'text.primary', bgcolor: 'action.focus' },
                '& .MuiSvgIcon-root': { fontSize: '2.25rem' }
            }}
        >
            {item.icon}
            <Typography
                component='span'
                variant='body1'
                noWrap
                sx={{ fontWeight: selected ? 700 : 500, ml: 3, ...(expanded ? {} : visuallyHidden) }}
            >
                {item.label}
            </Typography>
        </ButtonBase>
    </li>
);

interface TvRailProps {
    items: NavItem[];
    secondaryItems: NavItem[];
    selectedId?: string;
    logo?: ReactNode;
    expanded: boolean;
    onFocusChange: (focused: boolean) => void;
}

/**
 * TV navigation: an icon rail that expands over the page while it has focus. Coming into it always lands on the
 * current page, and Right goes back to where you were on the page. It sits in a sticky slot rather than `position: fixed` because focusManager skips elements without
 * an offsetParent, and fixed elements never have one, so a fixed rail couldn't be reached with the D-pad.
 */
const TvRail: FC<TvRailProps> = ({ items, secondaryItems, selectedId, logo, expanded, onFocusChange }) => {
    const selectedIndex = Math.max(0, [ ...items, ...secondaryItems ].findIndex(item => item.id === selectedId));
    const { containerProps } = useRovingFocus<HTMLElement>({
        columns: 1,
        initialIndex: selectedIndex,
        entryIndex: selectedIndex
    });

    // Where focus was on the page before it came into the rail, so leaving goes back there
    const returnTo = useRef<HTMLElement | null>(null);

    const onFocus = useCallback((event: FocusEvent<HTMLElement>) => {
        const from = event.relatedTarget;
        if (from instanceof HTMLElement && !event.currentTarget.contains(from)) returnTo.current = from;
        containerProps.onFocus(event);
        onFocusChange(true);
    }, [ containerProps, onFocusChange ]);

    const onKeyDown = useCallback((event: KeyboardEvent<HTMLElement>) => {
        const isRtl = getComputedStyle(event.currentTarget).direction === 'rtl';
        const leaveKey = isRtl ? 'ArrowLeft' : 'ArrowRight';
        const target = returnTo.current;
        // Back to the card you came from, rather than whatever happens to sit beside the rail
        if (event.key === leaveKey && !hasModifier(event) && target?.isConnected) {
            event.preventDefault();
            target.focus();
            return;
        }
        containerProps.onKeyDown(event);
    }, [ containerProps ]);

    const onBlur = useCallback((event: FocusEvent<HTMLElement>) => {
        if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) {
            onFocusChange(false);
        }
    }, [ onFocusChange ]);

    const list = (navItems: NavItem[]) => (
        <Box component='ul' sx={{ listStyle: 'none', m: 0, p: 0, '& > li + li': { mt: 1 } }}>
            {navItems.map(item => (
                <RailItem key={item.id} item={item} selected={item.id === selectedId} expanded={expanded} />
            ))}
        </Box>
    );

    return (
        <Box sx={{ position: 'sticky', top: 0, flexShrink: 0, width: TV_RAIL_WIDTH.collapsed, height: '100vh', zIndex: 'drawer' }}>
            <Box
                component='nav'
                aria-label={globalize.translate('HeaderNavigation')}
                // On TV the app's scroll manager scrolls the page to centre whatever gets focus. The rail is always
                // on screen, so mark it as scrolling itself; otherwise the page jumps when the remote reaches it.
                data-scroll-mode-x='custom'
                data-scroll-mode-y='custom'
                {...containerProps}
                onKeyDown={onKeyDown}
                onFocus={onFocus}
                onBlur={onBlur}
                sx={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    width: TV_RAIL_WIDTH[expanded ? 'expanded' : 'collapsed'],
                    height: '100%',
                    boxSizing: 'border-box',
                    overflow: 'hidden',
                    px: 1.5,
                    paddingTop: TV.safeAreaY,
                    paddingBottom: TV.safeAreaY,
                    transition: `width ${MOTION.durationBase}ms ${MOTION.easingStandard}`,
                    // Expanded: a dark panel fading into the page, which stays where it is
                    background: (theme) => (expanded ?
                        `linear-gradient(to right, ${theme.vars.palette.background.default} 70%, transparent)` :
                        'transparent')
                }}
            >
                <Box sx={{ display: 'flex', justifyContent: 'center', mb: 3, minHeight: 48 }}>{logo}</Box>
                {list(items)}
                {secondaryItems.length > 0 && <Box sx={{ mt: 'auto', pt: 2 }}>{list(secondaryItems)}</Box>}
            </Box>
        </Box>
    );
};

export default TvRail;
