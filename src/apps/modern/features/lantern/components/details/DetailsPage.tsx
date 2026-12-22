import Box from '@mui/material/Box';
import React, { type FC, type ReactNode, useEffect } from 'react';

import { clearBackdrop } from 'components/backdrop/backdrop';
import Page from 'components/Page';
import { useLayoutMode } from 'components/ui';

/** The frame of an item's page: always dark, like a cinema, and opening at the top. */
const DetailsPage: FC<{ title?: string | null; children: ReactNode }> = ({ title, children }) => {
    const layout = useLayoutMode();

    useEffect(() => {
        clearBackdrop(true);
        window.scrollTo(0, 0);
    }, []);

    return (
        <Page id='lanternDetailsPage' className='lanternDetailsPage' title={title ?? undefined}>
            <Box
                data-theme='dark'
                // Up and Down stay on the page; Left still reaches the side menu (see LanternDetails)
                className='focuscontainer-y'
                sx={{ bgcolor: 'background.default', color: 'text.primary', minHeight: '100vh', pb: '48px' }}
            >
                {children}
                {layout === 'tv' && <Box sx={{ height: '10vh' }} />}
            </Box>
        </Page>
    );
};

export default DetailsPage;
