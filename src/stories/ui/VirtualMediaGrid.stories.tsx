import Box from '@mui/material/Box';
import type { Meta, StoryObj } from '@storybook/react-vite';
import React from 'react';

import type { CardShape } from 'components/ui/MediaCard/cardSizes';
import MediaCard from 'components/ui/MediaCard/MediaCard';
import VirtualMediaGrid from 'components/ui/MediaGrid/VirtualMediaGrid';

import { art, BLURHASH, LAYOUT_GLOBALS, TITLES } from './sampleData';

interface Film {
    id: string;
    title: string;
    i: number;
}

/** A library of 5,000 films: only the rows near the screen are rendered. */
const FILMS: Film[] = Array.from({ length: 5000 }, (_, i) => ({
    id: `film-${i}`,
    title: `${TITLES[i % TITLES.length]} ${Math.floor(i / TITLES.length) + 1}`,
    i
}));

interface StoryArgs {
    shape: CardShape;
}

const renderFilm = (shape: CardShape) => function FilmCard({ title, i }: Film) {
    return <MediaCard
        title={title}
        subtitle={String(1950 + (i % 75))}
        shape={shape}
        imageUrl={art(i, shape)}
        blurhash={BLURHASH}
        played={i % 5 === 0}
        progress={i % 7 === 3 ? 45 : undefined}
        href={`#${i}`}
    />;
};

const meta: Meta<StoryArgs> = {
    title: 'Components/VirtualMediaGrid',
    args: { shape: 'portrait' },
    render: ({ shape }) => (
        <VirtualMediaGrid
            aria-label='Movies'
            items={FILMS}
            getKey={film => film.id}
            shape={shape}
            renderItem={renderFilm(shape)}
        />
    )
};

export default meta;
type Story = StoryObj<StoryArgs>;

/** Scroll, or hold an arrow key: the grid keeps up, and Home / End jump to either end. */
export const Desktop: Story = {};

export const Landscape: Story = { args: { shape: 'landscape' } };

export const Mobile: Story = { globals: LAYOUT_GLOBALS.mobile };

export const TV: Story = {
    globals: LAYOUT_GLOBALS.tv,
    parameters: { layout: 'fullscreen' },
    decorators: [ Story => <Box sx={{ px: '5vw', py: '5vh' }}><Story /></Box> ]
};
