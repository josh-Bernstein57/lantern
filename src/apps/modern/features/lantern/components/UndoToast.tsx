import Button from '@mui/material/Button';
import Snackbar from '@mui/material/Snackbar';
import React, { type FC, useCallback, useEffect, useRef, useState } from 'react';

import focusManager from 'components/focusManager';
import { useLayoutMode } from 'components/ui';
import globalize from 'lib/globalize';

import { setUndoListener, type UndoMessage } from './undoStore';

const SHOWN_MS = 8000;

/** Shows what was just undone-able. On TV the remote starts on Undo, then goes back to the page's first title. */
const UndoToast: FC = () => {
    const layout = useLayoutMode();
    const isTv = layout === 'tv';
    const [ message, setMessage ] = useState<UndoMessage>();
    const [ isOpen, setIsOpen ] = useState(false);
    const buttonRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        setUndoListener(next => {
            setMessage(next);
            setIsOpen(true);
        });
        return () => setUndoListener(undefined);
    }, []);

    // After the menu that led here has closed and given focus back
    useEffect(() => {
        if (!isTv || !isOpen) return;
        const timer = setTimeout(() => {
            if (buttonRef.current) focusManager.focus(buttonRef.current);
        }, 300);
        return () => clearTimeout(timer);
    }, [ isOpen, isTv, message ]);

    const close = useCallback(() => {
        const hadFocus = buttonRef.current === document.activeElement;
        setIsOpen(false);
        if (hadFocus) {
            const next = document.querySelector<HTMLElement>('main .lantern-card a, main .lantern-card button, main button');
            if (next) focusManager.focus(next);
        }
    }, []);
    const onUndo = useCallback(() => {
        message?.undo();
        close();
    }, [ close, message ]);

    return (
        <Snackbar
            key={message?.text}
            open={isOpen}
            autoHideDuration={SHOWN_MS}
            // Clicking elsewhere doesn't take the way back away
            onClose={(_event, reason) => {
                if (reason !== 'clickaway') close();
            }}
            message={message?.text}
            action={<Button ref={buttonRef} color='inherit' onClick={onUndo} sx={{ fontWeight: 700 }}>{globalize.translate('LanternUndo')}</Button>}
            sx={{ mb: { desktop: 2, mobile: 10, tv: 4 }[layout] }}
        />
    );
};

export default UndoToast;
