import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import React from 'react';
import { useSearchParams } from 'react-router-dom';

import layoutManager from 'components/layoutManager';
import Page from 'components/Page';
import ViewManagerPage from 'components/viewManager/ViewManagerPage';
import { useApi } from 'hooks/useApi';
import { useItem } from 'hooks/useItem';

import LanternDetails from '../../features/lantern/components/details/LanternDetails';
import MusicDetails from '../../features/lantern/components/details/MusicDetails';
import PersonDetails from '../../features/lantern/components/details/PersonDetails';
import ShowDetails from '../../features/lantern/components/details/ShowDetails';
import { hasLanternDetails, isMusicPage, isShowPage } from '../../features/lantern/utils/details';

const LegacyDetails = () => (
    <ViewManagerPage controller='itemDetails/index' view='itemDetails/index.html' />
);

/**
 * An item's page. With the Lantern interface on, films, episodes, shows, seasons, albums, artists and people get Lantern's pages; everything else, and items
 * on another server, keep the existing page until Lantern has its own.
 */
const Details = () => {
    const [ searchParams ] = useSearchParams();
    const { user } = useApi();
    const itemId = searchParams.get('id') ?? undefined;
    const serverId = searchParams.get('serverId');
    const isLantern = layoutManager.lantern && Boolean(itemId) && (!serverId || serverId === user?.ServerId);
    const { data, isPending, isError } = useItem(isLantern ? itemId : undefined);
    const item = data as BaseItemDto | undefined;

    if (!isLantern || isError) return <LegacyDetails />;
    // An empty page while the item loads: it hides whichever page was showing before
    if (isPending || !item) return <Page id='lanternDetailsPage' className='lanternDetailsPage'><div /></Page>;
    if (!hasLanternDetails(item)) return <LegacyDetails />;
    if (isShowPage(item)) return <ShowDetails key={item.Id} item={item} />;
    if (isMusicPage(item)) return <MusicDetails key={item.Id} item={item} />;
    if (item.Type === 'Person') return <PersonDetails key={item.Id} item={item} />;
    return <LanternDetails key={item.Id} item={item} />;
};

export default Details;
