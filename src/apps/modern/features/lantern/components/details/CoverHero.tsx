import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import LiveTvRounded from '@mui/icons-material/LiveTvRounded';
import MenuBookRounded from '@mui/icons-material/MenuBookRounded';
import MusicNoteRounded from '@mui/icons-material/MusicNoteRounded';
import PersonRounded from '@mui/icons-material/PersonRounded';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import React, { type FC, Fragment, type ReactNode, useCallback, useMemo } from 'react';

import { appRouter } from 'components/router/appRouter';
import { useLayoutMode } from 'components/ui';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import { DARK, TV } from 'themes/lantern/tokens';

import { getBackdropImage, getCardImage } from '../../utils/itemImage';
import { easedFade, fill, PAGE_GUTTER } from '../Billboard';
import { FactsLine } from './DetailsHero';
import { scrollToTop, useTvOpensAtTop } from './tvScroll';

const ART_SIZE = { desktop: 'clamp(180px, 17vw, 260px)', mobile: '64vw', tv: '20vw' } as const;

/** An album's artists, each leading to their page. */
const ArtistLinks: FC<{ album: BaseItemDto }> = ({ album }) => {
    const artists = album.AlbumArtists?.length ? album.AlbumArtists : [];
    if (!artists.length) {
        return album.AlbumArtist ? <span>{album.AlbumArtist}</span> : null;
    }
    return (
        <>
            {artists.map((artist, index) => (
                <Fragment key={artist.Id ?? artist.Name}>
                    {index > 0 && ', '}
                    <Link
                        href={appRouter.getRouteUrl({ Id: artist.Id, Name: artist.Name, Type: 'MusicArtist', ServerId: album.ServerId })}
                        color='inherit'
                        underline='hover'
                        sx={{ fontWeight: 700 }}
                    >
                        {artist.Name}
                    </Link>
                </Fragment>
            ))}
        </>
    );
};

const isRoundType = (type?: string | null) => type === 'MusicArtist' || type === 'Person';
const isBookType = (type?: string | null) => type === 'Book' || type === 'AudioBook';

const getPlaceholder = (type?: string | null) => {
    if (isRoundType(type)) return PersonRounded;
    if (isBookType(type)) return MenuBookRounded;
    return type === 'TvChannel' || type === 'SeriesTimer' ? LiveTvRounded : MusicNoteRounded;
};

/** The cover, square, or a photo, round; a note or a person when there's none. */
const CoverArt: FC<{ image?: string; type?: string | null; size: string }> = ({ image, type, size }) => {
    const isRound = isRoundType(type);
    const isBook = isBookType(type);
    const Placeholder = getPlaceholder(type);
    return (
        <Box
            sx={{
                position: 'relative',
                width: size,
                // A book's cover stands up
                height: isBook ? `calc(${size} * 1.5)` : size,
                flexShrink: 0,
                borderRadius: isRound ? '50%' : '6px',
                overflow: 'hidden',
                bgcolor: 'rgba(255, 255, 255, 0.08)',
                boxShadow: '0 12px 48px rgba(0, 0, 0, 0.6)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'rgba(255, 255, 255, 0.5)'
            }}
        >
            {image ?
                <Box component='img' src={image} alt='' sx={{ ...fill, objectFit: type === 'TvChannel' ? 'contain' : 'cover' }} /> :
                <Placeholder sx={{ fontSize: `calc(${size} * 0.4)` }} />}
        </Box>
    );
};

/** The backdrop, dimmed; with none, the cover blown up and blurred tints the page instead. */
const HeroBackground: FC<{ backdrop?: string; cover?: string }> = ({ backdrop, cover }) => {
    let image = null;
    if (backdrop) {
        image = <Box component='img' src={backdrop} alt='' sx={{ ...fill, objectFit: 'cover', objectPosition: 'center 25%', opacity: 0.55 }} />;
    } else if (cover) {
        image = (
            <Box
                component='img'
                src={cover}
                alt=''
                sx={{ ...fill, objectFit: 'cover', filter: 'blur(48px) saturate(1.4)', transform: 'scale(1.3)', opacity: 0.6 }}
            />
        );
    }
    return (
        <>
            {image}
            <Box
                aria-hidden
                sx={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '60%', backgroundImage: easedFade(DARK.bgBase) }}
            />
        </>
    );
};

interface CoverHeroProps {
    item: BaseItemDto;
    /** More facts after the year: number of songs, total length. */
    extraFacts?: string[];
    /** Facts to show instead of the year and ratings (a person's birth and death). */
    facts?: ReactNode;
    /** The buttons. */
    children: ReactNode;
}

const KIND_LABEL: Record<string, string> = {
    MusicAlbum: 'Album',
    Audio: 'LanternSong',
    MusicArtist: 'Artist',
    Person: 'Person',
    Playlist: 'LanternPlaylist',
    Book: 'LanternBook',
    AudioBook: 'LanternAudiobook',
    TvChannel: 'LanternChannel',
    SeriesTimer: 'LanternSeriesRecording'
};

/**
 * The top of an album's, artist's or person's page: the cover (square) or photo (round) beside the name, the album's
 * artists, the facts and the buttons, over the backdrop, or a blurred copy of the cover when there's none. On a phone
 * it all stacks, centred.
 */
const CoverHero: FC<CoverHeroProps> = ({ item, extraFacts, facts, children }) => {
    const { api } = useApi();
    const layout = useLayoutMode();
    useTvOpensAtTop(layout === 'tv');
    const isMobile = layout === 'mobile';
    // Artists and people are round, like their cards elsewhere
    const isRound = isRoundType(item.Type);

    const cover = useMemo(() => getCardImage(api, item, isRound ? 'circle' : 'square', 600), [ api, isRound, item ]);
    const backdrop = useMemo(() => getBackdropImage(api, item, Math.min(window.screen.width * (window.devicePixelRatio || 1), 1920)), [ api, item ]);
    const onBack = useCallback(() => {
        void appRouter.back();
    }, []);

    const art = <CoverArt image={cover?.url} type={item.Type} size={ART_SIZE[layout]} />;

    const text = (
        <Box
            sx={{
                minWidth: 0,
                ...(isMobile ?
                    // Full width so Play spans the screen, as on the other pages, with the round buttons centred
                    { mt: '20px', width: '100%', '& [role=group]': { justifyContent: 'center' } } :
                    { ml: layout === 'tv' ? '48px' : '32px' })
            }}
        >
            <Typography
                variant='overline'
                component='p'
                sx={{ letterSpacing: '0.12em', fontWeight: 700, color: 'rgba(255, 255, 255, 0.8)' }}
            >
                {globalize.translate(KIND_LABEL[item.Type ?? ''] ?? 'Album')}
            </Typography>
            <Typography
                variant={isMobile ? 'h2' : 'h1'}
                component='h1'
                sx={{ fontWeight: 800, mb: '8px', textShadow: '0 2px 12px rgba(0, 0, 0, 0.5)', overflowWrap: 'anywhere' }}
            >
                {item.Name}
            </Typography>
            {(item.Type === 'MusicAlbum' || item.Type === 'Audio') && (
                <Typography variant={layout === 'tv' ? 'h5' : 'body1'} component='p' sx={{ mb: '8px' }}>
                    <ArtistLinks album={item} />
                </Typography>
            )}
            {facts ?? <FactsLine item={item} badges={[]} extra={extraFacts} />}
            {children}
        </Box>
    );

    const background = <HeroBackground backdrop={backdrop?.url} cover={cover?.url} />;

    if (isMobile) {
        return (
            <Box component='header' sx={{ position: 'relative', overflow: 'hidden', bgcolor: '#000', color: '#fff' }}>
                {background}
                <IconButton
                    aria-label={globalize.translate('ButtonBack')}
                    onClick={onBack}
                    sx={{ position: 'absolute', top: '8px', left: '8px', color: '#fff', bgcolor: 'rgba(0, 0, 0, 0.5)', zIndex: 1 }}
                >
                    <ArrowBackRounded />
                </IconButton>
                <Box
                    sx={{
                        position: 'relative',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        textAlign: 'center',
                        px: PAGE_GUTTER.mobile,
                        pt: '56px',
                        '& ul': { justifyContent: 'center' }
                    }}
                >
                    {art}
                    {text}
                </Box>
            </Box>
        );
    }

    return (
        <Box
            component='header'
            // As on the other details pages: on TV the whole header shows whenever focus is in it
            {...(layout === 'tv' && { 'data-scroll-mode-y': 'custom', onFocus: scrollToTop })}
            sx={{
                position: 'relative',
                overflow: 'hidden',
                bgcolor: '#000',
                color: '#fff',
                display: 'flex',
                alignItems: 'flex-end',
                ...(layout === 'tv' ?
                    { minHeight: `calc(70vh + ${TV.safeAreaY})`, marginTop: `-${TV.safeAreaY}` } :
                    { minHeight: 'max(440px, 58vh)' })
            }}
        >
            {background}
            <Box
                sx={{
                    position: 'relative',
                    display: 'flex',
                    alignItems: 'flex-end',
                    width: '100%',
                    px: PAGE_GUTTER[layout],
                    pt: '96px',
                    pb: layout === 'tv' ? '4vh' : '32px'
                }}
            >
                {art}
                {text}
            </Box>
        </Box>
    );
};

export default CoverHero;
