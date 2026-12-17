import Button from '@mui/material/Button';
import FormControlLabel from '@mui/material/FormControlLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import type { Meta, StoryObj } from '@storybook/react-vite';
import React, { useState } from 'react';

import Sheet from 'components/ui/Sheet/Sheet';

import { LAYOUT_GLOBALS } from './sampleData';

const AudioSheet = () => {
    const [ open, setOpen ] = useState(true);
    const [ track, setTrack ] = useState('en');
    return (
        <>
            <Button onClick={() => setOpen(true)}>Audio tracks</Button>
            <Sheet
                open={open}
                onClose={() => setOpen(false)}
                title='Audio'
                actions={<Button onClick={() => setOpen(false)}>Done</Button>}
            >
                <RadioGroup value={track} onChange={e => setTrack(e.target.value)}>
                    <FormControlLabel value='en' control={<Radio />} label='English · 5.1' />
                    <FormControlLabel value='fr' control={<Radio />} label='French · Stereo' />
                    <FormControlLabel value='commentary' control={<Radio />} label='Director commentary' />
                </RadioGroup>
            </Sheet>
        </>
    );
};

const meta: Meta = {
    title: 'Components/Sheet',
    render: () => <AudioSheet />
};

export default meta;
type Story = StoryObj;

/** A centred dialog. */
export const Desktop: Story = {};

/** A sheet from the bottom of the screen. */
export const Mobile: Story = { globals: LAYOUT_GLOBALS.mobile };

/** A panel from the right; the first option is focused when it opens. */
export const TV: Story = { globals: LAYOUT_GLOBALS.tv };
