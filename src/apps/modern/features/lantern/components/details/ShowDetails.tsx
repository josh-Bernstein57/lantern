import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import type { UserItemDataDto } from '@jellyfin/sdk/lib/generated-client/models/user-item-data-dto';
import Box from '@mui/material/Box';
import React, { type FC, useCallback, useEffect, useMemo, useState } from 'react';

import { clearBackdrop } from 'components/backdrop/backdrop';
import Page from 'components/Page';
import { useLayoutMode } from 'components/ui';
import { useItem } from 'hooks/useItem';
import globalize from 'lib/globalize';

import { useExtras, useNextEpisode, useRefreshDetails, useSeasons, useSimilarItems } from '../../hooks/useDetailsQueries';
import { getCredits, getMediaBadges, pickSeason } from '../../utils/details';
import ItemRow from '../ItemRow';
import DetailsActions from './DetailsActions';
import DetailsHero from './DetailsHero';
import DetailsInfo from './DetailsInfo';
import PeopleRow from './PeopleRow';
import ShowEpisodes from './ShowEpisodes';

interface ShowPageProps {
    series: BaseItemDto;
    /** Open on this season (a season's own link). */
    requestedSeasonId?: string;
}

const ShowPage: FC<ShowPageProps> = ({ series: loadedSeries, requestedSeasonId }) => {
    const layout = useLayoutMode();
    const refresh = useRefreshDetails();

    // A change made with the buttons shows at once, until the show has been refetched
    const [ changed, setChanged ] = useState<{ item: BaseItemDto; userData: UserItemDataDto }>();
    const series = useMemo(() => (
        changed?.item === loadedSeries ? { ...loadedSeries, UserData: changed.userData } : loadedSeries
    ), [ changed, loadedSeries ]);
    const onUserDataChange = useCallback((userData: UserItemDataDto | undefined) => {
        setChanged(userData ? { item: loadedSeries, userData } : undefined);
    }, [ loadedSeries ]);

    const { data: seasons = [] } = useSeasons(series.Id);
    const { data: nextEpisode, isPending: isNextPending } = useNextEpisode(series.Id);
    const { data: similar } = useSimilarItems(series);
    const { data: extras } = useExtras(series);
    const credits = getCredits(series);

    // The season picked by the user; until then, the one to start on (which needs the next episode first)
    const [ pickedSeasonId, setPickedSeasonId ] = useState<string>();
    const startSeason = isNextPending && !requestedSeasonId ? undefined : pickSeason(seasons, requestedSeasonId, nextEpisode);
    const seasonId = pickedSeasonId ?? startSeason?.Id ?? undefined;

    // Those of the episode Play goes to
    const badges = useMemo(() => getMediaBadges(nextEpisode?.MediaSources?.[0]), [ nextEpisode ]);
    const seasonCount = seasons.filter(season => season.IndexNumber !== 0).length;
    const extraFacts = useMemo(() => (seasonCount ? [
        seasonCount === 1 ? globalize.translate('LanternOneSeason') : globalize.translate('LanternSeasonCount', seasonCount)
    ] : []), [ seasonCount ]);

    useEffect(() => {
        clearBackdrop(true);
        window.scrollTo(0, 0);
    }, []);

    return (
        <Page id='lanternDetailsPage' className='lanternDetailsPage' title={series.Name ?? undefined}>
            <Box
                data-theme='dark'
                // Up and Down stay on the page; Left still reaches the side menu (see LanternDetails)
                className='focuscontainer-y'
                sx={{ bgcolor: 'background.default', color: 'text.primary', minHeight: '100vh', pb: '48px' }}
            >
                <DetailsHero item={series} badges={badges} extraFacts={extraFacts} progressItem={nextEpisode}>
                    <DetailsActions
                        item={series}
                        playTarget={nextEpisode ?? undefined}
                        canShuffle
                        onUserDataChange={onUserDataChange}
                        onChanged={refresh}
                    />
                </DetailsHero>

                <DetailsInfo item={series} />

                <ShowEpisodes
                    series={series}
                    seasons={seasons}
                    seasonId={seasonId}
                    onSeasonChange={setPickedSeasonId}
                    onChanged={refresh}
                />
                <PeopleRow title={globalize.translate('LanternCast')} people={credits.cast} item={series} />
                <ItemRow title={globalize.translate('Extras')} items={extras} shape='landscape' context='tvshows' onChanged={refresh} />
                <ItemRow title={globalize.translate('HeaderMoreLikeThis')} items={similar} shape='portrait' context='tvshows' onChanged={refresh} />
                {layout === 'tv' && <Box sx={{ height: '10vh' }} />}
            </Box>
        </Page>
    );
};

/**
 * Lantern's page for a show: its artwork and buttons (Play goes to the next episode), synopsis and credits, season
 * buttons with the episodes, the cast and more like it. A season's link opens its show on that season.
 */
const ShowDetails: FC<{ item: BaseItemDto }> = ({ item }) => {
    const isSeason = item.Type === 'Season';
    const { data } = useItem(isSeason ? item.SeriesId ?? undefined : undefined);
    const series = isSeason ? data as BaseItemDto | undefined : item;

    if (!series) {
        // Hides whichever page was showing while the show loads
        return <Page id='lanternDetailsPage' className='lanternDetailsPage'><div /></Page>;
    }
    return <ShowPage key={series.Id} series={series} requestedSeasonId={isSeason ? item.Id : undefined} />;
};

export default ShowDetails;
