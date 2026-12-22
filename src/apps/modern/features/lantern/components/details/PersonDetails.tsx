import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import React, { type FC, useMemo } from 'react';

import globalize from 'lib/globalize';

import { usePersonItems, useRefreshDetails } from '../../hooks/useDetailsQueries';
import { useOptimisticItem } from '../../hooks/useOptimisticItem';
import { withoutListedShows } from '../../utils/person';
import ItemRow from '../ItemRow';
import CoverHero from './CoverHero';
import DetailsActions from './DetailsActions';
import DetailsInfo from './DetailsInfo';
import DetailsPage from './DetailsPage';
import PersonFacts from './PersonFacts';

/**
 * Lantern's page for a person: their photo, birth and death, biography, then what they're in: films, shows, and
 * episodes of other shows (guest spots). Newest first.
 */
const PersonDetails: FC<{ item: BaseItemDto }> = ({ item: loaded }) => {
    const refresh = useRefreshDetails();
    const { item: person, onUserDataChange } = useOptimisticItem(loaded);
    const { data: movies } = usePersonItems(person.Id, BaseItemKind.Movie);
    const { data: shows } = usePersonItems(person.Id, BaseItemKind.Series);
    const { data: episodes } = usePersonItems(person.Id, BaseItemKind.Episode);
    const guestEpisodes = useMemo(() => withoutListedShows(episodes, shows), [ episodes, shows ]);

    return (
        <DetailsPage title={person.Name}>
            <CoverHero item={person} facts={<PersonFacts person={person} />}>
                <DetailsActions item={person} onUserDataChange={onUserDataChange} onChanged={refresh} />
            </CoverHero>

            <DetailsInfo item={person} />
            <ItemRow title={globalize.translate('TypeOptionPluralMovie')} items={movies} shape='portrait' context='movies' onChanged={refresh} />
            <ItemRow title={globalize.translate('TypeOptionPluralSeries')} items={shows} shape='portrait' context='tvshows' onChanged={refresh} />
            <ItemRow
                title={globalize.translate('TypeOptionPluralEpisode')}
                items={guestEpisodes}
                shape='landscape'
                context='tvshows'
                onChanged={refresh}
            />
        </DetailsPage>
    );
};

export default PersonDetails;
