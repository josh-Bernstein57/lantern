import AccountCircleRounded from '@mui/icons-material/AccountCircleRounded';
import SearchRounded from '@mui/icons-material/SearchRounded';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import type { Meta, StoryObj } from '@storybook/react-vite';
import React from 'react';

import AppShell from 'components/ui/AppShell/AppShell';
import MediaCard from 'components/ui/MediaCard/MediaCard';
import MediaRow from 'components/ui/MediaRow/MediaRow';
import { useLayoutMode } from 'components/ui/layout/useLayoutMode';
import brandIcon from 'assets/img/brand/icon.svg';

import { art, LAYOUT_GLOBALS, MOBILE_NAV_ITEMS, NAV_ITEMS, SECONDARY_NAV_ITEMS, TITLES } from './sampleData';

const Logo = () => <Box component='img' src={brandIcon} alt='Lantern' sx={{ width: 36, height: 36 }} />;

const Page = () => {
    const layout = useLayoutMode();
    const gutter = layout === 'mobile' ? 16 : 32;
    return (
        <Box sx={{ pb: 4 }}>
            {[ 'Continue watching', 'Next up', 'Recently added in Movies', 'Recently added in Shows' ].map((title, row) => (
                <MediaRow key={title} title={title} shape={row < 2 ? 'landscape' : 'portrait'} gutter={layout === 'tv' ? undefined : gutter}>
                    {TITLES.map((name, i) => (
                        <MediaCard
                            key={name}
                            title={name}
                            subtitle={row < 2 ? `S2 · E${i + 1}` : String(2015 + i)}
                            shape={row < 2 ? 'landscape' : 'portrait'}
                            imageUrl={art(i, row < 2 ? 'landscape' : 'portrait', row * 90)}
                            progress={row === 0 ? (i * 31) % 85 + 10 : undefined}
                            href={`#${row}-${i}`}
                        />
                    ))}
                </MediaRow>
            ))}
        </Box>
    );
};

const meta: Meta<typeof AppShell> = {
    title: 'Components/AppShell',
    component: AppShell,
    parameters: { layout: 'fullscreen' },
    args: {
        items: NAV_ITEMS,
        secondaryItems: SECONDARY_NAV_ITEMS,
        mobileItems: MOBILE_NAV_ITEMS,
        selectedId: 'home',
        logo: <Logo />,
        topBar: (
            <>
                <IconButton aria-label='Search'><SearchRounded /></IconButton>
                <IconButton aria-label='Profile'><AccountCircleRounded /></IconButton>
            </>
        )
    },
    render: args => <AppShell {...args}><Page /></AppShell>
};

export default meta;
type Story = StoryObj<typeof AppShell>;

/** Slim top bar with text links; it turns solid once the page scrolls. */
export const Desktop: Story = {};

/** Narrower windows fold the links into a Browse menu. */
export const DesktopNarrow: Story = { globals: { viewport: { value: 'tablet' } } };

/** Top bar and bottom navigation. */
export const Mobile: Story = { globals: LAYOUT_GLOBALS.mobile };

/**
 * Icon rail that expands while focused. Click a card, then use the arrow keys as a D-pad: Left from the first card
 * opens the rail on the current page, Right goes back to the page.
 */
export const TV: Story = { globals: LAYOUT_GLOBALS.tv };
