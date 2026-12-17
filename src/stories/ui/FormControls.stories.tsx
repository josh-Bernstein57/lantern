import Button from '@mui/material/Button';
import FormControlLabel from '@mui/material/FormControlLabel';
import MenuItem from '@mui/material/MenuItem';
import Slider from '@mui/material/Slider';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import type { Meta, StoryObj } from '@storybook/react-vite';
import React from 'react';

import { LAYOUT_GLOBALS } from './sampleData';

/**
 * Form primitives are MUI inputs themed in themes/_base/theme.ts (no wrapper components): filled fields, Lantern
 * radius and focus ring, and larger text and targets in TV layout.
 */
const Form = () => (
    <Stack spacing={3} sx={{ maxWidth: 520 }}>
        <TextField label='Display name' defaultValue='Living room' />
        <TextField select label='Subtitle language' defaultValue='en'>
            <MenuItem value='en'>English</MenuItem>
            <MenuItem value='fr'>French</MenuItem>
            <MenuItem value='de'>German</MenuItem>
        </TextField>
        <FormControlLabel control={<Switch defaultChecked />} label='Play next episode automatically' />
        <Slider aria-label='Volume' defaultValue={60} />
        <Stack direction='row' spacing={2}>
            <Button>Save</Button>
            <Button variant='outlined'>Cancel</Button>
        </Stack>
    </Stack>
);

const meta: Meta = {
    title: 'Foundations/Form controls',
    render: () => <Form />
};

export default meta;
type Story = StoryObj;

export const Desktop: Story = {};
export const Mobile: Story = { globals: LAYOUT_GLOBALS.mobile };
export const TV: Story = { globals: LAYOUT_GLOBALS.tv };
