import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useState } from 'react';

import toast from 'components/toast/toast';
import { Sheet } from 'components/ui';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import * as userSettings from 'scripts/settings/userSettings';

import { PIN_KEY, protectPin, setUnlocked } from '../session/pin';
import PinPad from '../session/PinPad';

/** Sets, changes or removes the PIN that's asked for when this profile is opened. */
const PinSection: FC = () => {
    const { user } = useApi();
    const [ hasPin, setHasPin ] = useState(() => Boolean(userSettings.get(PIN_KEY)));
    const [ isOpen, setIsOpen ] = useState(false);
    const [ first, setFirst ] = useState<string>();
    const [ isDifferent, setIsDifferent ] = useState(false);

    const onOpen = useCallback(() => {
        setFirst(undefined);
        setIsDifferent(false);
        setIsOpen(true);
    }, []);
    const onClose = useCallback(() => setIsOpen(false), []);
    const onRemove = useCallback(() => {
        userSettings.set(PIN_KEY, '');
        setHasPin(false);
        toast(globalize.translate('LanternPinRemoved'));
    }, []);

    const onComplete = useCallback((pin: string) => {
        if (first === undefined) {
            setFirst(pin);
            setIsDifferent(false);
        } else if (first === pin) {
            userSettings.set(PIN_KEY, protectPin(pin));
            // They're already in
            setUnlocked(user?.Id);
            setHasPin(true);
            setIsOpen(false);
            toast(globalize.translate('LanternPinSaved'));
        } else {
            setFirst(undefined);
            setIsDifferent(true);
        }
    }, [ first, user ]);

    const step = globalize.translate(first === undefined ? 'LanternPinChoose' : 'LanternPinRepeat');
    return (
        <Box component='section' sx={{ mt: 4 }}>
            <Typography component='h2' variant='h3' sx={{ mb: 1 }}>{globalize.translate('LanternPin')}</Typography>
            <Typography sx={{ color: 'text.secondary', mb: 2 }}>{globalize.translate('LanternPinHelp')}</Typography>
            <Button variant='contained' onClick={onOpen}>{globalize.translate(hasPin ? 'LanternPinChange' : 'LanternPinSet')}</Button>
            {hasPin && <Button color='error' onClick={onRemove} sx={{ ml: 2 }}>{globalize.translate('LanternPinRemove')}</Button>}
            <Sheet open={isOpen} onClose={onClose} title={globalize.translate('LanternPin')}>
                <Typography aria-live='polite' sx={{ textAlign: 'center', mb: 2 }}>
                    {isDifferent && first === undefined ? globalize.translate('LanternPinDifferent') : step}
                </Typography>
                <PinPad label={step} onComplete={onComplete} />
            </Sheet>
        </Box>
    );
};

export default PinSection;
