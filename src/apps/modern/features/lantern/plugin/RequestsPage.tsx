import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import React, { type FC, useCallback, useState } from 'react';

import Page from 'components/Page';
import { MediaGrid, useLayoutMode } from 'components/ui';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import { TV } from 'themes/lantern/tokens';

import { PAGE_GUTTER } from '../components/Billboard';
import TvFirstFocus from '../components/TvFirstFocus';
import { getOwnRequests, getStatus, type RequestTitle } from './api';
import RequestCard from './RequestCard';
import RequestSheet from './RequestSheet';
import { REQUESTS_KEY } from './usePlugin';

/** What someone has requested and how far it is. */
const RequestsPage: FC = () => {
    const { api, user } = useApi();
    const layout = useLayoutMode();
    const isTv = layout === 'tv';
    const [ picked, setPicked ] = useState<RequestTitle>();
    const onClose = useCallback(() => setPicked(undefined), []);
    const { data, isPending, error } = useQuery({
        queryKey: [ 'User', user?.Id, REQUESTS_KEY, 'own' ],
        queryFn: ({ signal }) => getOwnRequests(api!, signal),
        enabled: !!api && !!user,
        retry: false
    });
    const title = globalize.translate('LanternMyRequests');

    let body;
    if (isPending) {
        body = <CircularProgress aria-label={globalize.translate('Loading')} />;
    } else if (error) {
        body = <Typography role='alert'>{globalize.translate(getStatus(error) === 403 ? 'LanternRequestNoAccount' : 'LanternRequestFailed')}</Typography>;
    } else if (!data.length) {
        body = <Typography sx={{ color: 'text.secondary' }}>{globalize.translate('LanternNoRequests')}</Typography>;
    } else {
        body = (
            <TvFirstFocus pageKey='requests'>
                <MediaGrid aria-label={title} shape='portrait'>
                    {data.map(entry => <RequestCard key={`${entry.Type}${entry.Id}`} title={entry} onOpen={setPicked} />)}
                </MediaGrid>
            </TvFirstFocus>
        );
    }

    return (
        <Page id='requestsPage' title={title}>
            <Box sx={{ px: isTv ? `${TV.safeAreaX}px` : PAGE_GUTTER[layout], pt: isTv ? `${TV.safeAreaY}px` : '24px', pb: '48px' }}>
                <Typography component='h1' variant='h3' sx={{ fontWeight: 700, mb: '24px' }}>{title}</Typography>
                {body}
            </Box>
            {picked && <RequestSheet title={picked} onClose={onClose} />}
        </Page>
    );
};

export default RequestsPage;
