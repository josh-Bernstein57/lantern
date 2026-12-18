import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import type { UserItemDataDto } from '@jellyfin/sdk/lib/generated-client/models/user-item-data-dto';
import Box from '@mui/material/Box';
import React, { type FC, useCallback, useEffect, useMemo, useState } from 'react';

import { clearBackdrop } from 'components/backdrop/backdrop';
import Page from 'components/Page';
import { useLayoutMode } from 'components/ui';
import globalize from 'lib/globalize';

import { usePersonItems, useRefreshDetails } from '../../hooks/useDetailsQueries';
import { withoutListedShows } from '../../utils/person';
import ItemRow from '../ItemRow';
import CoverHero from './CoverHero';
import DetailsActions from './DetailsActions';
import DetailsInfo from './DetailsInfo';
import PersonFacts from './PersonFacts';

/**
 * Lantern's page for a person: their photo, birth and death, biography, then what they're in: films, shows, and
 * episodes of other shows (guest spots). Newest first.
 */
const PersonDetails: FC<{ item: BaseItemDto }> = ({ item: loaded }) => {
    const layout = useLayoutMode();
    const refresh = useRefreshDetails();

    // A change made with the buttons shows at once, until the person has been refetched
    const [ changed, setChanged ] = useState<{ item: BaseItemDto; userData: UserItemDataDto }>();
    const person = useMemo(() => (
        changed?.item === loaded ? { ...loaded, UserData: changed.userData } : loaded
    ), [ changed, loaded ]);
    const onUserDataChange = useCallback((userData: UserItemDataDto | undefined) => {
        setChanged(userData ? { item: loaded, userData } : undefined);
    }, [ loaded ]);

    const { data: movies } = usePersonItems(person.Id, BaseItemKind.Movie);
    const { data: shows } = usePersonItems(person.Id, BaseItemKind.Series);
    const { data: episodes } = usePersonItems(person.Id, BaseItemKind.Episode);
    const guestEpisodes = useMemo(() => withoutListedShows(episodes, shows), [ episodes, shows ]);

    useEffect(() => {
        clearBackdrop(true);
        window.scrollTo(0, 0);
    }, []);

    return (
        <Page id='lanternDetailsPage' className='lanternDetailsPage' title={person.Name ?? undefined}>
            <Box
                data-theme='dark'
                // Up and Down stay on the page; Left still reaches the side menu (see LanternDetails)
                className='focuscontainer-y'
                sx={{ bgcolor: 'background.default', color: 'text.primary', minHeight: '100vh', pb: '48px' }}
            >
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
                {layout === 'tv' && <Box sx={{ height: '10vh' }} />}
            </Box>
        </Page>
    );
};

export default PersonDetails;
