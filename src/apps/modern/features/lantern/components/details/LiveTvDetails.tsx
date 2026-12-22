import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import React, { type FC, useMemo } from 'react';

import globalize from 'lib/globalize';

import { useRefreshDetails, useSimilarItems } from '../../hooks/useDetailsQueries';
import { useChannelSchedule } from '../../hooks/useLiveTvQueries';
import { useOptimisticItem } from '../../hooks/useOptimisticItem';
import { getEpisodeNumber } from '../../utils/itemText';
import { getAirTime, getAiredPercent } from '../../utils/liveTv';
import { fromProgram } from '../../utils/schedule';
import ItemRow from '../ItemRow';
import CoverHero from './CoverHero';
import DetailsActions from './DetailsActions';
import DetailsHero from './DetailsHero';
import DetailsInfo from './DetailsInfo';
import DetailsPage from './DetailsPage';
import RecordButtons from './RecordButtons';
import Schedule from './Schedule';

/** Lantern's page for a programme in the guide: when and where it's on, watch it now if it is, and record it. */
export const ProgramDetails: FC<{ item: BaseItemDto }> = ({ item: loaded }) => {
    const refresh = useRefreshDetails();
    const { item, onUserDataChange } = useOptimisticItem(loaded);
    const { data: similar } = useSimilarItems(item);
    const facts = useMemo(() => [
        [ getEpisodeNumber(item), item.EpisodeTitle ].filter(Boolean).join(' · '),
        getAirTime(item),
        item.ChannelName
    ].filter((fact): fact is string => Boolean(fact)), [ item ]);

    return (
        <DetailsPage title={item.Name}>
            <DetailsHero item={item} badges={[]} extraFacts={facts}>
                <DetailsActions item={item} onUserDataChange={onUserDataChange} onChanged={refresh}>
                    <RecordButtons item={item} onChanged={refresh} />
                </DetailsActions>
            </DetailsHero>
            <DetailsInfo item={item} />
            <ItemRow title={globalize.translate('HeaderMoreLikeThis')} items={similar} shape='landscape' context='livetv' onChanged={refresh} />
        </DetailsPage>
    );
};

/** Lantern's page for a channel: watch it, and what's on for the days to come. */
export const ChannelDetails: FC<{ item: BaseItemDto }> = ({ item: loaded }) => {
    const refresh = useRefreshDetails();
    const { item, onUserDataChange } = useOptimisticItem(loaded);
    const { data: programs } = useChannelSchedule(item.Id);
    const entries = useMemo(() => (programs ?? []).map(fromProgram), [ programs ]);
    const now = programs?.find(program => getAiredPercent(program) !== undefined);
    const facts = useMemo(() => [
        item.Number ?? undefined,
        now ? `${globalize.translate('HeaderOnNow')}: ${now.Name ?? ''}` : undefined
    ].filter((fact): fact is string => Boolean(fact)), [ item, now ]);

    return (
        <DetailsPage title={item.Name}>
            <CoverHero item={item} extraFacts={facts}>
                <DetailsActions item={item} onUserDataChange={onUserDataChange} onChanged={refresh} />
            </CoverHero>
            <DetailsInfo item={item} />
            <Schedule title={globalize.translate('Schedule')} entries={entries} />
        </DetailsPage>
    );
};
