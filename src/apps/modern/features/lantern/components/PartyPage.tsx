import GroupsRounded from '@mui/icons-material/GroupsRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { useJoinSyncPlayGroup } from 'apps/modern/features/syncPlay/hooks/api/useJoinSyncPlayGroup';
import { useSyncPlayGroups } from 'apps/modern/features/syncPlay/hooks/api/useSyncPlayGroups';
import focusManager from 'components/focusManager';
import Page from 'components/Page';
import { useLayoutMode } from 'components/ui';
import globalize from 'lib/globalize';

/**
 * Where an invitation link to a watch party leads: who's in it, and a button to join. The button is also what lets
 * the browser start the film with sound when the others are already watching.
 */
const PartyPage: FC = () => {
    const isTv = useLayoutMode() === 'tv';
    const [ searchParams ] = useSearchParams();
    const navigate = useNavigate();
    const id = searchParams.get('id');
    const { data: groups, isPending, isError } = useSyncPlayGroups();
    const { mutate, isPending: isJoining, isError: hasFailed } = useJoinSyncPlayGroup();
    const group = groups?.find(candidate => String(candidate.GroupId) === id);
    const joinRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        if (isTv && group && joinRef.current) focusManager.focus(joinRef.current);
    }, [ group, isTv ]);

    const onJoin = useCallback(() => {
        mutate({ joinGroupRequestDto: { GroupId: id! } }, { onSuccess: () => navigate('/home', { replace: true }) });
    }, [ id, mutate, navigate ]);

    let body;
    if (isPending) {
        body = <CircularProgress aria-label={globalize.translate('Loading')} />;
    } else if (!group || isError) {
        body = (
            <>
                <Typography component='h1' variant='h3' sx={{ fontWeight: 700, mb: '8px' }}>{globalize.translate('LanternPartyOver')}</Typography>
                <Typography sx={{ color: 'text.secondary', mb: '24px' }}>{globalize.translate('LanternPartyOverHelp')}</Typography>
                <Button variant='contained' href='#/home'>{globalize.translate('Home')}</Button>
            </>
        );
    } else {
        body = (
            <>
                <Typography component='h1' variant='h3' sx={{ fontWeight: 700, mb: '8px' }}>{group.GroupName}</Typography>
                <Typography sx={{ color: 'text.secondary', mb: '24px' }}>{group.Participants?.join(', ')}</Typography>
                {hasFailed && <Typography role='alert' sx={{ color: 'error.main', mb: '16px' }}>{globalize.translate('LanternPartyFailed')}</Typography>}
                <Button ref={joinRef} variant='contained' size='large' disabled={isJoining} onClick={onJoin}>{globalize.translate('LanternPartyJoin')}</Button>
            </>
        );
    }

    return (
        <Page id='lanternPartyPage' title={globalize.translate('LanternPartyJoin')}>
            <Box sx={{ minHeight: '70vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', px: '24px' }}>
                <GroupsRounded aria-hidden sx={{ fontSize: 72, color: 'primary.main', mb: '16px' }} />
                {body}
            </Box>
        </Page>
    );
};

export default PartyPage;
