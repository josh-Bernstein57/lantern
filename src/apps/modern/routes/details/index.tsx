import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import React, { type FC } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';

import layoutManager from 'components/layoutManager';
import Page from 'components/Page';
import ViewManagerPage from 'components/viewManager/ViewManagerPage';
import { useApi } from 'hooks/useApi';
import { useItem } from 'hooks/useItem';

import BookDetails from '../../features/lantern/components/details/BookDetails';
import CollectionDetails from '../../features/lantern/components/details/CollectionDetails';
import LanternDetails from '../../features/lantern/components/details/LanternDetails';
import { ChannelDetails, ProgramDetails } from '../../features/lantern/components/details/LiveTvDetails';
import MusicDetails from '../../features/lantern/components/details/MusicDetails';
import PersonDetails from '../../features/lantern/components/details/PersonDetails';
import PhotoDetails from '../../features/lantern/components/details/PhotoDetails';
import PlaylistDetails from '../../features/lantern/components/details/PlaylistDetails';
import SeriesTimerDetails from '../../features/lantern/components/details/SeriesTimerDetails';
import ShowDetails from '../../features/lantern/components/details/ShowDetails';
import { hasLanternDetails, isListPage } from '../../features/lantern/utils/details';

const LegacyDetails = () => (
    <ViewManagerPage controller='itemDetails/index' view='itemDetails/index.html' />
);

/** The page for each kind of item. Films, episodes, other videos and recordings share the last one. */
const PAGES: Partial<Record<string, FC<{ item: BaseItemDto }>>> = {
    Series: ShowDetails,
    Season: ShowDetails,
    MusicAlbum: MusicDetails,
    MusicArtist: MusicDetails,
    Audio: MusicDetails,
    Person: PersonDetails,
    BoxSet: CollectionDetails,
    Playlist: PlaylistDetails,
    Book: BookDetails,
    AudioBook: BookDetails,
    Photo: PhotoDetails,
    Program: ProgramDetails,
    LiveTvProgram: ProgramDetails,
    TvChannel: ChannelDetails,
    LiveTvChannel: ChannelDetails
};

/**
 * An item's page. With the Lantern interface on, Lantern's page for its kind; the existing page for the few kinds
 * without one, for items on another server, and with the interface off.
 */
const Details = () => {
    const [ searchParams ] = useSearchParams();
    const { user } = useApi();
    const itemId = searchParams.get('id') ?? undefined;
    const seriesTimerId = searchParams.get('seriesTimerId');
    const serverId = searchParams.get('serverId');
    const isLantern = layoutManager.lantern && (!serverId || !user || serverId === user.ServerId);
    const { data, isPending, isError } = useItem(isLantern ? itemId : undefined);
    const item = data as BaseItemDto | undefined;

    if (isLantern && seriesTimerId) return <SeriesTimerDetails key={seriesTimerId} id={seriesTimerId} serverId={serverId} />;
    if (!isLantern || !itemId || isError) return <LegacyDetails />;
    // An empty page while the item loads: it hides whichever page was showing before
    if (isPending || !item) return <Page id='lanternDetailsPage' className='lanternDetailsPage'><div /></Page>;
    // Folders and photo albums are lists, not things with a page
    if (isListPage(item)) return <Navigate replace to={`/list?parentId=${item.Id}&serverId=${item.ServerId}`} />;
    if (!hasLanternDetails(item)) return <LegacyDetails />;
    const ItemPage = PAGES[item.Type ?? ''] ?? LanternDetails;
    return <ItemPage key={item.Id} item={item} />;
};

export default Details;
