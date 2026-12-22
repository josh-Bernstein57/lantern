import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import React, { type FC } from 'react';

import { useLayoutMode } from 'components/ui';

import { PAGE_GUTTER } from './Billboard';

export interface PillTab {
    id: string;
    name: string;
}

interface PillTabsProps {
    /** Names the group for screen readers. */
    label: string;
    tabs: PillTab[];
    selectedId?: string;
    onSelect: (id: string) => void;
}

/**
 * A row of round buttons; the picked one is filled in. Every button takes focus on its own, so the remote moves
 * along them and down into what they show without a detour.
 */
const PillTabs: FC<PillTabsProps> = ({ label, tabs, selectedId, onSelect }) => {
    const layout = useLayoutMode();
    const gutter = PAGE_GUTTER[layout];

    return (
        <Box
            role='group'
            aria-label={label}
            sx={{
                display: 'flex',
                overflowX: 'auto',
                scrollbarWidth: 'none',
                '&::-webkit-scrollbar': { display: 'none' },
                // Room for the focus ring, which the scroller would otherwise clip
                py: '8px',
                px: gutter,
                scrollPaddingLeft: gutter,
                '&& > *': { flexShrink: 0 },
                '&& > * + *': { marginLeft: layout === 'tv' ? '16px' : '8px' }
            }}
        >
            {tabs.map(({ id, name }) => {
                const isSelected = id === selectedId;
                return (
                    <Button
                        key={id}
                        variant={isSelected ? 'contained' : 'outlined'}
                        color='inherit'
                        aria-pressed={isSelected}
                        onClick={() => onSelect(id)}
                        sx={{
                            fontWeight: 700,
                            borderRadius: '999px',
                            whiteSpace: 'nowrap',
                            ...(isSelected && {
                                bgcolor: 'text.primary',
                                color: 'background.default',
                                '&:hover': { bgcolor: 'text.primary', opacity: 0.85 }
                            })
                        }}
                    >
                        {name}
                    </Button>
                );
            })}
        </Box>
    );
};

export default PillTabs;
