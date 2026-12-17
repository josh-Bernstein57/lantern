import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { CollectionType } from '@jellyfin/sdk/lib/generated-client/models/collection-type';
import { MediaType } from '@jellyfin/sdk/lib/generated-client/models/media-type';
import React, { type FC } from 'react';

import { appRouter } from 'components/router/appRouter';
import { type CardShape, MediaRow, useLayoutMode } from 'components/ui';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { useFavoritesRow, useLatestRow, useNextUpRow, useResumeRow } from '../hooks/useHomeQueries';
import type { LanternSection } from '../utils/homeSections';
import { PAGE_GUTTER } from './Billboard';
import ItemCard from './ItemCard';

/** Libraries that don't get a "Recently added" row, as on the legacy home screen. */
const NO_LATEST_ROW: string[] = [
    CollectionType.Playlists,
    CollectionType.Livetv,
    CollectionType.Boxsets,
    'channels',
    CollectionType.Folders
];

/** Posters for films, shows and books; squares for music; wide thumbnails for everything else. */
export const getLatestShape = (collectionType?: string | null): CardShape => {
    switch (collectionType) {
        case CollectionType.Movies:
        case CollectionType.Tvshows:
        case CollectionType.Books:
            return 'portrait';
        case CollectionType.Music:
        case CollectionType.Homevideos:
            return 'square';
        default:
            return 'landscape';
    }
};

interface ItemRowProps {
    title: string;
    items?: BaseItemDto[] | null;
    shape: CardShape;
    seeAllHref?: string;
    onChanged: () => void;
}

/** A titled row of server items. Rows with nothing in them aren't shown. */
const ItemRow: FC<ItemRowProps> = ({ title, items, shape, seeAllHref, onChanged }) => {
    const layout = useLayoutMode();
    if (!items?.length) return null;

    return (
        <MediaRow
            title={title}
            shape={shape}
            seeAllHref={layout === 'tv' ? undefined : seeAllHref}
            gutter={layout === 'tv' ? undefined : PAGE_GUTTER[layout]}
        >
            {items.map(item => (
                <ItemCard key={item.Id} item={item} shape={shape} onChanged={onChanged} />
            ))}
        </MediaRow>
    );
};

interface RowProps {
    onChanged: () => void;
}

const RESUME_ROWS = {
    resume: { mediaType: MediaType.Video, title: 'HeaderContinueWatching', shape: 'landscape' },
    resumeaudio: { mediaType: MediaType.Audio, title: 'HeaderContinueListening', shape: 'square' },
    resumebook: { mediaType: MediaType.Book, title: 'HeaderContinueReading', shape: 'portrait' }
} as const;

const ResumeRow: FC<RowProps & { kind: keyof typeof RESUME_ROWS }> = ({ kind, onChanged }) => {
    const { mediaType, title, shape } = RESUME_ROWS[kind];
    const { data } = useResumeRow(mediaType);
    return <ItemRow title={globalize.translate(title)} items={data?.Items} shape={shape} onChanged={onChanged} />;
};

const NextUpRow: FC<RowProps> = ({ onChanged }) => {
    const { serverId } = useApi();
    const { data } = useNextUpRow();
    return (
        <ItemRow
            title={globalize.translate('NextUp')}
            items={data?.Items}
            shape='landscape'
            seeAllHref={appRouter.getRouteUrl('nextup', { serverId })}
            onChanged={onChanged}
        />
    );
};

const MyListRow: FC<RowProps> = ({ onChanged }) => {
    const { data } = useFavoritesRow();
    return (
        <ItemRow
            title={globalize.translate('LanternMyList')}
            items={data}
            shape='portrait'
            seeAllHref='#/home?tab=1'
            onChanged={onChanged}
        />
    );
};

const LatestRow: FC<RowProps & { view: BaseItemDto }> = ({ view, onChanged }) => {
    const { data } = useLatestRow(view.Id!);
    return (
        <ItemRow
            title={globalize.translate('LatestFromLibrary', view.Name ?? '')}
            items={data}
            shape={getLatestShape(view.CollectionType)}
            seeAllHref={appRouter.getRouteUrl(view, { section: 'latest' })}
            onChanged={onChanged}
        />
    );
};

const LibrariesRow: FC<RowProps & { views: BaseItemDto[] }> = ({ views, onChanged }) => (
    <ItemRow title={globalize.translate('HeaderMyMedia')} items={views} shape='landscape' onChanged={onChanged} />
);

interface HomeRowsProps {
    sections: LanternSection[];
    views: BaseItemDto[];
    onChanged: () => void;
}

/** Home's rows, in the order the user set in Settings → Home. */
const HomeRows: FC<HomeRowsProps> = ({ sections, views, onChanged }) => {
    const { user } = useApi();
    const excluded = user?.Configuration?.LatestItemsExcludes ?? [];
    const latestViews = views.filter(view => (
        view.Id && !excluded.includes(view.Id) && !NO_LATEST_ROW.includes(view.CollectionType ?? '')
    ));

    return (
        <>
            {sections.map(section => {
                switch (section) {
                    case 'resume':
                    case 'resumeaudio':
                    case 'resumebook':
                        return <ResumeRow key={section} kind={section} onChanged={onChanged} />;
                    case 'nextup':
                        return <NextUpRow key={section} onChanged={onChanged} />;
                    case 'mylist':
                        return <MyListRow key={section} onChanged={onChanged} />;
                    case 'libraries':
                        return <LibrariesRow key={section} views={views} onChanged={onChanged} />;
                    case 'latest':
                        return (
                            <React.Fragment key={section}>
                                {latestViews.map(view => (
                                    <LatestRow key={view.Id} view={view} onChanged={onChanged} />
                                ))}
                            </React.Fragment>
                        );
                    default:
                        // Live TV and recordings come in a later slice of Phase 3; until then they use the
                        // legacy home screen (turn the Lantern interface off)
                        return null;
                }
            })}
        </>
    );
};

export default HomeRows;
