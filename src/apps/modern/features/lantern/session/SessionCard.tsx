import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import React, { type FC, type ReactNode } from 'react';

import brandBanner from 'assets/img/brand/banner-light.svg';
import Page from 'components/Page';
import { useLayoutMode } from 'components/ui';
import { FOCUS_RING_WIDTH, TV } from 'themes/lantern/tokens';

const fill = { position: 'absolute', inset: 0 } as const;

/** The server's splash screen (when it has one turned on), blurred and darkened; plain dark otherwise. */
const Backdrop: FC<{ url?: string; isTv: boolean }> = ({ url, isTv }) => (
    <Box aria-hidden sx={{ ...fill, position: 'fixed', bgcolor: '#000', overflow: 'hidden', zIndex: 0 }}>
        {url && (
            <Box
                component='img'
                src={url}
                alt=''
                // Blurring a full-screen picture is too much for older TVs; there it's only darkened
                sx={{ ...fill, width: '100%', height: '100%', objectFit: 'cover', opacity: 0.6, filter: isTv ? 'none' : 'blur(24px)', transform: 'scale(1.1)' }}
            />
        )}
        <Box sx={{ ...fill, backgroundImage: 'radial-gradient(ellipse at top, rgba(255, 176, 64, 0.12), transparent 60%), linear-gradient(rgba(0, 0, 0, 0.45), rgba(0, 0, 0, 0.85))' }} />
    </Box>
);

export const focusSx = (isTv: boolean) => ({
    '&.Mui-focusVisible, &:focus-visible': {
        outline: `${isTv ? TV.focusRingWidth : FOCUS_RING_WIDTH}px solid`,
        outlineColor: 'secondary.main',
        outlineOffset: '4px'
    }
});

interface SessionCardProps {
    id: string;
    /** The browser tab's title. */
    title: string;
    heading: string;
    /** What went wrong, read out as it appears. */
    error?: string;
    /** The server's splash screen, when it has one. */
    backdropUrl?: string;
    /** Room for a row of tiles rather than a form. */
    isWide?: boolean;
    children: ReactNode;
}

/** The pages before sign-in: a card with the Lantern banner and a heading, over the server's splash screen. */
const SessionCard: FC<SessionCardProps> = ({ id, title, heading, error, backdropUrl, isWide, children }) => {
    const isTv = useLayoutMode() === 'tv';
    return (
        <Page id={id} className='lanternSessionPage' title={title} isBackButtonEnabled={false}>
            <Box
                data-theme='dark'
                sx={{ position: 'relative', minHeight: '100vh', boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'text.primary', px: 2, py: 6 }}
            >
                <Backdrop url={backdropUrl} isTv={isTv} />
                <Box
                    sx={{
                        position: 'relative',
                        boxSizing: 'border-box',
                        width: isWide ? 'min(880px, 100%)' : 'min(480px, 100%)',
                        bgcolor: 'rgba(16, 16, 16, 0.78)',
                        borderRadius: '16px',
                        boxShadow: '0 24px 80px rgba(0, 0, 0, 0.6)',
                        px: { xs: 3, sm: 6 },
                        py: { xs: 4, sm: 5 }
                    }}
                >
                    <Box sx={{ display: 'flex', justifyContent: 'center', mb: 3 }}>
                        <Box component='img' src={brandBanner} alt='Lantern' sx={{ height: isTv ? 56 : 44 }} />
                    </Box>
                    <Typography component='h1' sx={{ textAlign: 'center', fontWeight: 800, fontSize: isTv ? '2rem' : '1.6rem', mb: 3 }}>
                        {heading}
                    </Typography>
                    {error && (
                        <Typography role='alert' sx={{ textAlign: 'center', color: 'error.light', mb: 2 }}>{error}</Typography>
                    )}
                    {children}
                </Box>
            </Box>
        </Page>
    );
};

export default SessionCard;
