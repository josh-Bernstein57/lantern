import { ForgotPasswordAction } from '@jellyfin/sdk/lib/generated-client/models/forgot-password-action';
import { getAuthenticationApi } from '@jellyfin/sdk/lib/utils/api/authentication-api';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { type FC, type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { useLayoutMode } from 'components/ui';
import globalize from 'lib/globalize';
import { ServerConnections } from 'lib/jellyfin-apiclient';
import shell from 'scripts/shell';
import { isValidUrl } from 'utils/url';

import SessionCard, { focusSx } from './SessionCard';

const getApi = () => {
    const api = ServerConnections.getApi();
    if (!api) throw new Error('No server to ask');
    return getAuthenticationApi(api);
};

/** Asks the server to reset a password. Returns what to tell the person, and whether a PIN comes next. */
async function askForReset(name: string): Promise<{ lines: string[]; needsPin?: boolean }> {
    const { data } = await getApi().forgotPassword({ forgotPasswordDto: { EnteredUsername: name } });
    if (data.Action === ForgotPasswordAction.InNetworkRequired) return { lines: [ globalize.translate('MessageForgotPasswordInNetworkRequired') ] };
    if (data.Action !== ForgotPasswordAction.PinCode) return { lines: [ globalize.translate('MessageContactAdminToResetPassword') ] };
    if (data.PinFile && isValidUrl(data.PinFile)) {
        shell.openUrl(data.PinFile);
        return { lines: [ globalize.translate('MessageForgotPasswordRedirect') ] };
    }
    return { lines: [ globalize.translate('MessageForgotPasswordFileCreated'), data.PinFile ?? '' ], needsPin: true };
}

async function submitPin(pin: string): Promise<{ lines: string[]; isDone: boolean }> {
    const invalid = { lines: [ globalize.translate('MessageInvalidForgotPasswordPin') ], isDone: false };
    try {
        const { data } = await getApi().forgotPasswordPin({ forgotPasswordPinDto: { Pin: pin } });
        if (!data.Success) return invalid;
        return { lines: [ globalize.translate('MessagePasswordResetForUsers'), ...(data.UsersReset ?? []) ], isDone: true };
    } catch (err) {
        // What the server answers when no reset is waiting for a PIN
        if ((err as { response?: { status?: number } }).response?.status === 404) return invalid;
        throw err;
    }
}

const Message: FC<{ lines: string[] }> = ({ lines }) => (
    <Box role='status' sx={{ textAlign: 'center', mb: 3 }}>
        {lines.filter(Boolean).map(line => <Typography key={line} sx={{ mb: 1, overflowWrap: 'anywhere' }}>{line}</Typography>)}
    </Box>
);

/**
 * Reset a password: the name, then (when the server wrote one to a file) the PIN from it, in one place. `startsAtPin`
 * is for the address people get to by themselves with a PIN in hand.
 */
const ForgotPasswordPage: FC<{ startsAtPin?: boolean }> = ({ startsAtPin = false }) => {
    const isTv = useLayoutMode() === 'tv';
    const navigate = useNavigate();
    const [ step, setStep ] = useState<'name' | 'pin' | 'done'>(startsAtPin ? 'pin' : 'name');
    const [ value, setValue ] = useState('');
    const [ lines, setLines ] = useState<string[]>([]);
    const [ error, setError ] = useState<string>();
    const [ isBusy, setIsBusy ] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);
    const doneRef = useRef<HTMLButtonElement>(null);
    useEffect(() => (step === 'done' ? doneRef : inputRef).current?.focus(), [ step ]);

    const onSubmit = async (event: FormEvent) => {
        event.preventDefault();
        setIsBusy(true);
        setError(undefined);
        try {
            if (step === 'name') {
                const result = await askForReset(value);
                setLines(result.lines);
                setStep(result.needsPin ? 'pin' : 'done');
                setValue('');
            } else {
                const result = await submitPin(value);
                if (result.isDone) {
                    setLines(result.lines);
                    setStep('done');
                } else {
                    setError(result.lines[0]);
                }
            }
        } catch (err) {
            console.error('[Lantern sign-in] password reset failed', err);
            setError(globalize.translate('MessageUnableToConnectToServer'));
        } finally {
            setIsBusy(false);
        }
    };

    let body: ReactNode;
    if (step === 'done') {
        body = (
            <Button ref={doneRef} fullWidth variant='contained' size='large' onClick={() => navigate('/login')} sx={focusSx(isTv)}>
                {globalize.translate('ButtonSignIn')}
            </Button>
        );
    } else {
        body = (
            <Box component='form' onSubmit={event => { void onSubmit(event); }} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <TextField
                    key={step}
                    inputRef={inputRef}
                    label={globalize.translate(step === 'name' ? 'LabelUser' : 'LabelPasswordRecoveryPinCode')}
                    helperText={step === 'name' ? globalize.translate('LabelForgotPasswordUsernameHelp') : undefined}
                    value={value}
                    onChange={event => setValue(event.target.value)}
                    autoCapitalize='off'
                    autoComplete={step === 'name' ? 'username' : 'one-time-code'}
                    required={step === 'pin'}
                />
                <Button type='submit' variant='contained' size='large' disabled={isBusy} sx={focusSx(isTv)}>
                    {globalize.translate('ButtonSubmit')}
                </Button>
                <Button size='large' color='inherit' onClick={() => navigate('/login')} sx={focusSx(isTv)}>
                    {globalize.translate('ButtonCancel')}
                </Button>
            </Box>
        );
    }

    return (
        <SessionCard
            id='lanternForgotPasswordPage'
            title={globalize.translate('HeaderPasswordReset')}
            heading={globalize.translate('HeaderPasswordReset')}
            error={error}
        >
            {lines.length > 0 && <Message lines={lines} />}
            {body}
        </SessionCard>
    );
};

export default ForgotPasswordPage;
