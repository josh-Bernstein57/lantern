import Box from '@mui/material/Box';
import type { Meta, StoryObj } from '@storybook/react-vite';
import React from 'react';

import MediaCard from 'components/ui/MediaCard/MediaCard';
import MediaRow from 'components/ui/MediaRow/MediaRow';

import { art, BLURHASH, LAYOUT_GLOBALS, TITLES } from './sampleData';

const Rows = () => (
    <Box>
        <MediaRow title='Continue watching' shape='landscape' seeAllHref='#resume'>
            {TITLES.map((title, i) => (
                <MediaCard key={title} title={title} subtitle={`S1 · E${i + 1}`} shape='landscape' imageUrl={art(i, 'landscape')} progress={(i * 23) % 90 + 5} href={`#${i}`} />
            ))}
        </MediaRow>
        <MediaRow title='Recently added in Movies' seeAllHref='#movies'>
            {TITLES.map((title, i) => (
                <MediaCard key={title} title={title} subtitle={String(2010 + i)} imageUrl={art(i, 'portrait', 120)} blurhash={BLURHASH} played={i % 4 === 0} href={`#${i}`} />
            ))}
        </MediaRow>
        <MediaRow title='Albums'>
            {TITLES.slice(0, 8).map((title, i) => (
                <MediaCard key={title} title={title} subtitle='Various artists' shape='square' imageUrl={art(i, 'square', 240)} href={`#${i}`} />
            ))}
        </MediaRow>
    </Box>
);

const meta: Meta = {
    title: 'Components/MediaRow',
    render: () => <Rows />,
    parameters: { layout: 'fullscreen' }
};

export default meta;
type Story = StoryObj;

/** Arrow keys move along a row; the ‹ › buttons page through it. */
export const Desktop: Story = {
    decorators: [ Story => <Box sx={{ px: 4, py: 2 }}><Story /></Box> ]
};

export const Mobile: Story = {
    globals: LAYOUT_GLOBALS.mobile,
    decorators: [ Story => <Box sx={{ px: 2, py: 1 }}><Story /></Box> ]
};

/**
 * Click a card, then use the arrow keys as a D-pad: the focused card stays at the start of the row, and Up/Down
 * return to the card you were on in each row.
 */
export const TV: Story = {
    globals: LAYOUT_GLOBALS.tv,
    decorators: [ Story => <Box sx={{ py: '5vh' }}><Story /></Box> ]
};
