import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import PlayArrowRounded from '@mui/icons-material/PlayArrowRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import focusManager from 'components/focusManager';
import { playbackManager } from 'components/playback/playbackmanager';
import { appRouter } from 'components/router/appRouter';
import { useLayoutMode } from 'components/ui';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import { getDisplayDuration } from 'scripts/datetime';
import { DARK, LIGHT, MOTION, TV } from 'themes/lantern/tokens';

import { getBackdropImage, getLogoImage } from '../utils/itemImage';
import { getYears } from '../utils/itemText';

/** Space between the screen edge and the billboard's text, matching the rows below. */
export const PAGE_GUTTER = { desktop: '4vw', mobile: '16px', tv: TV.safeAreaX } as const;

const HEIGHT = {
    desktop: { height: '56.25vw', maxHeight: '80vh', minHeight: 420 },
    mobile: { height: '70vh', maxHeight: 640, minHeight: 420 },
    // The TV shell pads its content for the title-safe area; the artwork still runs to the top edge
    tv: { height: `calc(62vh + ${TV.safeAreaY})`, marginTop: `-${TV.safeAreaY}` }
} as const;

// No `inset`: older TV browsers don't support it
const fill = { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' } as const;

/** `#rrggbb` → `rgba(r, g, b, alpha)`. */
const withAlpha = (hex: string, alpha: number) => {
    const value = parseInt(hex.slice(1), 16);
    return `rgba(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`;
};

/**
 * Fades the artwork into the page. An eased curve rather than a straight ramp, which leaves a visible line where
 * the ramp meets the flat page colour.
 */
const easedFade = (hex: string) => 'linear-gradient(to bottom, ' + [
    [ 0, 0 ], [ 0.1, 20 ], [ 0.3, 45 ], [ 0.6, 70 ], [ 0.85, 88 ], [ 1, 100 ]
].map(([ alpha, stop ]) => `${withAlpha(hex, alpha)} ${stop}%`).join(', ') + ')';

const getMetaLine = (item: BaseItemDto) => [
    getYears(item),
    item.OfficialRating,
    item.Type === 'Movie' && item.RunTimeTicks ? getDisplayDuration(item.RunTimeTicks) : undefined,
    item.Genres?.slice(0, 3).join(', ')
].filter(Boolean).join('  ·  ');

interface BillboardProps {
    item: BaseItemDto;
}

/**
 * The featured title at the top of Home: full-bleed artwork, its logo or name, a short synopsis and two actions.
 * The page's top bar sits over it. On TV, Play takes focus when Home opens so OK starts watching.
 */
const Billboard: FC<BillboardProps> = ({ item }) => {
    const { api } = useApi();
    const layout = useLayoutMode();
    const [ isLoaded, setIsLoaded ] = useState(false);
    const [ logoFailed, setLogoFailed ] = useState(false);
    const isMobile = layout === 'mobile';

    const backdrop = useMemo(() => getBackdropImage(api, item, Math.min(window.screen.width * (window.devicePixelRatio || 1), 1920)), [ api, item ]);
    const logo = useMemo(() => getLogoImage(api, item, 800), [ api, item ]);
    const detailsHref = useMemo(() => appRouter.getRouteUrl(item), [ item ]);
    const resumeTicks = item.UserData?.PlaybackPositionTicks || 0;
    const meta = getMetaLine(item);
    const playRef = useRef<HTMLButtonElement>(null);

    // On TV, start on Play so OK begins watching (the remote has no pointer to pick it)
    useEffect(() => {
        if (layout === 'tv' && playRef.current) focusManager.focus(playRef.current);
    }, [ layout ]);

    const onPlay = useCallback(() => {
        playbackManager.play({
            items: [ item ],
            startPositionTicks: item.Type === 'Movie' ? resumeTicks : undefined
        }).catch((err: unknown) => {
            console.error('[Billboard] failed to play', err);
        });
    }, [ item, resumeTicks ]);

    const onLoad = useCallback(() => setIsLoaded(true), []);
    const onLogoError = useCallback(() => setLogoFailed(true), []);

    return (
        <Box
            component='section'
            aria-label={item.Name ?? undefined}
            sx={{
                position: 'relative',
                width: '100%',
                overflow: 'hidden',
                bgcolor: '#000',
                color: '#fff',
                ...HEIGHT[layout]
            }}
        >
            {backdrop && (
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
            )}

            {/* Legibility: dark on the text side, fading into the page at the bottom */}
            <Box
                aria-hidden
                sx={{
                    ...fill,
                    backgroundImage: isMobile ?
                        'linear-gradient(to top, rgba(0, 0, 0, 0.85) 10%, rgba(0, 0, 0, 0.2) 55%, rgba(0, 0, 0, 0.35))' :
                        'linear-gradient(77deg, rgba(0, 0, 0, 0.8) 0%, rgba(0, 0, 0, 0.35) 40%, transparent 70%)'
                }}
            />
            <Box
                aria-hidden
                sx={theme => ({
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    bottom: 0,
                    height: '40%',
                    backgroundImage: easedFade(DARK.bgBase),
                    ...theme.applyStyles('light', { backgroundImage: easedFade(LIGHT.bgBase) })
                })}
            />

            <Box
                sx={{
                    position: 'absolute',
                    left: PAGE_GUTTER[layout],
                    right: PAGE_GUTTER[layout],
                    bottom: isMobile ? '12%' : '24%',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: isMobile ? 'center' : 'flex-start',
                    textAlign: isMobile ? 'center' : 'left'
                }}
            >
                {logo && !logoFailed ? (
                    <Box
                        component='img'
                        src={logo.url}
                        alt={item.Name ?? ''}
                        onError={onLogoError}
                        sx={{
                            display: 'block',
                            width: { desktop: '36%', mobile: '70%', tv: '32%' }[layout],
                            maxHeight: { desktop: '28vh', mobile: '18vh', tv: '24vh' }[layout],
                            objectFit: 'contain',
                            objectPosition: isMobile ? 'center bottom' : 'left bottom',
                            mb: 2
                        }}
                    />
                ) : (
                    <Typography
                        variant={isMobile ? 'h2' : 'h1'}
                        component='h1'
                        sx={{ fontWeight: 800, mb: 1.5, maxWidth: '16em', textShadow: '0 2px 12px rgba(0, 0, 0, 0.5)' }}
                    >
                        {item.Name}
                    </Typography>
                )}

                {meta && (
                    <Typography
                        variant='body2'
                        sx={{ color: 'rgba(255, 255, 255, 0.85)', mb: isMobile ? 2 : 1.5, whiteSpace: 'pre-wrap' }}
                    >
                        {meta}
                    </Typography>
                )}

                {!isMobile && item.Overview && (
                    <Typography
                        variant='body1'
                        sx={{
                            maxWidth: layout === 'tv' ? '40%' : '36em',
                            mb: 3,
                            textShadow: '0 1px 6px rgba(0, 0, 0, 0.6)',
                            display: '-webkit-box',
                            WebkitLineClamp: 3,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden'
                        }}
                    >
                        {item.Overview}
                    </Typography>
                )}

                <Box sx={{ display: 'flex', '& > * + *': { marginLeft: '12px' } }}>
                    <Button
                        variant='contained'
                        size='large'
                        startIcon={<PlayArrowRounded />}
                        onClick={onPlay}
                        ref={playRef}
                        sx={{
                            bgcolor: '#fff',
                            color: '#000',
                            fontWeight: 700,
                            '&:hover': { bgcolor: 'rgba(255, 255, 255, 0.8)' }
                        }}
                    >
                        {globalize.translate(item.Type === 'Movie' && resumeTicks ? 'ButtonResume' : 'Play')}
                    </Button>
                    <Button
                        variant='contained'
                        size='large'
                        startIcon={<InfoOutlined />}
                        href={detailsHref}
                        sx={{
                            bgcolor: 'rgba(109, 109, 110, 0.7)',
                            color: '#fff',
                            fontWeight: 700,
                            '&:hover': { bgcolor: 'rgba(109, 109, 110, 0.5)' }
                        }}
                    >
                        {globalize.translate('LanternMoreInfo')}
                    </Button>
                </Box>
            </Box>
        </Box>
    );
};

export default Billboard;
