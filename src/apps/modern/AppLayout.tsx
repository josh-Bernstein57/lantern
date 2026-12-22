import React, { StrictMode, useCallback, useState } from 'react';
import Box from '@mui/material/Box';
import { type Theme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { Outlet, useLocation } from 'react-router-dom';

import AppBody from 'components/AppBody';
import CustomCss from 'components/CustomCss';
import OffsetAppBar from 'components/OffsetAppBar';
import ThemeCss from 'components/ThemeCss';
import layoutManager from 'components/layoutManager';
import { PUBLIC_PATHS } from 'components/router/appRouter';
import { useApi } from 'hooks/useApi';

import AppToolbar from './components/AppToolbar';
import AppDrawer, { isDrawerPath } from './components/drawers/AppDrawer';
import LanternShell from './features/lantern/components/LanternShell';
import LibraryToolbar from './features/libraries/components/LibraryToolbar';
import ProfileGate from './features/lantern/session/ProfileGate';
import { usePageFade } from './features/lantern/hooks/usePageFade';
import { LibraryProvider } from './features/libraries/hooks/useLibrary';
import { isLibraryPath } from './features/libraries/utils/path';

import './AppOverrides.scss';

/** The Lantern interface: the Lantern shell around signed-in pages; sign-in and the player stay bare. */
const LanternLayout = () => {
    const { user } = useApi();
    const location = useLocation();
    const pageRef = usePageFade(location.pathname);
    const isBare = !user || location.pathname === '/video' || PUBLIC_PATHS.includes(location.pathname);
    const page = (
        <AppBody>
            <Outlet />
        </AppBody>
    );

    // The player too waits for a profile's PIN; the pages before sign-in don't
    const barePage = user && !PUBLIC_PATHS.includes(location.pathname) ? <ProfileGate>{page}</ProfileGate> : page;

    return (
        <LibraryProvider>
            {isBare ? barePage : (
                <ProfileGate>
                    <LanternShell>
                        {isLibraryPath(location.pathname) && <LibraryToolbar />}
                        {/* Pages are absolutely positioned (viewContainer), so anchor them below the toolbar */}
                        <Box ref={pageRef} sx={{ position: 'relative', flexGrow: 1 }}>
                            {page}
                        </Box>
                    </LanternShell>
                </ProfileGate>
            )}
            <ThemeCss />
            <CustomCss />
        </LibraryProvider>
    );
};

const ClassicLayout = () => {
    const [ isDrawerActive, setIsDrawerActive ] = useState(false);
    const { user } = useApi();
    const location = useLocation();

    const isMediumScreen = useMediaQuery((t: Theme) => t.breakpoints.up('md'));
    const isDrawerAvailable = isDrawerPath(location.pathname) && Boolean(user) && !isMediumScreen;
    const isDrawerOpen = isDrawerActive && isDrawerAvailable;

    const onToggleDrawer = useCallback(() => {
        setIsDrawerActive(!isDrawerActive);
    }, [ isDrawerActive, setIsDrawerActive ]);

    return (
        <LibraryProvider>
            <Box
                sx={{
                    position: 'relative',
                    display: 'flex',
                    flexDirection: 'column',
                    height: '100%'
                }}
            >
                <StrictMode>
                    <OffsetAppBar dense>
                        <AppToolbar
                            isDrawerAvailable={!isMediumScreen && isDrawerAvailable}
                            isDrawerOpen={isDrawerOpen}
                            onDrawerButtonClick={onToggleDrawer}
                        />
                        {isLibraryPath(location.pathname) && <LibraryToolbar />}
                    </OffsetAppBar>

                    {
                        isDrawerAvailable && (
                            <AppDrawer
                                open={isDrawerOpen}
                                onClose={onToggleDrawer}
                                onOpen={onToggleDrawer}
                            />
                        )
                    }
                </StrictMode>

                <Box
                    component='main'
                    sx={{
                        position: 'relative',
                        width: '100%',
                        flexGrow: 1
                    }}
                >
                    <AppBody>
                        <Outlet />
                    </AppBody>
                </Box>
            </Box>
            <ThemeCss />
            <CustomCss />
        </LibraryProvider>
    );
};

export const Component = () => (layoutManager.lantern ? <LanternLayout /> : <ClassicLayout />);
