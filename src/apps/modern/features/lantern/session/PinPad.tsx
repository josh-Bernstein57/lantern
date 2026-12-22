import BackspaceRounded from '@mui/icons-material/BackspaceRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import React, { type FC, useCallback, useEffect, useRef, useState } from 'react';

import focusManager from 'components/focusManager';
import { useLayoutMode } from 'components/ui';
import globalize from 'lib/globalize';

import { PIN_LENGTH } from './pin';
import { focusSx } from './SessionCard';

const KEYS = [ '1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'back' ];

interface PinPadProps {
    label: string;
    isDisabled?: boolean;
    onComplete: (pin: string) => void;
}

/** Four dots and a number pad: for a remote, a finger, a mouse or the number keys. Starts over after every PIN. */
const PinPad: FC<PinPadProps> = ({ label, isDisabled = false, onComplete }) => {
    const isTv = useLayoutMode() === 'tv';
    const [ pin, setPin ] = useState('');
    const firstRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        if (isTv && firstRef.current && !isDisabled) focusManager.focus(firstRef.current);
    }, [ isDisabled, isTv ]);

    const press = useCallback((key: string) => {
        if (isDisabled) return;
        setPin(current => (key === 'back' ? current.slice(0, -1) : (current + key).slice(0, PIN_LENGTH)));
    }, [ isDisabled ]);

    useEffect(() => {
        if (pin.length < PIN_LENGTH) return;
        // The last dot fills in before the check, which takes a moment on a TV
        const timer = setTimeout(() => {
            setPin('');
            onComplete(pin);
        }, 120);
        return () => clearTimeout(timer);
    }, [ onComplete, pin ]);

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.ctrlKey || event.metaKey || event.altKey) return;
            if (/^\d$/.test(event.key)) press(event.key);
            else if (event.key === 'Backspace') press('back');
            else return;
            event.preventDefault();
            event.stopPropagation();
        };
        // Before the app's own shortcuts: number keys seek
        window.addEventListener('keydown', onKeyDown, true);
        return () => window.removeEventListener('keydown', onKeyDown, true);
    }, [ press ]);

    const size = isTv ? 88 : 64;
    return (
        <Box role='group' aria-label={label} sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <Box role='status' aria-label={globalize.translate('LanternPinDigits', pin.length, PIN_LENGTH)} sx={{ display: 'flex', mb: 3 }}>
                {Array.from({ length: PIN_LENGTH }, (_, index) => (
                    <Box
                        key={index}
                        sx={{ width: 18, height: 18, mx: 1, borderRadius: '50%', border: '2px solid', borderColor: 'text.primary', bgcolor: index < pin.length ? 'text.primary' : 'transparent' }}
                    />
                ))}
            </Box>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', width: (size + 16) * 3 }}>
                {KEYS.map(key => (key ? (
                    <Button
                        key={key}
                        ref={key === '1' ? firstRef : undefined}
                        color='inherit'
                        disabled={isDisabled}
                        aria-label={key === 'back' ? globalize.translate('LanternPinDelete') : key}
                        onClick={() => press(key)}
                        sx={{ width: size, height: size, minWidth: 0, m: 1, borderRadius: '50%', fontSize: isTv ? '2rem' : '1.5rem', bgcolor: 'action.hover', ...focusSx(isTv) }}
                    >
                        {key === 'back' ? <BackspaceRounded /> : key}
                    </Button>
                ) : <Box key='space' sx={{ width: size, m: 1 }} />))}
            </Box>
        </Box>
    );
};

export default PinPad;
