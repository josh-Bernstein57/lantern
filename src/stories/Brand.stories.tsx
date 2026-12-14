import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { Meta, StoryObj } from '@storybook/react-vite';
import React from 'react';

import bannerDark from 'assets/img/brand/banner-dark.svg';
import bannerLight from 'assets/img/brand/banner-light.svg';
import icon from 'assets/img/brand/icon.svg';

const BrandSheet = () => (
    <Stack spacing={4}>
        <Typography variant='h1'>Lantern brand (placeholder)</Typography>
        <Stack direction='row' spacing={4} alignItems='flex-end'>
            {[ 16, 32, 64, 128, 256 ].map(size => (
                <Stack key={size} alignItems='center' spacing={1}>
                    <Box component='img' src={icon} alt='Lantern icon' sx={{ width: size, height: size }} />
                    <Typography variant='caption'>{size}px</Typography>
                </Stack>
            ))}
        </Stack>
        <Stack direction='row' spacing={2}>
            <Box sx={{ p: 3, bgcolor: '#101010', borderRadius: 2 }}>
                <Box component='img' src={bannerLight} alt='Lantern banner, light text' sx={{ height: 64 }} />
            </Box>
            <Box sx={{ p: 3, bgcolor: '#f5f5f5', borderRadius: 2 }}>
                <Box component='img' src={bannerDark} alt='Lantern banner, dark text' sx={{ height: 64 }} />
            </Box>
        </Stack>
    </Stack>
);

const meta: Meta<typeof BrandSheet> = {
    title: 'Foundations/Brand',
    component: BrandSheet
};

export default meta;

export const Overview: StoryObj<typeof BrandSheet> = {};
