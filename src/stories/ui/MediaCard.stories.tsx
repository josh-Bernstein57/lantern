import PersonRounded from '@mui/icons-material/PersonRounded';
import Box from '@mui/material/Box';
import type { Meta, StoryObj } from '@storybook/react-vite';
import React from 'react';
import { fn } from 'storybook/test';

import MediaCard from 'components/ui/MediaCard/MediaCard';
import { CARD_WIDTH, type CardShape } from 'components/ui/MediaCard/cardSizes';
import { useLayoutMode } from 'components/ui/layout/useLayoutMode';

import { art, BLURHASH, LAYOUT_GLOBALS } from './sampleData';

const meta: Meta<typeof MediaCard> = {
    title: 'Components/MediaCard',
    component: MediaCard,
    args: {
        title: 'Northern Lights',
        subtitle: '2024',
        href: '#details',
        imageUrl: art(0),
        blurhash: BLURHASH,
        shape: 'portrait',
        onMenuClick: fn()
    },
    decorators: [
        (Story, context) => {
            const layout = useLayoutMode();
            const shape = (context.args.shape ?? 'portrait') as CardShape;
            return <Box sx={{ width: CARD_WIDTH[layout][shape] }}><Story /></Box>;
        }
    ]
};

export default meta;
type Story = StoryObj<typeof MediaCard>;

export const Poster: Story = {};

export const InProgress: Story = {
    args: { title: 'Paper Harbour', subtitle: 'S1 · E4', shape: 'landscape', imageUrl: art(1, 'landscape'), progress: 62 }
};

export const Played: Story = {
    args: { played: true }
};

export const Person: Story = {
    args: { title: 'Ada Marsh', subtitle: 'Director', shape: 'circle', imageUrl: undefined, fallbackIcon: <PersonRounded /> }
};

export const NoArtwork: Story = {
    args: { imageUrl: undefined }
};

/** Every shape side by side. */
export const Shapes: Story = {
    decorators: [ () => {
        const layout = useLayoutMode();
        return (
            <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 3, flexWrap: 'wrap' }}>
                {([ 'portrait', 'landscape', 'square', 'circle' ] as const).map((shape, i) => (
                    <Box key={shape} sx={{ width: CARD_WIDTH[layout][shape] }}>
                        <MediaCard title={shape} subtitle='Shape' shape={shape} imageUrl={art(i, shape)} href='#x' progress={i === 1 ? 40 : undefined} />
                    </Box>
                ))}
            </Box>
        );
    } ]
};

export const Mobile: Story = { args: { progress: 30 }, globals: LAYOUT_GLOBALS.mobile };

/** Tab to the card to see the TV focus state: larger scale and a thicker ring. */
export const TV: Story = { args: { progress: 30 }, globals: LAYOUT_GLOBALS.tv };
