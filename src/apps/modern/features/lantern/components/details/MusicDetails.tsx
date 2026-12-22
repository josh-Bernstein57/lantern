import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import React, { type FC, useMemo } from 'react';

import { useItem } from 'hooks/useItem';
import globalize from 'lib/globalize';
import { getDisplayDuration } from 'scripts/datetime';

import { useAlbumTracks, useArtistAlbums, useRefreshDetails, useSimilarItems } from '../../hooks/useDetailsQueries';
import { useOptimisticItem } from '../../hooks/useOptimisticItem';
import { getTotalTicks } from '../../utils/music';
import ItemRow from '../ItemRow';
import DetailsActions from './DetailsActions';
import DetailsInfo from './DetailsInfo';
import DetailsPage from './DetailsPage';
import CoverHero from './CoverHero';
import TrackList from './TrackList';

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

/** A song: the album it's on, to go on listening from. */
const SongContent: FC<{ song: BaseItemDto; onChanged: () => void }> = ({ song, onChanged }) => {
    const { data } = useItem(song.AlbumId ?? undefined);
    const album = data as BaseItemDto | undefined;
    const { data: tracks = [] } = useAlbumTracks(song.AlbumId);
    const { data: similar } = useSimilarItems(song);

    return (
        <>
            {album && tracks.length > 0 && <TrackList album={album} tracks={tracks} title={album.Name ?? undefined} onChanged={onChanged} />}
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
    const refresh = useRefreshDetails();
    const { item, onUserDataChange } = useOptimisticItem(loaded);
    const albumFacts = useAlbumFacts(item);

    return (
        <DetailsPage title={item.Name}>
            <CoverHero item={item} extraFacts={albumFacts}>
                <DetailsActions item={item} canShuffle={item.Type !== 'Audio'} onUserDataChange={onUserDataChange} onChanged={refresh} />
            </CoverHero>

            {item.Type === 'MusicArtist' && <ArtistContent artist={item} onChanged={refresh} />}
            {item.Type === 'MusicAlbum' && <AlbumContent album={item} onChanged={refresh} />}
            {item.Type === 'Audio' && <SongContent song={item} onChanged={refresh} />}
        </DetailsPage>
    );
};

export default MusicDetails;
