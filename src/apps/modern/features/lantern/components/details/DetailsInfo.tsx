import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import type { NameGuidPair } from '@jellyfin/sdk/lib/generated-client/models/name-guid-pair';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useLayoutEffect, useRef, useState } from 'react';

import { appRouter } from 'components/router/appRouter';
import { useLayoutMode } from 'components/ui';
import globalize from 'lib/globalize';

import { getCredits } from '../../utils/details';
import { PAGE_GUTTER } from '../Billboard';
import { getDetailsFacts } from './DetailsHero';

/** Actors named beside the synopsis; the cast row below has everyone. */
const CAST_NAMED = 4;
/** Lines of synopsis before "Show more". */
const OVERVIEW_LINES = 4;

/** Where links from the page lead, as on the existing page: films to the film library's genre, and so on. */
function getContext(item: BaseItemDto) {
    if (item.Type === 'Movie') return 'movies';
    if (item.Type === 'Episode' || item.Type === 'Series') return 'tvshows';
    if (item.Type === 'MusicAlbum' || item.Type === 'MusicArtist') return 'music';
    if (item.Type === 'Book' || item.Type === 'AudioBook') return 'books';
    if (item.Type === 'Program') return 'livetv';
    return undefined;
}

interface FactLinksProps {
    label: string;
    type: 'Person' | 'Genre' | 'Studio';
    items: NameGuidPair[];
    item: BaseItemDto;
}

/** "Genres: Drama, Thriller", each a link to its page. */
const FactLinks: FC<FactLinksProps> = ({ label, type, items, item }) => {
    if (!items.length) return null;
    const context = getContext(item);
    return (
        <Typography variant='body2' component='p' sx={{ mb: '8px' }}>
            <Box component='span' sx={{ color: 'text.secondary' }}>{label}: </Box>
            {items.map((entry, index) => (
                <React.Fragment key={entry.Id ?? entry.Name}>
                    {index > 0 && ', '}
                    <Link
                        href={appRouter.getRouteUrl({ Id: entry.Id, Name: entry.Name, Type: type, ServerId: item.ServerId }, { context })}
                        color='inherit'
                        underline='hover'
                    >
                        {entry.Name}
                    </Link>
                </React.Fragment>
            ))}
        </Typography>
    );
};

/**
 * Under the artwork: the tagline and synopsis on the left, and who made it and what it is on the right (below, on
 * a phone).
 */
const DetailsInfo: FC<{ item: BaseItemDto }> = ({ item }) => {
    const layout = useLayoutMode();
    const isMobile = layout === 'mobile';
    const credits = getCredits(item);
    const facts = getDetailsFacts(item);
    const overviewRef = useRef<HTMLParagraphElement>(null);
    const [ isExpanded, setIsExpanded ] = useState(false);
    const [ isClamped, setIsClamped ] = useState(false);

    // Offer "Show more" only when the synopsis is actually cut off
    useLayoutEffect(() => {
        const element = overviewRef.current;
        if (element && !isExpanded) setIsClamped(element.scrollHeight > element.clientHeight + 1);
    }, [ isExpanded, item.Overview ]);

    const onToggle = useCallback(() => setIsExpanded(value => !value), []);

    const tagline = item.Taglines?.[0];
    const hasFacts = credits.cast.length || credits.directors.length || credits.writers.length
        || credits.authors.length || item.GenreItems?.length || item.Studios?.length;
    if (!tagline && !item.Overview && !hasFacts) return null;

    return (
        <Box
            component='section'
            aria-label={globalize.translate('LabelOverview')}
            sx={{
                display: 'flex',
                flexDirection: isMobile ? 'column' : 'row',
                px: PAGE_GUTTER[layout],
                py: isMobile ? '16px' : '24px',
                fontSize: layout === 'tv' ? '1.15rem' : undefined
            }}
        >
            {/* With no words to read, the credits take the left instead of sitting alone on the right */}
            {(tagline || item.Overview) && <Box sx={{ flex: '2 1 0', minWidth: 0, mr: isMobile ? 0 : '48px', mb: isMobile ? '16px' : 0, maxWidth: 820 }}>
                {tagline && (
                    <Typography variant='h4' component='p' sx={{ fontWeight: 700, mb: '8px' }}>{tagline}</Typography>
                )}
                {item.Overview && (
                    <Typography
                        ref={overviewRef}
                        variant='body1'
                        component='p'
                        sx={{
                            lineHeight: 1.6,
                            ...(!isExpanded && {
                                display: '-webkit-box',
                                WebkitLineClamp: OVERVIEW_LINES,
                                WebkitBoxOrient: 'vertical',
                                overflow: 'hidden'
                            })
                        }}
                    >
                        {item.Overview}
                    </Typography>
                )}
                {(isClamped || isExpanded) && (
                    <Button color='inherit' size='small' onClick={onToggle} aria-expanded={isExpanded} sx={{ mt: '4px' }}>
                        {globalize.translate(isExpanded ? 'ShowLess' : 'ShowMore')}
                    </Button>
                )}
            </Box>}

            <Box sx={{ flex: '1 1 0', minWidth: 0 }}>
                <FactLinks label={globalize.translate('LanternCast')} type='Person' items={credits.cast.slice(0, CAST_NAMED)} item={item} />
                <FactLinks label={globalize.translate('LanternBy')} type='Person' items={credits.authors} item={item} />
                <FactLinks
                    label={globalize.translate(credits.directors.length > 1 ? 'Directors' : 'Director')}
                    type='Person'
                    items={credits.directors}
                    item={item}
                />
                <FactLinks
                    label={globalize.translate(credits.writers.length > 1 ? 'Writers' : 'Writer')}
                    type='Person'
                    items={credits.writers}
                    item={item}
                />
                <FactLinks
                    label={globalize.translate((item.GenreItems?.length ?? 0) > 1 ? 'Genres' : 'Genre')}
                    type='Genre'
                    items={item.GenreItems ?? []}
                    item={item}
                />
                <FactLinks
                    label={globalize.translate((item.Studios?.length ?? 0) > 1 ? 'Studios' : 'Studio')}
                    type='Studio'
                    items={item.Studios ?? []}
                    item={item}
                />
                {isMobile && facts.endsAt && (
                    <Typography variant='body2' component='p' sx={{ color: 'text.secondary' }}>{facts.endsAt}</Typography>
                )}
            </Box>
        </Box>
    );
};

export default DetailsInfo;
