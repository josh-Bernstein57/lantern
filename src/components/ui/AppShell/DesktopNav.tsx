import ArrowDropDownRounded from '@mui/icons-material/ArrowDropDownRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import { type Theme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import React, { type FC, type MouseEvent, useCallback, useId, useState } from 'react';

import globalize from 'lib/globalize';
import { MOTION } from 'themes/lantern/tokens';

import { FOCUS_ITEM_ATTR, useRovingFocus } from '../focus/useRovingFocus';
import type { NavItem } from './types';

interface DesktopNavProps {
    items: NavItem[];
    selectedId?: string;
}

/** On narrower desktop windows the links fold into one "Browse" menu. */
const BrowseMenu: FC<DesktopNavProps> = ({ items, selectedId }) => {
    const [ anchor, setAnchor ] = useState<HTMLElement | null>(null);
    const menuId = useId();
    const open = useCallback((event: MouseEvent<HTMLElement>) => setAnchor(event.currentTarget), []);
    const close = useCallback(() => setAnchor(null), []);
    const current = items.find(item => item.id === selectedId);

    return (
        <>
            <Button
                variant='text'
                color='inherit'
                endIcon={<ArrowDropDownRounded />}
                aria-haspopup='menu'
                aria-expanded={Boolean(anchor)}
                aria-controls={anchor ? menuId : undefined}
                onClick={open}
            >
                {current?.label ?? globalize.translate('LanternBrowse')}
            </Button>
            <Menu id={menuId} anchorEl={anchor} open={Boolean(anchor)} onClose={close}>
                {items.map(item => (
                    <MenuItem
                        key={item.id}
                        component='a'
                        href={item.href}
                        selected={item.id === selectedId}
                        aria-current={item.id === selectedId ? 'page' : undefined}
                        onClick={close}
                    >
                        {item.label}
                    </MenuItem>
                ))}
            </Menu>
        </>
    );
};

/** Text links across the top bar, the current page in bold. Arrow keys move between them. */
const DesktopNav: FC<DesktopNavProps> = ({ items, selectedId }) => {
    const isCompact = useMediaQuery((theme: Theme) => theme.breakpoints.down('lg'));
    const selectedIndex = Math.max(0, items.findIndex(item => item.id === selectedId));
    const { containerProps } = useRovingFocus<HTMLElement>({ initialIndex: selectedIndex, rememberLast: false });

    return (
        <Box
            component='nav'
            aria-label={globalize.translate('HeaderNavigation')}
            {...(isCompact ? {} : containerProps)}
            sx={{ display: 'flex', alignItems: 'center', minWidth: 0 }}
        >
            {isCompact ? <BrowseMenu items={items} selectedId={selectedId} /> : (
                <Box component='ul' sx={{ display: 'flex', alignItems: 'center', listStyle: 'none', m: 0, p: 0 }}>
                    {items.map(item => {
                        const selected = item.id === selectedId;
                        return (
                            <li key={item.id}>
                                <ButtonBase
                                    {...{ [FOCUS_ITEM_ATTR]: '' }}
                                    component='a'
                                    href={item.href}
                                    aria-current={selected ? 'page' : undefined}
                                    sx={{
                                        px: 1.5,
                                        py: 1,
                                        borderRadius: 1,
                                        typography: 'body2',
                                        fontWeight: selected ? 700 : 500,
                                        color: selected ? 'text.primary' : 'text.secondary',
                                        whiteSpace: 'nowrap',
                                        transition: `color ${MOTION.durationFast}ms`,
                                        '&:hover': { color: 'text.primary' }
                                    }}
                                >
                                    {item.label}
                                </ButtonBase>
                            </li>
                        );
                    })}
                </Box>
            )}
        </Box>
    );
};

export default DesktopNav;
