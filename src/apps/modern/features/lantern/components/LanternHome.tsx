import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import React, { useEffect, useMemo } from 'react';

import { clearBackdrop } from 'components/backdrop/backdrop';
import Page from 'components/Page';
import { useLayoutMode } from 'components/ui';
import { useUserViews } from 'hooks/api/useUserViews';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import * as userSettings from 'scripts/settings/userSettings';

import { useBillboardItem } from '../hooks/useHomeQueries';
import { useRefreshHome } from '../hooks/useRefreshHome';
import { getLanternSections } from '../utils/homeSections';
import { isWatchRowsJoined } from '../utils/preferences';
import Billboard from './Billboard';
import HomeRows from './HomeRows';

/** How far the first row rises over the bottom of the billboard. */
const ROWS_OVERLAP = { desktop: '-6vw', mobile: '-24px', tv: '-8vh' } as const;

const NoLibraries = () => {
    const { user } = useApi();
    return (
        <Box sx={{ textAlign: 'center', py: 8, px: 2 }}>
            <Typography variant='h2' component='h1' sx={{ mb: 2 }}>
                {globalize.translate('MessageNothingHere')}
            </Typography>
            {user?.Policy?.IsAdministrator ? (
                <Button variant='contained' href='#/dashboard/libraries'>
                    {globalize.translate('ButtonAddMediaLibrary')}
                </Button>
            ) : (
                <Typography>{globalize.translate('AskAdminToCreateLibrary')}</Typography>
            )}
        </Box>
    );
};

/**
 * Lantern's Home: a featured title, then rows of what to watch next, the user's list and what's new in each
 * library. The rows follow the order set in Settings → Home.
 */
const LanternHome = () => {
    const layout = useLayoutMode();
    const { data: views, isPending: isViewsPending } = useUserViews();
    const { data: billboardItem, isPending: isBillboardPending } = useBillboardItem();
    const onChanged = useRefreshHome();
    const sections = useMemo(() => getLanternSections(slot => userSettings.get('homesection' + slot), isWatchRowsJoined()), []);

    useEffect(() => {
        clearBackdrop(true);
    }, []);

    const userViews = views?.Items ?? [];
    const hasBillboard = Boolean(billboardItem);

    return (
        <Page
            id='lanternHomePage'
            className='lanternHomePage'
            isBackButtonEnabled={false}
        >
            {isBillboardPending && (
                // Holds the billboard's space so the rows don't jump down when it arrives
                <Box sx={{ height: { desktop: '56.25vw', mobile: '70vh', tv: '62vh' }[layout], maxHeight: '80vh' }} />
            )}
            {billboardItem && <Billboard item={billboardItem} />}
            {/* The top bar lies over the page on Home; without a billboard, make room for it */}
            {!isBillboardPending && !hasBillboard && layout !== 'tv' && <Toolbar />}

            <Box
                sx={{
                    position: 'relative',
                    zIndex: 1,
                    marginTop: hasBillboard ? ROWS_OVERLAP[layout] : 0,
                    paddingBottom: '48px'
                }}
            >
                {!isViewsPending && !userViews.length ? (
                    <NoLibraries />
                ) : (
                    <HomeRows sections={sections} views={userViews} onChanged={onChanged} />
                )}
            </Box>
        </Page>
    );
};

export default LanternHome;
