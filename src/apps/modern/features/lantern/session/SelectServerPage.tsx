import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import DnsRounded from '@mui/icons-material/DnsRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useEffect, useRef, useState } from 'react';

import confirm from 'components/confirm/confirm';
import focusManager from 'components/focusManager';
import { useLayoutMode } from 'components/ui';
import globalize from 'lib/globalize';
import Dashboard from 'utils/dashboard';

import { connectToServer, forgetServer, getServers, type KnownServer } from './connect';
import SessionCard, { focusSx } from './SessionCard';

/** The servers this app knows: pick one to connect, or forget it. */
const SelectServerPage: FC = () => {
    const isTv = useLayoutMode() === 'tv';
    const [ servers, setServers ] = useState<KnownServer[]>();
    const [ error, setError ] = useState<string>();
    const [ isBusy, setIsBusy ] = useState(false);
    const listRef = useRef<HTMLUListElement>(null);

    const load = useCallback(() => {
        getServers().then(setServers, (err: unknown) => {
            console.error('[Lantern sign-in] could not list the servers', err);
            setServers([]);
        });
    }, []);
    useEffect(load, [ load ]);

    useEffect(() => {
        const first = isTv && servers?.length ? listRef.current?.querySelector('button') : undefined;
        if (first) focusManager.focus(first);
    }, [ isTv, servers ]);

    const onConnect = async (server: KnownServer) => {
        setIsBusy(true);
        setError(undefined);
        const problem = await connectToServer(server);
        setIsBusy(false);
        if (problem) setError(globalize.translate(problem, 'jellyfin.org'));
    };

    const onForget = (server: KnownServer) => {
        confirm({
            title: globalize.translate('DeleteName', server.Name),
            text: globalize.translate('DeleteServerConfirmation'),
            confirmText: globalize.translate('Delete'),
            primary: 'delete'
        }).then(() => forgetServer(server)).then(load, () => { /* kept */ });
    };

    return (
        <SessionCard
            id='lanternSelectServerPage'
            title={globalize.translate('SelectServer')}
            heading={globalize.translate('SelectServer')}
            error={error}
        >
            {servers?.length === 0 && (
                <Typography sx={{ textAlign: 'center', color: 'text.secondary', mb: 3 }}>{globalize.translate('MessageNoServersAvailable')}</Typography>
            )}
            <Box component='ul' ref={listRef} sx={{ listStyle: 'none', m: 0, p: 0 }}>
                {servers?.map(server => (
                    <Box component='li' key={server.Id} sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                        <ButtonBase
                            disabled={isBusy}
                            onClick={() => { void onConnect(server); }}
                            sx={{ flexGrow: 1, minWidth: 0, justifyContent: 'flex-start', textAlign: 'left', p: 2, borderRadius: '8px', bgcolor: 'rgba(255, 255, 255, 0.08)', ...focusSx(isTv) }}
                        >
                            <DnsRounded sx={{ mr: 2, opacity: 0.7 }} />
                            <Box sx={{ minWidth: 0 }}>
                                <Typography noWrap sx={{ fontWeight: 600 }}>{server.Name}</Typography>
                                <Typography noWrap sx={{ color: 'text.secondary', fontSize: '0.875rem' }}>{server.ManualAddress || server.LocalAddress}</Typography>
                            </Box>
                        </ButtonBase>
                        <IconButton
                            color='inherit'
                            aria-label={globalize.translate('DeleteName', server.Name)}
                            onClick={() => onForget(server)}
                            sx={{ ml: 1, ...focusSx(isTv) }}
                        >
                            <DeleteOutlineRounded />
                        </IconButton>
                    </Box>
                ))}
            </Box>
            <Button fullWidth variant='outlined' color='inherit' size='large' onClick={() => { void Dashboard.navigate('addserver'); }} sx={{ mt: 2, ...focusSx(isTv) }}>
                {globalize.translate('ButtonAddServer')}
            </Button>
        </SessionCard>
    );
};

export default SelectServerPage;
