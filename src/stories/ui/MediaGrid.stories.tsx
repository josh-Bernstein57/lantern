import Box from '@mui/material/Box';
import type { Meta, StoryObj } from '@storybook/react-vite';
import React from 'react';

import MediaCard from 'components/ui/MediaCard/MediaCard';
import MediaGrid from 'components/ui/MediaGrid/MediaGrid';

import { art, BLURHASH, LAYOUT_GLOBALS, TITLES } from './sampleData';

const items = [ ...TITLES, ...TITLES ].map((title, i) => ({ id: `film-${i}`, title, i }));

const meta: Meta<typeof MediaGrid> = {
    title: 'Components/MediaGrid',
    component: MediaGrid,
    args: { 'aria-label': 'Movies', shape: 'portrait' },
    render: args => (
        <MediaGrid {...args}>
            {items.map(({ id, title, i }) => (
                <MediaCard
                    key={id}
                    title={title}
                    subtitle={String(2000 + i)}
                    shape={args.shape}
                    imageUrl={art(i, args.shape)}
                    blurhash={BLURHASH}
                    played={i % 5 === 0}
                    progress={i % 7 === 3 ? 45 : undefined}
                    href={`#${i}`}
                />
            ))}
        </MediaGrid>
    )
};

export default meta;
type Story = StoryObj<typeof MediaGrid>;

/** Columns fit the width; arrow keys move by card and Up/Down by row. */
export const Desktop: Story = {};

export const Landscape: Story = { args: { shape: 'landscape' } };

export const Mobile: Story = { globals: LAYOUT_GLOBALS.mobile };

export const TV: Story = {
    globals: LAYOUT_GLOBALS.tv,
    parameters: { layout: 'fullscreen' },
    decorators: [ Story => <Box sx={{ px: '5vw', py: '5vh' }}><Story /></Box> ]
};
