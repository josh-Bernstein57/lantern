import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { Meta, StoryObj } from '@storybook/react-vite';
import React from 'react';

import { MOTION, RADIUS } from 'themes/lantern/tokens';

/** Swatches read the live `--jf-*` variables, so the toolbar's Dark/Light switch updates them. */
const SWATCHES: Array<[ string, string ]> = [
    [ 'Base surface', '--jf-palette-background-default' ],
    [ 'Raised surface', '--jf-palette-background-paper' ],
    [ 'Primary', '--jf-palette-primary-main' ],
    [ 'Secondary', '--jf-palette-secondary-main' ],
    [ 'Brand glow', '--jf-palette-brand-main' ],
    [ 'Text', '--jf-palette-text-primary' ],
    [ 'Text secondary', '--jf-palette-text-secondary' ],
    [ 'Divider', '--jf-palette-divider' ],
    [ 'Error', '--jf-palette-error-main' ],
    [ 'Warning', '--jf-palette-warning-main' ],
    [ 'Success', '--jf-palette-success-main' ],
    [ 'Star', '--jf-palette-starIcon-main' ]
];

const Colors = () => (
    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 2 }}>
        {SWATCHES.map(([ name, cssVar ]) => (
            <Stack key={name} spacing={0.5}>
                <Box sx={{ height: 64, borderRadius: 1, bgcolor: `var(${cssVar})`, border: 1, borderColor: 'divider' }} />
                <Typography variant='body2'>{name}</Typography>
                <Typography variant='caption' color='text.secondary'>{cssVar}</Typography>
            </Stack>
        ))}
    </Box>
);

const Type = () => (
    <Stack spacing={1.5}>
        <Typography variant='h1'>Heading 1 · Movies you&apos;ll love</Typography>
        <Typography variant='h2'>Heading 2 · Continue watching</Typography>
        <Typography variant='h3'>Heading 3 · Season 2</Typography>
        <Typography variant='h4'>Heading 4 · Cast &amp; crew</Typography>
        <Typography variant='body1'>
            Body 1 · A sweeping story told across three generations. Runtime <Box component='span' sx={{ fontVariantNumeric: 'tabular-nums' }}>2:14:08</Box>.
        </Typography>
        <Typography variant='body2' color='text.secondary'>Body 2 (secondary) · 2024 · PG-13 · 4K · Dolby Atmos</Typography>
        <Typography variant='caption' color='text.secondary'>Caption · Added 3 days ago</Typography>
    </Stack>
);

const Surfaces = () => (
    <Stack direction='row' spacing={2} sx={{ p: 3, bgcolor: 'background.default', borderRadius: 2 }}>
        <Paper sx={{ p: 2, width: 200 }}>
            <Typography variant='h4'>Raised</Typography>
            <Typography variant='body2' color='text.secondary'>Cards, menus, app bar</Typography>
        </Paper>
        <Stack spacing={1} justifyContent='center'>
            <Button>Play</Button>
            <Button variant='outlined'>More info</Button>
            <Button variant='text'>Trailer</Button>
        </Stack>
    </Stack>
);

const Shape = () => (
    <Stack direction='row' spacing={3}>
        {Object.entries(RADIUS).filter(([ k ]) => k !== 'pill').map(([ name, px ]) => (
            <Stack key={name} alignItems='center' spacing={1}>
                <Box sx={{ width: 96, height: 144, bgcolor: 'primary.main', borderRadius: `${px}px` }} />
                <Typography variant='caption'>{name} · {px}px</Typography>
            </Stack>
        ))}
    </Stack>
);

const Motion = () => (
    <Stack spacing={1}>
        <Typography variant='body2' color='text.secondary'>Hover a bar to preview each duration with the standard easing.</Typography>
        {([ [ 'fast', MOTION.durationFast ], [ 'base', MOTION.durationBase ], [ 'slow', MOTION.durationSlow ] ] as const).map(([ name, ms ]) => (
            <Box
                key={name}
                sx={{
                    width: 120,
                    p: 1,
                    borderRadius: 1,
                    bgcolor: 'background.paper',
                    transition: `width ${ms}ms ${MOTION.easingStandard}`,
                    '&:hover': { width: 360 },
                    '@media (prefers-reduced-motion: reduce)': { transition: 'none' }
                }}
            >
                <Typography variant='caption'>{name} · {ms}ms</Typography>
            </Box>
        ))}
    </Stack>
);

const TokensSheet = () => (
    <Stack spacing={5}>
        <Section title='Color'><Colors /></Section>
        <Section title='Type'><Type /></Section>
        <Section title='Surfaces & buttons'><Surfaces /></Section>
        <Section title='Radius'><Shape /></Section>
        <Section title='Motion'><Motion /></Section>
    </Stack>
);

const Section = ({ title, children }: { title: string, children: React.ReactNode }) => (
    <Stack spacing={2}>
        <Typography variant='overline' color='text.secondary'>{title}</Typography>
        {children}
    </Stack>
);

const meta: Meta<typeof TokensSheet> = {
    title: 'Foundations/Tokens',
    component: TokensSheet
};

export default meta;

export const All: StoryObj<typeof TokensSheet> = {};
