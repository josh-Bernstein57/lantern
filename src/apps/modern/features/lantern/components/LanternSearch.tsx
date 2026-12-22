import type { CollectionType } from '@jellyfin/sdk/lib/generated-client/models/collection-type';
import CloseRounded from '@mui/icons-material/CloseRounded';
import SearchRounded from '@mui/icons-material/SearchRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import InputBase from '@mui/material/InputBase';
import Typography from '@mui/material/Typography';
import React, { type ChangeEvent, type FC, useCallback, useEffect, useRef, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useDebounceValue } from 'usehooks-ts';

import { useSearchItems } from 'apps/legacy/features/search/api/useSearchItems';
import AlphaPicker from 'components/alphaPicker/AlphaPickerComponent';
import focusManager from 'components/focusManager';
import layoutManager from 'components/layoutManager';
import Page from 'components/Page';
import { MediaGrid, MediaRow, useLayoutMode } from 'components/ui';
import useSearchParam from 'hooks/useSearchParam';
import globalize from 'lib/globalize';
import browser from 'scripts/browser';
import { MOTION, RADIUS, TV } from 'themes/lantern/tokens';

import { useGenresAndTags } from '../hooks/useGenresAndTags';
import { useSearchSuggestions } from '../hooks/useSearchSuggestions';
import SearchExtras, { useSearchExtras } from '../plugin/SearchExtras';
import { getSearchShape } from '../utils/searchShape';
import { PAGE_GUTTER } from './Billboard';
import ItemCard from './ItemCard';

/** Results update this long after the last keystroke, so each letter doesn't send a search. */
const SEARCH_DELAY_MS = 500;

/** Space at each edge of the page, matching Home. */
const useGutter = () => {
    const layout = useLayoutMode();
    return layout === 'tv' ? TV.safeAreaX : PAGE_GUTTER[layout];
};

const noop = () => { /* nothing to refetch: search results aren't changed from their cards */ };

interface SearchBoxProps {
    query: string;
    onChange: (query: string) => void;
}

/** One large search field. It gets focus on arrival, on TV too, so the remote or keyboard can type at once. */
const SearchBox: FC<SearchBoxProps> = ({ query, onChange }) => {
    const layout = useLayoutMode();
    const inputRef = useRef<HTMLInputElement>(null);
    const isTv = layout === 'tv';

    useEffect(() => {
        const input = inputRef.current;
        if (!input) return;
        if (isTv) focusManager.focus(input);
        else input.focus({ preventScroll: true });
    }, [ isTv ]);

    const onInput = useCallback((event: ChangeEvent<HTMLInputElement>) => onChange(event.target.value), [ onChange ]);
    const onClear = useCallback(() => {
        onChange('');
        inputRef.current?.focus();
    }, [ onChange ]);

    // TVs without a system keyboard get the on-screen letter picker, as before
    const onAlphaPicked = useCallback((event: Event) => {
        const value = (event as CustomEvent<{ value: string }>).detail.value;
        onChange(value === 'backspace' ? query.slice(0, -1) : query + value);
    }, [ onChange, query ]);

    return (
        <Box>
            <Box
                sx={theme => ({
                    display: 'flex',
                    alignItems: 'center',
                    px: isTv ? '24px' : '16px',
                    minHeight: isTv ? TV.minTarget + 16 : { desktop: 64, mobile: 52 }[layout],
                    borderRadius: `${RADIUS.md}px`,
                    bgcolor: 'rgba(255, 255, 255, 0.08)',
                    border: '2px solid transparent',
                    transition: `border-color ${MOTION.durationFast}ms ${MOTION.easingStandard}, background-color ${MOTION.durationFast}ms ${MOTION.easingStandard}`,
                    '&:focus-within': { borderColor: 'primary.main', bgcolor: 'rgba(255, 255, 255, 0.12)' },
                    ...theme.applyStyles('light', {
                        bgcolor: 'rgba(0, 0, 0, 0.05)',
                        '&:focus-within': { borderColor: 'primary.main', bgcolor: 'rgba(0, 0, 0, 0.07)' }
                    })
                })}
            >
                <SearchRounded aria-hidden sx={{ fontSize: isTv ? 40 : 28, opacity: 0.72, mr: isTv ? '20px' : '12px' }} />
                <InputBase
                    inputRef={inputRef}
                    value={query}
                    onChange={onInput}
                    placeholder={globalize.translate('LanternSearchPlaceholder')}
                    fullWidth
                    inputProps={{
                        id: 'searchTextInput',
                        type: 'search',
                        autoComplete: 'off',
                        // Lets the app's keyboard handling know arrow keys move the caret here
                        'data-keyboard': 'true',
                        'aria-label': globalize.translate('Search')
                    }}
                    sx={{
                        fontSize: isTv ? '2rem' : { desktop: '1.5rem', mobile: '1.125rem' }[layout],
                        fontWeight: 500,
                        '& input::-webkit-search-cancel-button': { display: 'none' }
                    }}
                />
                {query && !isTv && (
                    <IconButton aria-label={globalize.translate('LanternClearSearch')} onClick={onClear} edge='end'>
                        <CloseRounded />
                    </IconButton>
                )}
            </Box>
            {layoutManager.tv && !browser.tv && <AlphaPicker onAlphaPicked={onAlphaPicked} />}
        </Box>
    );
};

const SectionTitle: FC<{ children: string }> = ({ children }) => (
    <Typography component='h2' variant='h6' sx={{ fontWeight: 700, mb: '12px' }}>{children}</Typography>
);

/** As many genres and tags as fit on a couple of lines. */
const MAX_SUBJECTS = 24;

/** Genres and tags as buttons to their lists: those that match what's typed, or the genres to browse. */
const Subjects: FC<{ query: string; parentId?: string }> = ({ query, parentId }) => {
    const { data } = useGenresAndTags(parentId);
    const layout = useLayoutMode();
    const gutter = useGutter();
    const wanted = query.trim().toLowerCase();
    const subjects = useMemo(() => (data ?? [])
        .filter(({ kind, name }) => (wanted ? name.toLowerCase().includes(wanted) : kind === 'genre'))
        .slice(0, MAX_SUBJECTS), [ data, wanted ]);
    if (!subjects.length) return null;

    return (
        <Box component='section' sx={{ px: gutter, mb: '24px' }}>
            <SectionTitle>{globalize.translate(wanted ? 'LanternGenresAndTags' : 'Genres')}</SectionTitle>
            <Box className='focuscontainer-x' sx={{ display: 'flex', flexWrap: 'wrap', '&& > *': { mr: '8px', mb: '8px' } }}>
                {subjects.map(({ name, href }) => (
                    <Button
                        key={href}
                        href={href}
                        color='inherit'
                        variant='outlined'
                        sx={{ borderRadius: '999px', textTransform: 'none', fontWeight: 600, fontSize: layout === 'tv' ? '1.2rem' : undefined }}
                    >
                        {name}
                    </Button>
                ))}
            </Box>
        </Box>
    );
};

/** Artwork to browse before typing anything. */
const Suggestions: FC<{ parentId?: string }> = ({ parentId }) => {
    const { data, isPending } = useSearchSuggestions(parentId);
    const gutter = useGutter();
    if (isPending) return <Busy />;
    if (!data?.length) return null;
    const title = globalize.translate('Suggestions');

    return (
        <Box component='section' sx={{ px: gutter }}>
            <SectionTitle>{title}</SectionTitle>
            <MediaGrid aria-label={title} shape='portrait'>
                {data.map(item => <ItemCard key={item.Id} item={item} shape='portrait' onChanged={noop} />)}
            </MediaGrid>
        </Box>
    );
};

const Busy: FC = () => (
    <Box sx={{ display: 'flex', justifyContent: 'center', py: '48px' }}>
        <CircularProgress aria-label={globalize.translate('Loading')} />
    </Box>
);

interface ResultsProps {
    query: string;
    parentId?: string;
    collectionType?: CollectionType;
    /** Something else was found, so there's no need to say that nothing was. */
    hasMore: boolean;
}

/** One row per kind of result: films, shows, episodes, people and so on. */
const Results: FC<ResultsProps> = ({ query, parentId, collectionType, hasMore }) => {
    const { data, isPending } = useSearchItems(parentId, collectionType, query.trim());
    const layout = useLayoutMode();
    const gutter = useGutter();

    if (isPending) return <Busy />;

    if (!data?.length) {
        if (hasMore) return null;
        return (
            <Box sx={{ px: gutter, py: '48px', textAlign: 'center' }} role='status'>
                <Typography variant='h6' component='p'>{globalize.translate('SearchResultsEmpty', query)}</Typography>
                {collectionType && (
                    <Button
                        component={Link}
                        to={`/search?query=${encodeURIComponent(query)}`}
                        variant='outlined'
                        sx={{ mt: '16px' }}
                    >
                        {globalize.translate('RetryWithGlobalSearch')}
                    </Button>
                )}
            </Box>
        );
    }

    return (
        <>
            {data.map(section => {
                const shape = getSearchShape(section.items);
                return (
                    <MediaRow
                        // Each kind of result appears once
                        key={section.title}
                        title={globalize.translate(section.title)}
                        shape={shape}
                        gutter={layout === 'tv' ? undefined : gutter}
                    >
                        {section.items.map(item => (
                            <ItemCard
                                key={item.Id}
                                item={item}
                                shape={shape}
                                onChanged={noop}
                                context={collectionType}
                            />
                        ))}
                    </MediaRow>
                );
            })}
        </>
    );
};

/**
 * Search in the Lantern interface. The query lives in the URL, so Back returns to the same results.
 * Searching from a library (`parentId`, `collectionType`) keeps to that library.
 */
const LanternSearch: FC = () => {
    const [ searchParams ] = useSearchParams();
    const parentId = searchParams.get('parentId') || undefined;
    const collectionType = (searchParams.get('collectionType') || undefined) as CollectionType | undefined;
    const [ query, setQuery ] = useSearchParam('query');
    const [ debouncedQuery ] = useDebounceValue(query, SEARCH_DELAY_MS);
    const layout = useLayoutMode();
    const gutter = useGutter();
    const extras = useSearchExtras(debouncedQuery, !parentId && !collectionType);

    return (
        <Page
            id='searchPage'
            title={globalize.translate('Search')}
            className='lanternSearchPage'
        >
            <Box sx={{ pt: layout === 'tv' ? TV.safeAreaY : '24px', pb: '48px' }}>
                <Box sx={{ px: gutter, mb: layout === 'tv' ? '40px' : '32px', maxWidth: 960 }}>
                    <SearchBox query={query} onChange={setQuery} />
                </Box>
                <Subjects query={debouncedQuery} parentId={parentId} />
                {debouncedQuery.trim() ? (
                    <>
                        <Results query={debouncedQuery} parentId={parentId} collectionType={collectionType} hasMore={extras.hasAny} />
                        <SearchExtras extras={extras} gutter={gutter} />
                    </>
                ) : (
                    <Suggestions parentId={parentId} />
                )}
            </Box>
        </Page>
    );
};

export default LanternSearch;
