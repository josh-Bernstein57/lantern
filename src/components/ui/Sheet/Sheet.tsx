import CloseRounded from '@mui/icons-material/CloseRounded';
import Box from '@mui/material/Box';
import Dialog from '@mui/material/Dialog';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import React, { type FC, type KeyboardEvent, type ReactNode, useCallback, useId } from 'react';

import globalize from 'lib/globalize';
import { RADIUS, TV } from 'themes/lantern/tokens';

import { isBackKey } from '../focus/keys';
import { useLayoutMode } from '../layout/useLayoutMode';

export interface SheetProps {
    open: boolean;
    onClose: () => void;
    title: string;
    /** Buttons along the bottom, such as Cancel / Save. */
    actions?: ReactNode;
    children: ReactNode;
}

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex="0"]';

/**
 * A panel for options, track pickers and filters. Desktop: a centred dialog. Mobile: a sheet from the bottom.
 * TV: a panel from the right edge that focuses its first control on open; the remote's Back button closes it.
 */
const Sheet: FC<SheetProps> = ({ open, onClose, title, actions, children }) => {
    const layout = useLayoutMode();
    const titleId = useId();
    const isTv = layout === 'tv';

    const onKeyDown = useCallback((event: KeyboardEvent) => {
        // Escape is already handled by MUI; the remote's Back key isn't
        if (isBackKey(event)) {
            event.preventDefault();
            event.stopPropagation();
            onClose();
        }
    }, [ onClose ]);

    // The content mounts each time the sheet opens. On TV, focus its first control once MUI's focus trap has
    // focused the panel itself (the trap runs in an effect, so wait a tick).
    const contentRef = useCallback((content: HTMLDivElement | null) => {
        if (!isTv || !content) return;
        setTimeout(() => {
            content.querySelector<HTMLElement>(FOCUSABLE)?.focus();
        }, 0);
    }, [ isTv ]);

    const header = (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: isTv ? 0 : 3, pt: isTv ? 0 : 2, pb: 1 }}>
            <Typography id={titleId} variant='h3' component='h2' sx={{ flexGrow: 1 }}>
                {title}
            </Typography>
            {!isTv && (
                <IconButton aria-label={globalize.translate('ButtonClose')} onClick={onClose} edge='end'>
                    <CloseRounded />
                </IconButton>
            )}
        </Box>
    );

    const body = (
        <>
            {header}
            <Box ref={contentRef} sx={{ px: isTv ? 0 : 3, py: 1, overflowY: 'auto', flexGrow: 1 }}>
                {children}
            </Box>
            {actions && (
                <Box sx={{ display: 'flex', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 1, px: isTv ? 0 : 3, py: 2 }}>
                    {actions}
                </Box>
            )}
        </>
    );

    if (layout === 'desktop') {
        return (
            <Dialog
                open={open}
                onClose={onClose}
                onKeyDown={onKeyDown}
                aria-labelledby={titleId}
                fullWidth
                maxWidth='sm'
            >
                {body}
            </Dialog>
        );
    }

    return (
        <Drawer
            open={open}
            onClose={onClose}
            onKeyDown={onKeyDown}
            anchor={isTv ? 'right' : 'bottom'}
            slotProps={{
                paper: {
                    role: 'dialog',
                    'aria-modal': true,
                    'aria-labelledby': titleId,
                    sx: isTv ? {
                        width: 560,
                        maxWidth: '40vw',
                        // Full height with the padding, so that the actions stay on the screen
                        boxSizing: 'border-box',
                        paddingTop: TV.safeAreaY,
                        paddingBottom: TV.safeAreaY,
                        paddingLeft: 6,
                        paddingRight: TV.safeAreaX
                    } : {
                        maxHeight: '85vh',
                        borderTopLeftRadius: RADIUS.lg,
                        borderTopRightRadius: RADIUS.lg,
                        paddingBottom: 'env(safe-area-inset-bottom)'
                    }
                }
            }}
        >
            {!isTv && (
                // Drag handle: decoration only, the sheet closes by tapping outside or the close button
                <Box
                    aria-hidden
                    sx={{ width: 36, height: 4, borderRadius: 2, bgcolor: 'text.disabled', mx: 'auto', mt: 1 }}
                />
            )}
            {body}
        </Drawer>
    );
};

export default Sheet;
