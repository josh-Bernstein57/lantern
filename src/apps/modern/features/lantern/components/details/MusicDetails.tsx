import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import type { UserItemDataDto } from '@jellyfin/sdk/lib/generated-client/models/user-item-data-dto';
import Box from '@mui/material/Box';
import React, { type FC, useCallback, useEffect, useMemo, useState } from 'react';

import { clearBackdrop } from 'components/backdrop/backdrop';
import Page from 'components/Page';
import { useLayoutMode } from 'components/ui';
import globalize from 'lib/globalize';
import { getDisplayDuration } from 'scripts/datetime';

import { useAlbumTracks, useArtistAlbums, useRefreshDetails, useSimilarItems } from '../../hooks/useDetailsQueries';
import { getTotalTicks } from '../../utils/music';
import ItemRow from '../ItemRow';
import DetailsActions from './DetailsActions';
import DetailsInfo from './DetailsInfo';
import MusicHero from './MusicHero';
import TrackList from './TrackList';

/** A change made with the buttons shows at once, until the item has been refetched. */
function useOptimisticItem(loaded: BaseItemDto) {
    const [ changed, setChanged ] = useState<{ item: BaseItemDto; userData: UserItemDataDto }>();
    const item = useMemo(() => (
        changed?.item === loaded ? { ...loaded, UserData: changed.userData } : loaded
    ), [ changed, loaded ]);
    const onUserDataChange = useCallback((userData: UserItemDataDto | undefined) => {
        setChanged(userData ? { item: loaded, userData } : undefined);
    }, [ loaded ]);
    return { item, onUserDataChange };
}

const AlbumContent: FC<{ album: BaseItemDto; onChanged: () => void }> = ({ album, onChanged }) => {
    const { data: tracks = [] } = useAlbumTracks(album.Id);
    const artist = album.AlbumArtists?.[0];
    const { data: artistAlbums } = useArtistAlbums(artist?.Id);
    const moreByArtist = useMemo(() => artistAlbums?.filter(other => other.Id !== album.Id), [ album.Id, artistAlbums ]);
    const { data: similar } = useSimilarItems(album);

    return (
        <>
            {tracks.length > 0 && <TrackList album={album} tracks={tracks} onChanged={onChanged} />}
            <DetailsInfo item={album} />
            <ItemRow
                title={globalize.translate('MoreFromValue', artist?.Name ?? '')}
                items={artist ? moreByArtist : undefined}
                shape='square'
                context='music'
                onChanged={onChanged}
            />
            <ItemRow title={globalize.translate('HeaderMoreLikeThis')} items={similar} shape='square' context='music' onChanged={onChanged} />
        </>
    );
};

const ArtistContent: FC<{ artist: BaseItemDto; onChanged: () => void }> = ({ artist, onChanged }) => {
    const { data: albums } = useArtistAlbums(artist.Id);
    const { data: appearsOn } = useArtistAlbums(artist.Id, 'appearsOn');
    const { data: similar } = useSimilarItems(artist);

    return (
        <>
            <DetailsInfo item={artist} />
            <ItemRow title={globalize.translate('Albums')} items={albums} shape='square' context='music' onChanged={onChanged} />
            <ItemRow title={globalize.translate('HeaderAppearsOn')} items={appearsOn} shape='square' context='music' onChanged={onChanged} />
            <ItemRow title={globalize.translate('HeaderMoreLikeThis')} items={similar} shape='circle' context='music' onChanged={onChanged} />
        </>
    );
};

/** The facts after an album's year: how many songs, and how long it runs. */
function useAlbumFacts(album: BaseItemDto) {
    const { data: tracks } = useAlbumTracks(album.Type === 'MusicAlbum' ? album.Id : undefined);
    return useMemo(() => {
        if (!tracks?.length) return [];
        const total = getTotalTicks(tracks);
        return [
            tracks.length === 1 ? globalize.translate('ValueOneSong') : globalize.translate('ValueSongCount', tracks.length),
            ...(total ? [ getDisplayDuration(total) ] : [])
        ];
    }, [ tracks ]);
}

/**
 * Lantern's page for an album (cover, artists, songs, then more from the artist) or an artist (photo, biography,
 * albums, albums they appear on, similar artists). Play and Shuffle play all of it; the menu offers an instant mix.
 */
const MusicDetails: FC<{ item: BaseItemDto }> = ({ item: loaded }) => {
    const layout = useLayoutMode();
    const refresh = useRefreshDetails();
    const { item, onUserDataChange } = useOptimisticItem(loaded);
    const isArtist = item.Type === 'MusicArtist';
    const albumFacts = useAlbumFacts(item);

    useEffect(() => {
        clearBackdrop(true);
        window.scrollTo(0, 0);
    }, []);

    return (
        <Page id='lanternDetailsPage' className='lanternDetailsPage' title={item.Name ?? undefined}>
            <Box
                data-theme='dark'
                // Up and Down stay on the page; Left still reaches the side menu (see LanternDetails)
                className='focuscontainer-y'
                sx={{ bgcolor: 'background.default', color: 'text.primary', minHeight: '100vh', pb: '48px' }}
            >
                <MusicHero item={item} extraFacts={albumFacts}>
                    <DetailsActions item={item} canShuffle onUserDataChange={onUserDataChange} onChanged={refresh} />
                </MusicHero>

                {isArtist ?
                    <ArtistContent artist={item} onChanged={refresh} /> :
                    <AlbumContent album={item} onChanged={refresh} />}
                {layout === 'tv' && <Box sx={{ height: '10vh' }} />}
            </Box>
        </Page>
    );
};

export default MusicDetails;
