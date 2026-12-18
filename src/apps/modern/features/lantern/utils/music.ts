import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';

/** The total length of some tracks, in ticks. */
export function getTotalTicks(tracks: BaseItemDto[]) {
    return tracks.reduce((total, track) => total + (track.RunTimeTicks ?? 0), 0);
}

/**
 * A track's artists, when they aren't just the album's own (a guest, a compilation): otherwise there's nothing to
 * add under the track's name.
 */
export function getGuestArtists(track: BaseItemDto, album: BaseItemDto) {
    const albumArtists = new Set((album.AlbumArtists ?? []).map(artist => artist.Name?.toLowerCase()));
    if (album.AlbumArtist) albumArtists.add(album.AlbumArtist.toLowerCase());
    const artists = (track.ArtistItems ?? []).map(artist => artist.Name).concat(track.ArtistItems?.length ? [] : track.Artists ?? []);
    const names = artists.filter((name): name is string => !!name);
    return names.every(name => albumArtists.has(name.toLowerCase())) ? [] : names;
}

export interface Disc {
    /** The disc number, or undefined when the album has only one. */
    number?: number;
    tracks: BaseItemDto[];
}

/** Tracks grouped by disc, in the order given. An album on one disc is one group with no number. */
export function groupByDisc(tracks: BaseItemDto[]): Disc[] {
    const discs: Disc[] = [];
    tracks.forEach(track => {
        const number = track.ParentIndexNumber ?? 1;
        const last = discs[discs.length - 1];
        if (last && last.number === number) {
            last.tracks.push(track);
        } else {
            discs.push({ number, tracks: [ track ] });
        }
    });
    return discs.length > 1 ? discs : discs.map(disc => ({ tracks: disc.tracks }));
}
