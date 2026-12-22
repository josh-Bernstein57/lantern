import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { CollectionType } from '@jellyfin/sdk/lib/generated-client/models/collection-type';
import { MediaType } from '@jellyfin/sdk/lib/generated-client/models/media-type';
import React, { type FC } from 'react';

import { appRouter } from 'components/router/appRouter';
import type { CardShape } from 'components/ui';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { useLatestRow, useNextUpRow, useResumeRow, useWatchlist, useWatchRow } from '../hooks/useHomeQueries';
import type { LanternSection } from '../utils/homeSections';
import { HISTORY_HREF, MY_LIST_HREF } from '../utils/navigation';
import ItemRow from './ItemRow';
import { ActiveRecordingsRow, LiveTvRow } from './LiveTvRows';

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
    return <ItemRow title={globalize.translate(title)} items={data?.Items} shape={shape} row={kind === 'resume' ? 'watch' : undefined} onChanged={onChanged} />;
};

/** What to watch next, whether it's under way or the show's next episode. */
const WatchRow: FC<RowProps> = ({ onChanged }) => (
    <ItemRow
        title={globalize.translate('HeaderContinueWatching')}
        items={useWatchRow()}
        shape='landscape'
        seeAllHref={HISTORY_HREF}
        row='watch'
        onChanged={onChanged}
    />
);

const NextUpRow: FC<RowProps> = ({ onChanged }) => {
    const { serverId } = useApi();
    const { data } = useNextUpRow();
    return (
        <ItemRow
            title={globalize.translate('NextUp')}
            items={data?.Items}
            shape='landscape'
            seeAllHref={appRouter.getRouteUrl('nextup', { serverId })}
            row='watch'
            onChanged={onChanged}
        />
    );
};

const MyListRow: FC<RowProps> = ({ onChanged }) => {
    const { data } = useWatchlist();
    return (
        <ItemRow
            title={globalize.translate('LanternMyList')}
            items={data}
            shape='portrait'
            seeAllHref={MY_LIST_HREF}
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
                    case 'watch':
                        return <WatchRow key={section} onChanged={onChanged} />;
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
                    case 'livetv':
                        return <LiveTvRow key={section} onChanged={onChanged} />;
                    case 'activerecordings':
                        return <ActiveRecordingsRow key={section} onChanged={onChanged} />;
                    default:
                        return null;
                }
            })}
        </>
    );
};

export default HomeRows;
