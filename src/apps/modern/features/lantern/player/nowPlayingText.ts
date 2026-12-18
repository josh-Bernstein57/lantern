import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';

import { getCardText } from '../utils/itemText';

/** Something the text can link to: enough for appRouter.getRouteUrl. */
export interface TextLink {
    Id: string;
    Name?: string | null;
    Type: string;
    ServerId?: string | null;
}

export interface TextPart {
    text: string;
    link?: TextLink;
}

export interface NowPlayingText {
    title: TextPart;
    /** Shown after one another, separated by commas: the artists of a song, or one line for anything else. */
    subtitle: TextPart[];
}

const linkTo = (id: string | null | undefined, type: string, item: BaseItemDto, name?: string | null) => (
    id ? { Id: id, Type: type, ServerId: item.ServerId, Name: name } : undefined
);

/**
 * The two lines beside the artwork. A song leads with its name (linking to its album) over its artists; an episode
 * with its show over its number and name; anything else with its name over its year.
 */
export function getNowPlayingText(item: BaseItemDto): NowPlayingText {
    const name = item.Name ?? '';

    if (item.Type === 'Audio' || item.MediaType === 'Audio') {
        const artistItems = (item.ArtistItems ?? []).filter(artist => artist.Name);
        const subtitle: TextPart[] = artistItems.length ?
            artistItems.map(artist => ({ text: artist.Name!, link: linkTo(artist.Id, 'MusicArtist', item, artist.Name) })) :
            (item.Artists ?? []).map(artist => ({ text: artist }));
        if (!subtitle.length && item.Album) subtitle.push({ text: item.Album });

        return {
            title: { text: name, link: linkTo(item.AlbumId, 'MusicAlbum', item, item.Album) },
            subtitle
        };
    }

    const { title, subtitle } = getCardText(item);
    const titleLink = item.Type === 'Episode' ?
        linkTo(item.SeriesId, 'Series', item, item.SeriesName) :
        linkTo(item.Id, item.Type ?? 'Video', item, name);
    const line = subtitle ?? (item.ProductionYear ? String(item.ProductionYear) : undefined);

    return {
        title: { text: title, link: titleLink },
        subtitle: line ? [ { text: line } ] : []
    };
}
