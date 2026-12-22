import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { clearBackdrop } from 'components/backdrop/backdrop';
import focusManager from 'components/focusManager';
import layoutManager from 'components/layoutManager';
import Page from 'components/Page';
import { type CardShape, useLayoutMode, VirtualMediaGrid } from 'components/ui';
import globalize from 'lib/globalize';
import { TV } from 'themes/lantern/tokens';

import { useFavorites, useHistory, useWatchlist } from '../hooks/useHomeQueries';
import { useRefreshHome } from '../hooks/useRefreshHome';
import { useToggleWatchlist } from '../hooks/useToggleWatchlist';
import { isOnWatchlist } from '../utils/watchlist';
import { groupByDay } from '../utils/watchRow';
import { PAGE_GUTTER } from './Billboard';
import ItemCard from './ItemCard';
import ItemRow from './ItemRow';
import PillTabs from './PillTabs';

type View = 'watchlist' | 'favorites' | 'history';

const FAVORITE_ROWS: { kind: BaseItemKind; title: string; shape: CardShape }[] = [
    { kind: BaseItemKind.Movie, title: 'Movies', shape: 'portrait' },
    { kind: BaseItemKind.Series, title: 'Shows', shape: 'portrait' },
    { kind: BaseItemKind.Episode, title: 'Episodes', shape: 'landscape' },
    { kind: BaseItemKind.Video, title: 'HeaderVideos', shape: 'landscape' },
    { kind: BaseItemKind.BoxSet, title: 'Collections', shape: 'portrait' },
    { kind: BaseItemKind.Playlist, title: 'Playlists', shape: 'square' },
    { kind: BaseItemKind.Person, title: 'People', shape: 'portrait' },
    { kind: BaseItemKind.MusicArtist, title: 'Artists', shape: 'square' },
    { kind: BaseItemKind.MusicAlbum, title: 'Albums', shape: 'square' },
    { kind: BaseItemKind.Audio, title: 'Songs', shape: 'square' },
    { kind: BaseItemKind.Book, title: 'Books', shape: 'portrait' }
];

const HISTORY_STEP = 60;

const getKey = (item: BaseItemDto) => item.Id!;

const Empty: FC<{ children: React.ReactNode }> = ({ children }) => {
    const layout = useLayoutMode();
    return <Box sx={{ px: PAGE_GUTTER[layout], py: '32px', color: 'text.secondary', maxWidth: 640 }}>{children}</Box>;
};

/** People coming from favourites get one press to bring them over: My List used to show those. */
const CopyFavorites: FC<{ onChanged: () => void }> = ({ onChanged }) => {
    const { data: films = [] } = useFavorites(BaseItemKind.Movie);
    const { data: shows = [] } = useFavorites(BaseItemKind.Series);
    const { mutateAsync: toggle } = useToggleWatchlist();
    const [ isCopying, setIsCopying ] = useState(false);
    const titles = useMemo(
        () => [ ...films, ...shows ].filter(item => !item.UserData?.Played && !isOnWatchlist(item)),
        [ films, shows ]
    );

    const onCopy = useCallback(() => {
        setIsCopying(true);
        Promise.all(titles.map(item => toggle(item)))
            .catch((err: unknown) => {
                console.error('[Lantern] failed to copy favourites', err);
            })
            .finally(() => {
                setIsCopying(false);
                onChanged();
            });
    }, [ onChanged, titles, toggle ]);

    if (!titles.length) return null;
    return (
        <Button variant='contained' onClick={onCopy} disabled={isCopying} sx={{ mt: 2 }}>
            {globalize.translate('LanternCopyFavorites')}
        </Button>
    );
};

const Watchlist: FC<{ onChanged: () => void }> = ({ onChanged }) => {
    const layout = useLayoutMode();
    const { data: items } = useWatchlist();
    const renderItem = useCallback((item: BaseItemDto) => <ItemCard item={item} shape='portrait' onChanged={onChanged} />, [ onChanged ]);

    if (!items) return null;
    if (!items.length) {
        return (
            <Empty>
                <Typography>{globalize.translate('LanternEmptyMyList')}</Typography>
                <CopyFavorites onChanged={onChanged} />
            </Empty>
        );
    }
    return (
        <Box sx={{ px: layout === 'tv' ? TV.safeAreaX : PAGE_GUTTER[layout], pt: '16px' }}>
            <VirtualMediaGrid aria-label={globalize.translate('LanternMyList')} items={items} getKey={getKey} shape='portrait' renderItem={renderItem} />
        </Box>
    );
};

const FavoriteRow: FC<{ kind: BaseItemKind; title: string; shape: CardShape; onChanged: () => void }> = ({ kind, title, shape, onChanged }) => {
    const { data } = useFavorites(kind);
    return <ItemRow title={globalize.translate(title)} items={data} shape={shape} onChanged={onChanged} />;
};

const Favorites: FC<{ onChanged: () => void }> = ({ onChanged }) => (
    // The message stands in while every row is empty: rows with nothing in them aren't drawn
    <Box sx={{ '& > .lanternNoFavorites': { display: 'none' }, '& > .lanternNoFavorites:only-child': { display: 'block' } }}>
        {FAVORITE_ROWS.map(row => <FavoriteRow key={row.kind} {...row} onChanged={onChanged} />)}
        <Box className='lanternNoFavorites'><Empty><Typography>{globalize.translate('MessageNoFavoritesAvailable')}</Typography></Empty></Box>
    </Box>
);

const formatDay = (day: Date) => {
    const today = new Date();
    const daysAgo = Math.round((new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime() - day.getTime()) / 86400000);
    if (daysAgo === 0) return globalize.translate('LanternToday');
    if (daysAgo === 1) return globalize.translate('Yesterday');
    return day.toLocaleDateString(globalize.getCurrentDateTimeLocale(), {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        ...(day.getFullYear() !== today.getFullYear() && { year: 'numeric' })
    });
};

const History: FC<{ onChanged: () => void }> = ({ onChanged }) => {
    const layout = useLayoutMode();
    const [ limit, setLimit ] = useState(HISTORY_STEP);
    const { data: items } = useHistory(limit);
    const days = useMemo(() => groupByDay(items ?? []), [ items ]);
    const onMore = useCallback(() => setLimit(current => current + HISTORY_STEP), []);

    if (!items) return null;
    if (!items.length) return <Empty><Typography>{globalize.translate('LanternEmptyHistory')}</Typography></Empty>;
    return (
        <>
            {days.map(({ day, items: watched }) => (
                <ItemRow key={day.getTime()} title={formatDay(day)} items={watched} shape='landscape' preferEpisodeImage onChanged={onChanged} />
            ))}
            {items.length >= limit && (
                <Box sx={{ px: PAGE_GUTTER[layout], py: '16px' }}>
                    <Button variant='outlined' color='inherit' onClick={onMore}>{globalize.translate('LanternShowMore')}</Button>
                </Box>
            )}
        </>
    );
};

const VIEWS = { watchlist: Watchlist, favorites: Favorites, history: History };
const isView = (value: string | null): value is View => Boolean(value && value in VIEWS);

/** My List: what to watch, the user's favourites, and what they've watched. */
const LanternMyList: FC = () => {
    const layout = useLayoutMode();
    const onChanged = useRefreshHome();
    const contentRef = useRef<HTMLDivElement>(null);
    const [ searchParams, setSearchParams ] = useSearchParams();
    const requested = searchParams.get('view');
    const view: View = isView(requested) ? requested : 'watchlist';
    const Content = VIEWS[view];

    const tabs = useMemo(() => [
        { id: 'watchlist', name: globalize.translate('LanternMyList') },
        { id: 'favorites', name: globalize.translate('Favorites') },
        { id: 'history', name: globalize.translate('LanternHistory') }
    ], []);
    const onSelect = useCallback((id: string) => {
        setSearchParams(previous => {
            const next = new URLSearchParams(previous);
            next.set('view', id);
            return next;
        }, { replace: true });
    }, [ setSearchParams ]);

    useEffect(() => {
        clearBackdrop(true);
        // The remote starts on the open list's button
        const selected = contentRef.current?.querySelector<HTMLElement>('[aria-pressed=true]');
        if (layoutManager.tv && selected) focusManager.focus(selected);
    }, []);

    return (
        <Page id='lanternMyListPage' className='lanternMyListPage' title={globalize.translate('LanternMyList')} isBackButtonEnabled={false}>
            <Box ref={contentRef} className='focuscontainer-y' sx={{ pt: layout === 'tv' ? TV.safeAreaY : '16px', pb: '64px' }}>
                <Typography variant={layout === 'mobile' ? 'h3' : 'h2'} component='h1' sx={{ px: PAGE_GUTTER[layout], fontWeight: 700, mb: '8px' }}>
                    {tabs.find(tab => tab.id === view)?.name}
                </Typography>
                <PillTabs label={globalize.translate('LanternMyList')} tabs={tabs} selectedId={view} onSelect={onSelect} />
                <Content onChanged={onChanged} />
            </Box>
        </Page>
    );
};

export default LanternMyList;
