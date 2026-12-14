import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { Meta, StoryObj } from '@storybook/react-vite';
import React from 'react';

/**
 * Current theme tokens, rendered from the live MUI CSS variables (`--jf-*`).
 * Phase 1 replaces these values with the Lantern Dark/Light tokens; this story is the before/after reference.
 */
const SWATCHES: Array<[ string, string ]> = [
    [ 'background.default', '--jf-palette-background-default' ],
    [ 'background.paper', '--jf-palette-background-paper' ],
    [ 'primary.main', '--jf-palette-primary-main' ],
    [ 'secondary.main', '--jf-palette-secondary-main' ],
    [ 'text.primary', '--jf-palette-text-primary' ],
    [ 'text.secondary', '--jf-palette-text-secondary' ],
    [ 'error.main', '--jf-palette-error-main' ],
    [ 'starIcon.main', '--jf-palette-starIcon-main' ]
];

const Palette = () => (
    <Stack spacing={3}>
        <Typography variant='h1'>Palette</Typography>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 2 }}>
            {SWATCHES.map(([ name, cssVar ]) => (
                <Stack key={name} spacing={1}>
                    <Box
                        sx={{
                            height: 72,
                            borderRadius: 2,
                            bgcolor: `var(${cssVar})`,
                            border: 1,
                            borderColor: 'divider'
                        }}
                    />
                    <Typography variant='body2'>{name}</Typography>
                    <Typography variant='caption' color='text.secondary'>{cssVar}</Typography>
                </Stack>
            ))}
        </Box>
        <Typography variant='h1'>Heading 1</Typography>
        <Typography variant='h2'>Heading 2</Typography>
        <Typography variant='h3'>Heading 3</Typography>
        <Typography variant='body1'>Body text in Noto Sans. The quick brown fox jumps over the lazy dog.</Typography>
    </Stack>
);

const meta: Meta<typeof Palette> = {
    title: 'Foundations/Palette & type',
    component: Palette
};

export default meta;

export const Current: StoryObj<typeof Palette> = {};
