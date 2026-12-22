import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import React, { type FC } from 'react';

import { useLayoutMode } from 'components/ui';
import globalize from 'lib/globalize';

import { PAGE_GUTTER } from '../Billboard';

interface SeasonTabsProps {
    seasons: BaseItemDto[];
    selectedId?: string;
    onSelect: (seasonId: string) => void;
}

/**
 * A row of season buttons; the picked one is filled in. Every button takes focus on its own, so the remote moves
 * along them and down into the episodes without a detour.
 */
const SeasonTabs: FC<SeasonTabsProps> = ({ seasons, selectedId, onSelect }) => {
    const layout = useLayoutMode();
    const gutter = PAGE_GUTTER[layout];

    return (
        <Box
            role='group'
            aria-label={globalize.translate('HeaderSeasons')}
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
                '& > * + *': { marginLeft: layout === 'tv' ? '16px' : '8px' }
            }}
        >
            {seasons.map(season => {
                const isSelected = season.Id === selectedId;
                return (
                    <Button
                        key={season.Id}
                        variant={isSelected ? 'contained' : 'outlined'}
                        color='inherit'
                        aria-pressed={isSelected}
                        onClick={() => onSelect(season.Id!)}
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
                        {season.Name}
                    </Button>
                );
            })}
        </Box>
    );
};

export default SeasonTabs;
