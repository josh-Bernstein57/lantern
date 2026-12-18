import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import React, { type FC } from 'react';

import { useLayoutMode } from 'components/ui';
import globalize from 'lib/globalize';

import { useEpisodes } from '../../hooks/useDetailsQueries';
import { PAGE_GUTTER } from '../Billboard';
import ItemRow from '../ItemRow';
import EpisodeList from './EpisodeList';
import SeasonTabs from './SeasonTabs';

interface ShowEpisodesProps {
    series: BaseItemDto;
    seasons: BaseItemDto[];
    seasonId?: string;
    onSeasonChange: (seasonId: string) => void;
    onChanged: () => void;
}

/**
 * The episodes section of a show's page: season buttons (when there's more than one season), then the picked
 * season's episodes, as a list on desktop and phones and as a row of cards on TV.
 */
const ShowEpisodes: FC<ShowEpisodesProps> = ({ series, seasons, seasonId, onSeasonChange, onChanged }) => {
    const layout = useLayoutMode();
    const { data: episodes } = useEpisodes(series.Id, seasonId);
    const season = seasons.find(entry => entry.Id === seasonId);
    if (!seasons.length) return null;

    return (
        <Box component='section' aria-label={globalize.translate('Episodes')} sx={{ py: '8px' }}>
            <Typography
                variant={({ desktop: 'h3', mobile: 'h4', tv: 'h2' } as const)[layout]}
                component='h2'
                sx={{ px: PAGE_GUTTER[layout], fontWeight: 700, mb: '4px' }}
            >
                {seasons.length > 1 ? globalize.translate('Episodes') : season?.Name ?? globalize.translate('Episodes')}
            </Typography>
            {seasons.length > 1 && <SeasonTabs seasons={seasons} selectedId={seasonId} onSelect={onSeasonChange} />}
            {layout === 'tv' ? (
                <ItemRow
                    title={season?.Name ?? globalize.translate('Episodes')}
                    items={episodes}
                    shape='landscape'
                    preferEpisodeImage
                    isInShow
                    context='tvshows'
                    onChanged={onChanged}
                />
            ) : (
                episodes && <EpisodeList episodes={episodes} />
            )}
        </Box>
    );
};

export default ShowEpisodes;
