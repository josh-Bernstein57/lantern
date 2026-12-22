import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import React, { type FC, type FormEvent, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { useLayoutMode } from 'components/ui';
import globalize from 'lib/globalize';

import { connectToAddress } from './connect';
import SessionCard, { focusSx } from './SessionCard';

/** Connect to a server by its address. */
const AddServerPage: FC = () => {
    const isTv = useLayoutMode() === 'tv';
    const navigate = useNavigate();
    const [ address, setAddress ] = useState('');
    const [ error, setError ] = useState<string>();
    const [ isBusy, setIsBusy ] = useState(false);
    const addressRef = useRef<HTMLInputElement>(null);
    useEffect(() => addressRef.current?.focus(), []);

    const onSubmit = async (event: FormEvent) => {
        event.preventDefault();
        setIsBusy(true);
        setError(undefined);
        const problem = await connectToAddress(address);
        setIsBusy(false);
        if (problem) setError(globalize.translate(problem, 'jellyfin.org'));
    };

    return (
        <SessionCard
            id='lanternAddServerPage'
            title={globalize.translate('HeaderConnectToServer')}
            heading={globalize.translate('HeaderConnectToServer')}
            error={error}
        >
            <Box component='form' onSubmit={event => { void onSubmit(event); }} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <TextField
                    inputRef={addressRef}
                    label={globalize.translate('LabelServerHost')}
                    helperText={globalize.translate('LabelServerHostHelp')}
                    value={address}
                    onChange={event => setAddress(event.target.value)}
                    slotProps={{ htmlInput: { inputMode: 'url' } }}
                    autoCapitalize='off'
                    autoComplete='url'
                    required
                />
                <Button type='submit' variant='contained' size='large' disabled={isBusy} sx={focusSx(isTv)}>
                    {globalize.translate('Connect')}
                </Button>
                <Button size='large' color='inherit' onClick={() => navigate(-1)} sx={focusSx(isTv)}>
                    {globalize.translate('ButtonCancel')}
                </Button>
            </Box>
        </SessionCard>
    );
};

export default AddServerPage;
