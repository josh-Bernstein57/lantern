import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useEffect, useState } from 'react';

import globalize from 'lib/globalize';

import { getPinWait, tryPin } from './pin';
import PinPad from './PinPad';

interface PinEntryProps {
    userId: string;
    /** The PIN as stored. */
    stored: string;
    onRight: () => void;
}

/** Asks for a profile's PIN; after several wrong ones, only every half minute. */
const PinEntry: FC<PinEntryProps> = ({ userId, stored, onRight }) => {
    const [ isWrong, setIsWrong ] = useState(false);
    const [ wait, setWait ] = useState(() => getPinWait(userId));

    useEffect(() => {
        if (!wait) return;
        const timer = setTimeout(() => setWait(getPinWait(userId)), 1000);
        return () => clearTimeout(timer);
    }, [ userId, wait ]);

    const onComplete = useCallback((pin: string) => {
        if (tryPin(userId, pin, stored)) {
            onRight();
            return;
        }
        setIsWrong(true);
        setWait(getPinWait(userId));
    }, [ onRight, stored, userId ]);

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
