import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useEffect, useState } from 'react';

import globalize from 'lib/globalize';

import { getPinWait, tryPin } from './pin';
import PinPad from './PinPad';

interface PinEntryProps {
    userId: string;
    /** Checks a PIN and goes on when it's right; else gives how many seconds to wait before the next try. */
    onTry: (pin: string) => Promise<number | undefined>;
}

/** Checks PINs on this device, against the one stored with the profile. */
export const tryStored = (userId: string, stored: string, onRight: () => void) => (pin: string) => {
    if (!tryPin(userId, pin, stored)) return Promise.resolve(getPinWait(userId));
    onRight();
    return Promise.resolve(undefined);
};

/** Asks for a profile's PIN; after several wrong ones, there's a wait. */
const PinEntry: FC<PinEntryProps> = ({ userId, onTry }) => {
    const [ isWrong, setIsWrong ] = useState(false);
    const [ wait, setWait ] = useState(() => getPinWait(userId));

    useEffect(() => {
        if (!wait) return;
        const timer = setTimeout(() => setWait(wait - 1), 1000);
        return () => clearTimeout(timer);
    }, [ wait ]);

    const onComplete = useCallback((pin: string) => {
        void onTry(pin).then(seconds => {
            if (seconds === undefined) return;
            setIsWrong(true);
            setWait(seconds);
        });
    }, [ onTry ]);

    let message = '';
    if (wait) message = globalize.translate('LanternPinWait', wait);
    else if (isWrong) message = globalize.translate('LanternPinWrong');

    return (
        <>
            <Typography role='alert' sx={{ textAlign: 'center', color: 'error.light', minHeight: '1.5em', mb: 1 }}>{message}</Typography>
            <PinPad label={globalize.translate('LanternPin')} isDisabled={wait > 0} onComplete={onComplete} />
        </>
    );
};

export default PinEntry;
