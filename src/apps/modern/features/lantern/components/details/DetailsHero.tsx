import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import StarRounded from '@mui/icons-material/StarRounded';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import LinearProgress from '@mui/material/LinearProgress';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import React, { type FC, type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';

import { appRouter } from 'components/router/appRouter';
import { useLayoutMode } from 'components/ui';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import { getDisplayDuration, getDisplayTime } from 'scripts/datetime';
import { DARK, MOTION, TV } from 'themes/lantern/tokens';

import { getBackdropImage, getLogoImage } from '../../utils/itemImage';
import { getEpisodeNumber, getYears } from '../../utils/itemText';
import { isResumable } from '../../utils/playItem';
import { easedFade, fill, PAGE_GUTTER } from '../Billboard';

const HEIGHT = {
    desktop: { height: '56.25vw', maxHeight: '86vh', minHeight: 520 },
    tv: { height: `calc(78vh + ${TV.safeAreaY})`, marginTop: `-${TV.safeAreaY}` }
} as const;

const scrollToTop = () => window.scrollTo(0, 0);

/**
 * On TV, coming Back to a details page puts focus on Play, so the page must open at the top. The browser would
 * scroll back to where the page was left, leaving the focused button off screen: this page's history entry opts out.
 */
function useTvOpensAtTop(isTv: boolean) {
    useEffect(() => {
        // Older TV browsers lack it; then they keep their usual behaviour
        const history: { scrollRestoration?: string } = window.history;
        if (!isTv || !history.scrollRestoration) return;
        const previous = history.scrollRestoration;
        history.scrollRestoration = 'manual';
        // By the time this runs the next page's entry is current, so this entry keeps 'manual'
        return () => {
            history.scrollRestoration = previous;
        };
    }, [ isTv ]);
}

/** Ten-millionths of a second, the server's unit for times. */
const TICKS_PER_MS = 10000;

/** "2019 · 12 · 2h 4m · ★ 7.8 · 93% · Ends at 22:41": years, age rating, length, ratings and when it would end. */
export function getDetailsFacts(item: BaseItemDto, now = Date.now()) {
    // A show's run time is a typical episode's: not worth saying, and nothing to end
    const runTime = item.IsFolder ? 0 : item.RunTimeTicks ?? 0;
    const remaining = runTime - (isResumable(item) ? item.UserData?.PlaybackPositionTicks ?? 0 : 0);
    return {
        years: getYears(item),
        rating: item.OfficialRating ?? undefined,
        length: runTime ? getDisplayDuration(runTime) : undefined,
        community: item.CommunityRating ? item.CommunityRating.toFixed(1) : undefined,
        critics: item.CriticRating != null ? `${item.CriticRating}%` : undefined,
        endsAt: remaining > 0 ? globalize.translate('EndsAtValue', getDisplayTime(new Date(now + remaining / TICKS_PER_MS))) : undefined
    };
}

const Fact: FC<{ label?: string; children: ReactNode }> = ({ label, children }) => (
    <Box component='li' aria-label={label} sx={{ display: 'inline-flex', alignItems: 'center' }}>{children}</Box>
);

const Badge: FC<{ children: ReactNode }> = ({ children }) => (
    <Box
        component='li'
        sx={{
            border: '1px solid rgba(255, 255, 255, 0.6)',
            borderRadius: '3px',
            px: '5px',
            lineHeight: 1.4,
            fontSize: '0.75em',
            fontWeight: 600,
            letterSpacing: '0.02em'
        }}
    >
        {children}
    </Box>
);

/** Years, age rating, length, ratings, picture and sound, and (except on a phone) when it would end. */
const FactsLine: FC<{ item: BaseItemDto; badges: string[]; extra?: string[] }> = ({ item, badges, extra = [] }) => {
    const layout = useLayoutMode();
    const facts = getDetailsFacts(item);
    return (
        <Box
            component='ul'
            sx={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                listStyle: 'none',
                p: 0,
                m: '0 0 12px',
                color: 'rgba(255, 255, 255, 0.9)',
                fontSize: layout === 'tv' ? '1.1rem' : '0.95rem',
                '& > li': { mr: '14px', mb: '4px' }
            }}
        >
            {facts.years && <Fact>{facts.years}</Fact>}
            {facts.rating && <Badge>{facts.rating}</Badge>}
            {facts.length && <Fact>{facts.length}</Fact>}
            {facts.community && (
                <Fact label={`${globalize.translate('CommunityRating')}: ${facts.community}`}>
                    <StarRounded sx={{ fontSize: '1.15em', color: '#f5c518', mr: '2px' }} aria-hidden />
                    {facts.community}
                </Fact>
            )}
            {facts.critics && <Fact label={`${globalize.translate('CriticRating')}: ${facts.critics}`}>🍅 {facts.critics}</Fact>}
            {extra.map(fact => <Fact key={fact}>{fact}</Fact>)}
            {badges.map(badge => <Badge key={badge}>{badge}</Badge>)}
            {layout !== 'mobile' && facts.endsAt && <Fact>{facts.endsAt}</Fact>}
        </Box>
    );
};

/** The title as its logo, or as large text when there's no logo (or it fails to load). */
const TitleArt: FC<{ item: BaseItemDto; name?: string | null }> = ({ item, name }) => {
    const { api } = useApi();
    const layout = useLayoutMode();
    const [ logoFailed, setLogoFailed ] = useState(false);
    const logo = useMemo(() => getLogoImage(api, item, 800), [ api, item ]);
    const onLogoError = useCallback(() => setLogoFailed(true), []);

    if (logo && !logoFailed) {
        return (
            <Box
                component='img'
                src={logo.url}
                alt={name ?? ''}
                onError={onLogoError}
                sx={{
                    display: 'block',
                    width: { desktop: '34vw', mobile: '60vw', tv: '30vw' }[layout],
                    maxWidth: '100%',
                    maxHeight: { desktop: '24vh', mobile: '14vh', tv: '22vh' }[layout],
                    objectFit: 'contain',
                    objectPosition: 'left bottom',
                    mb: '16px'
                }}
            />
        );
    }

    return (
        <Typography
            variant={layout === 'mobile' ? 'h2' : 'h1'}
            component={item.Type === 'Episode' ? 'p' : 'h1'}
            sx={{ fontWeight: 800, mb: '8px', maxWidth: '16em', textShadow: '0 2px 12px rgba(0, 0, 0, 0.5)' }}
        >
            {name}
        </Typography>
    );
};

interface DetailsHeroProps {
    item: BaseItemDto;
    /** 4K, HDR, 5.1… for the version and audio picked. */
    badges: string[];
    /** More facts after the ratings, such as a show's number of seasons. */
    extraFacts?: string[];
    /** Whose progress to show: a show's next episode. Defaults to the item. */
    progressItem?: BaseItemDto | null;
    /** The buttons, and the version/track pickers under them. */
    children: ReactNode;
}

/**
 * The top of an item's page: its artwork full-bleed, the logo or name, an episode's show and number, the facts
 * line, progress and the buttons. On a phone the artwork sits above the text instead of behind it.
 */
const DetailsHero: FC<DetailsHeroProps> = ({ item, badges, extraFacts, progressItem, children }) => {
    const { api } = useApi();
    const layout = useLayoutMode();
    useTvOpensAtTop(layout === 'tv');
    const isMobile = layout === 'mobile';
    const [ isLoaded, setIsLoaded ] = useState(false);

    const backdrop = useMemo(() => getBackdropImage(api, item, Math.min(window.screen.width * (window.devicePixelRatio || 1), 1920)), [ api, item ]);
    const isEpisode = item.Type === 'Episode';
    const seriesHref = useMemo(() => (isEpisode && item.SeriesId ? appRouter.getRouteUrl({
        Id: item.SeriesId, Name: item.SeriesName, Type: 'Series', IsFolder: true, ServerId: item.ServerId
    }) : undefined), [ isEpisode, item ]);
    const watching = progressItem ?? item;
    const progress = isResumable(watching) ? watching.UserData?.PlayedPercentage ?? 0 : 0;
    const remainingTicks = (watching.RunTimeTicks ?? 0) - (watching.UserData?.PlaybackPositionTicks ?? 0);

    const onLoad = useCallback(() => setIsLoaded(true), []);
    const onBack = useCallback(() => {
        void appRouter.back();
    }, []);

    const name = isEpisode ? item.SeriesName ?? item.Name : item.Name;
    const showName = <TitleArt item={item} name={name} />;
    const titleBlock = (
        <>
            {seriesHref ? (
                // An episode's show, as its logo or name, leads to the show's page
                <Link href={seriesHref} color='inherit' underline='hover' aria-label={name ?? undefined} sx={{ display: 'inline-block' }}>
                    {showName}
                </Link>
            ) : showName}
            {isEpisode && (
                <Typography variant={isMobile ? 'h4' : 'h3'} component='h1' sx={{ fontWeight: 700, mb: '8px' }}>
                    {[ getEpisodeNumber(item), item.Name ].filter(Boolean).join(' · ')}
                </Typography>
            )}

            <FactsLine item={item} badges={badges} extra={extraFacts} />

            {progress > 0 && (
                <Box sx={{ display: 'flex', alignItems: 'center', mb: '16px', maxWidth: 420 }}>
                    <LinearProgress
                        variant='determinate'
                        value={progress}
                        aria-label={globalize.translate('LanternPercentWatched', Math.round(progress))}
                        sx={{ flexGrow: 1, height: 4, borderRadius: 2, bgcolor: 'rgba(255, 255, 255, 0.3)' }}
                    />
                    {remainingTicks > 0 && (
                        <Typography variant='body2' sx={{ ml: '12px', whiteSpace: 'nowrap' }}>
                            {globalize.translate('LanternTimeLeft', getDisplayDuration(remainingTicks))}
                        </Typography>
                    )}
                </Box>
            )}

            {children}
        </>
    );

    const artwork = backdrop && (
        <Box
            component='img'
            src={backdrop.url}
            alt=''
            onLoad={onLoad}
            sx={{
                ...fill,
                objectFit: 'cover',
                objectPosition: 'center 20%',
                opacity: isLoaded ? 1 : 0,
                transition: `opacity ${MOTION.durationSlow}ms ${MOTION.easingStandard}`
            }}
        />
    );

    const fade = (
        <Box
            aria-hidden
            sx={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 0,
                height: isMobile ? '50%' : '45%',
                // The details page is always dark (see LanternDetails)
                backgroundImage: easedFade(DARK.bgBase)
            }}
        />
    );

    if (isMobile) {
        return (
            <Box component='header'>
                <Box sx={{ position: 'relative', paddingTop: '56.25%', bgcolor: '#000', overflow: 'hidden' }}>
                    {artwork}
                    {fade}
                    <IconButton
                        aria-label={globalize.translate('ButtonBack')}
                        onClick={onBack}
                        sx={{ position: 'absolute', top: '8px', left: '8px', color: '#fff', bgcolor: 'rgba(0, 0, 0, 0.5)' }}
                    >
                        <ArrowBackRounded />
                    </IconButton>
                </Box>
                <Box sx={{ px: PAGE_GUTTER.mobile, mt: '-24px', position: 'relative', color: '#fff' }}>
                    {titleBlock}
                </Box>
            </Box>
        );
    }

    return (
        <Box
            component='header'
            // On TV the app centres whatever has focus, which would push the artwork off the top. Instead, the whole
            // of it shows whenever focus is up here.
            {...(layout === 'tv' && { 'data-scroll-mode-y': 'custom', onFocus: scrollToTop })}
            sx={{ position: 'relative', width: '100%', overflow: 'hidden', bgcolor: '#000', color: '#fff', ...HEIGHT[layout] }}
        >
            {artwork}
            <Box
                aria-hidden
                sx={{
                    ...fill,
                    backgroundImage: 'linear-gradient(77deg, rgba(0, 0, 0, 0.85) 0%, rgba(0, 0, 0, 0.45) 40%, transparent 72%)'
                }}
            />
            {fade}
            <Box
                sx={{
                    position: 'absolute',
                    left: PAGE_GUTTER[layout],
                    right: PAGE_GUTTER[layout],
                    bottom: layout === 'tv' ? '8%' : '10%',
                    maxWidth: layout === 'tv' ? '60%' : 720
                }}
            >
                {titleBlock}
            </Box>
        </Box>
    );
};

export default DetailsHero;
