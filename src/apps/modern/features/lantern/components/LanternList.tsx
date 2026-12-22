import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { SortOrder } from '@jellyfin/sdk/lib/generated-client/models/sort-order';
import ArrowDownwardRounded from '@mui/icons-material/ArrowDownwardRounded';
import ArrowUpwardRounded from '@mui/icons-material/ArrowUpwardRounded';
import PlayArrowRounded from '@mui/icons-material/PlayArrowRounded';
import ShuffleRounded from '@mui/icons-material/ShuffleRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import AlphabetPicker from 'apps/modern/features/libraries/components/AlphabetPicker';
import { clearBackdrop } from 'components/backdrop/backdrop';
import focusManager from 'components/focusManager';
import Page from 'components/Page';
import { playbackManager } from 'components/playback/playbackmanager';
import { useLayoutMode } from 'components/ui';
import { useItem } from 'hooks/useItem';
import globalize from 'lib/globalize';
import { TV } from 'themes/lantern/tokens';
import type { ItemDto } from 'types/base/models/item-dto';

import { useListItems } from '../hooks/useListItems';
import { canPlayList, getListShape, getListSorts, getTitleKey, type ListRequest, type ListSort, parseListRequest } from '../utils/listRequest';
import { PAGE_GUTTER } from './Billboard';
import TrackPicker from './details/TrackPicker';
import LanternItemsGrid from './LanternItemsGrid';
import LoadMore from './LoadMore';

/** Letters to jump by are worth their room only in a long list. */
const LETTERS_FROM = 100;

const reverse = (order: SortOrder) => (order === SortOrder.Ascending ? SortOrder.Descending : SortOrder.Ascending);

interface ToolbarProps {
    request: ListRequest;
    subject?: BaseItemDto;
    items: BaseItemDto[];
    sorts: ListSort[];
    sort?: ListSort;
    order?: SortOrder;
    play: (isShuffled: boolean) => Promise<void>;
    onSort: (id: string) => void;
    onOrder: () => void;
}

/** Play and shuffle, then how the list is sorted. */
const Toolbar: FC<ToolbarProps> = ({ request, subject, items, sorts, sort, order, play, onSort, onOrder }) => {
    const layout = useLayoutMode();
    const canPlay = canPlayList(request, subject) && items.some(item => playbackManager.canPlay(item));
    const options = useMemo(() => sorts.map(({ id, name }) => ({ id, name: globalize.translate(name) })), [ sorts ]);

    const start = useCallback((isShuffled: boolean) => {
        play(isShuffled).catch((err: unknown) => {
            console.error('[LanternList] failed to play', err);
        });
    }, [ play ]);
    const onPlay = useCallback(() => start(false), [ start ]);
    const onShuffle = useCallback(() => start(true), [ start ]);

    if (!canPlay && !sorts.length) return null;
    return (
        <Box
            role='group'
            aria-label={globalize.translate('LanternActions')}
            sx={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                px: PAGE_GUTTER[layout],
                mt: '4px',
                '&& > *': { mr: '12px', mb: '8px' }
            }}
        >
            {canPlay && (
                <Button variant='contained' startIcon={<PlayArrowRounded />} onClick={onPlay}>
                    {globalize.translate('HeaderPlayAll')}
                </Button>
            )}
            {canPlay && request.source !== 'nextup' && (
                <Button variant='outlined' color='inherit' startIcon={<ShuffleRounded />} onClick={onShuffle}>
                    {globalize.translate('Shuffle')}
                </Button>
            )}
            {sort && (
                <TrackPicker label={globalize.translate('LanternSortBy')} options={options} value={sort.id} onChange={onSort} />
            )}
            {sort && sort.id !== 'random' && (
                <IconButton
                    color='inherit'
                    onClick={onOrder}
                    aria-label={globalize.translate(order === SortOrder.Descending ? 'Descending' : 'Ascending')}
                    title={globalize.translate(order === SortOrder.Descending ? 'Descending' : 'Ascending')}
                >
                    {order === SortOrder.Descending ? <ArrowDownwardRounded /> : <ArrowUpwardRounded />}
                </IconButton>
            )}
        </Box>
    );
};

/** What a tag, a genre or any other list is called. */
const getTitle = (request: ListRequest, subject?: ItemDto) => {
    if (subject?.Name) return subject.Name;
    if (request.tag) return request.tag;
    return request.subjectId ? '' : globalize.translate(getTitleKey(request));
};

/**
 * Everything of one kind, as one long grid that fills in as it's scrolled: a genre, studio, tag or folder, a
 * person's episodes, or what's on now. It takes the existing list page's addresses.
 */
const LanternList: FC<{ searchParams: URLSearchParams }> = ({ searchParams }) => {
    const layout = useLayoutMode();
    const request = useMemo(() => parseListRequest(searchParams), [ searchParams ]);
    const { data, isError: isSubjectMissing } = useItem(request.subjectId);
    const subject = data as BaseItemDto | undefined;

    const sorts = useMemo(() => getListSorts(request, subject), [ request, subject ]);
    const [ picked, setPicked ] = useState<{ id: string; order: SortOrder }>();
    const sort = sorts.find(({ id }) => id === picked?.id) ?? sorts[0];
    const order = picked?.order ?? sort?.order;
    const [ letter, setLetter ] = useState<string | null>();
    const isByName = sort?.id === 'name' || sort?.id === 'folder';

    const options = useMemo(() => ({ sort, order, letter: isByName ? letter : undefined }), [ isByName, letter, order, sort ]);
    const { items, total, isError, hasMore, isLoadingMore, loadMore, refresh, play } = useListItems(
        request, subject, options, !request.subjectId || Boolean(subject)
    );
    const hasLetters = isByName && request.source === 'items' && (total > LETTERS_FROM || Boolean(letter));

    const onSort = useCallback((id: string) => {
        setPicked({ id, order: sorts.find(option => option.id === id)?.order ?? SortOrder.Ascending });
    }, [ sorts ]);
    const onOrder = useCallback(() => {
        if (sort) setPicked({ id: sort.id, order: reverse(order ?? sort.order) });
    }, [ order, sort ]);
    const onLetter = useCallback((value?: string | null) => setLetter(value), []);

    useEffect(() => {
        clearBackdrop(true);
    }, []);

    // The remote starts on the first title
    const contentRef = useRef<HTMLDivElement>(null);
    const hasItems = Boolean(items?.length);
    useEffect(() => {
        if (layout !== 'tv' || !hasItems) return;
        const first = contentRef.current?.querySelector<HTMLElement>('li a, li button');
        if (first && !contentRef.current?.contains(document.activeElement)) focusManager.focus(first);
    }, [ hasItems, layout ]);

    const title = getTitle(request, data);
    const failed = isError || isSubjectMissing;

    return (
        <Page id='lanternListPage' className='lanternListPage' title={title || undefined}>
            <Box ref={contentRef} className='focuscontainer-y' sx={{ pt: layout === 'tv' ? TV.safeAreaY : '16px', pb: '64px' }}>
                <Box sx={{ display: 'flex', alignItems: 'baseline', px: PAGE_GUTTER[layout], mb: '8px' }}>
                    <Typography variant={layout === 'mobile' ? 'h3' : 'h2'} component='h1' sx={{ fontWeight: 700, overflowWrap: 'anywhere', minWidth: 0 }}>
                        {title}
                    </Typography>
                    {total > 0 && <Typography component='span' sx={{ color: 'text.secondary', ml: '12px' }}>{total}</Typography>}
                </Box>
                <Toolbar
                    request={request}
                    subject={subject}
                    items={items ?? []}
                    sorts={sorts}
                    sort={sort}
                    order={order}
                    play={play}
                    onSort={onSort}
                    onOrder={onOrder}
                />
                {hasLetters && <AlphabetPicker value={letter} onChange={onLetter} />}

                {!items && !failed && (
                    <Box sx={{ display: 'flex', justifyContent: 'center', py: '48px' }}>
                        <CircularProgress aria-label={globalize.translate('Loading')} />
                    </Box>
                )}
                {(failed || items?.length === 0) && (
                    <Typography role='status' sx={{ px: PAGE_GUTTER[layout], py: '32px', color: 'text.secondary' }}>
                        {globalize.translate(failed ? 'LanternListFailed' : 'MessageNoItemsAvailable')}
                    </Typography>
                )}
                {hasItems && (
                    <LanternItemsGrid
                        items={items!}
                        viewType='list'
                        shape={getListShape(request)}
                        label={title}
                        hasAlphabetPicker={hasLetters}
                        onChanged={refresh}
                    />
                )}
                <LoadMore hasMore={hasMore} isLoading={isLoadingMore} onLoadMore={loadMore} />
            </Box>
        </Page>
    );
};

export default LanternList;
