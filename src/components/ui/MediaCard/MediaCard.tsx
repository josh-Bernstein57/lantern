import CheckRounded from '@mui/icons-material/CheckRounded';
import MoreVertRounded from '@mui/icons-material/MoreVertRounded';
import MovieRounded from '@mui/icons-material/MovieRounded';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import IconButton from '@mui/material/IconButton';
import LinearProgress from '@mui/material/LinearProgress';
import Typography from '@mui/material/Typography';
import React, { type FC, type KeyboardEvent, type MouseEvent, type ReactNode, useCallback, useState } from 'react';
import { BlurhashCanvas } from 'react-blurhash';

import globalize from 'lib/globalize';
import { MOTION, RADIUS, TV, TV_SELECTOR } from 'themes/lantern/tokens';

import { FOCUS_ITEM_ATTR } from '../focus/useRovingFocus';
import { useLayoutMode } from '../layout/useLayoutMode';
import { CARD_ASPECT, type CardShape } from './cardSizes';
import { useLongPress } from './useLongPress';

export interface MediaCardProps {
    title: string;
    /** Second line, such as the year or "S1 · E4". */
    subtitle?: string;
    imageUrl?: string;
    /** Shown blurred while the image loads. Leave out when the user has turned blurhash off. */
    blurhash?: string;
    shape?: CardShape;
    /** Percent watched (0–100). A bar shows while it's between 0 and 100. */
    progress?: number;
    /** Describes the bar to screen readers when it isn't percent watched, such as how far through a live programme is. */
    progressLabel?: string;
    played?: boolean;
    /** A short mark in the corner, such as 4K. */
    badge?: string;
    /** Blurs the picture past recognition: an episode not watched yet. */
    isImageHidden?: boolean;
    /** Marks something being recorded now with a red dot. */
    isRecording?: boolean;
    href?: string;
    onClick?: (event: MouseEvent<HTMLElement>) => void;
    /**
     * Opens the item's actions. A ⋮ button shows on hover or focus (desktop) or always (mobile). The context menu
     * key, right-click and, on TV, holding OK call it too, so keyboard and remote users can reach it without an
     * extra tab stop.
     */
    onMenuClick?: (anchor: HTMLElement) => void;
    /** Shown when there's no artwork. */
    fallbackIcon?: ReactNode;
}

// No `inset`: older TV browsers don't support it
const imageFill = {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%'
} as const;

/** One poster, thumbnail, album or person, with its title. Width comes from the parent (row or grid). */
const MediaCard: FC<MediaCardProps> = ({
    title,
    subtitle,
    imageUrl,
    blurhash,
    shape = 'portrait',
    progress,
    progressLabel,
    played = false,
    badge,
    isImageHidden = false,
    isRecording = false,
    href,
    onClick,
    onMenuClick,
    fallbackIcon
}) => {
    const layout = useLayoutMode();
    const [ isLoaded, setIsLoaded ] = useState(false);
    const [ hasFailed, setHasFailed ] = useState(false);
    const radius = shape === 'circle' ? '50%' : `${RADIUS.md}px`;
    const showProgress = progress !== undefined && progress > 0 && progress < 100;
    const showMenuButton = Boolean(onMenuClick) && layout !== 'tv';

    const onLoad = useCallback(() => setIsLoaded(true), []);
    const onError = useCallback(() => setHasFailed(true), []);

    const onContextMenu = useCallback((event: MouseEvent<HTMLElement>) => {
        if (!onMenuClick) return;
        event.preventDefault();
        onMenuClick(event.currentTarget);
    }, [ onMenuClick ]);

    const longPress = useLongPress(layout === 'tv' ? onMenuClick : undefined);
    const { onKeyDown: onLongPressKeyDown } = longPress;
    const onKeyDown = useCallback((event: KeyboardEvent<HTMLElement>) => {
        onLongPressKeyDown(event);
        if (onMenuClick && (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey))) {
            event.preventDefault();
            onMenuClick(event.currentTarget);
        }
    }, [ onLongPressKeyDown, onMenuClick ]);

    const onMenuButtonClick = useCallback((event: MouseEvent<HTMLElement>) => {
        onMenuClick?.(event.currentTarget);
    }, [ onMenuClick ]);

    return (
        <Box className='lantern-card' sx={{ position: 'relative', width: '100%', minWidth: 0 }}>
            <ButtonBase
                {...{ [FOCUS_ITEM_ATTR]: '' }}
                component={href ? 'a' : 'button'}
                href={href}
                onClick={onClick}
                onContextMenu={onContextMenu}
                onKeyDown={onKeyDown}
                onKeyUp={longPress.onKeyUp}
                onBlur={longPress.onBlur}
                disableRipple
                sx={{
                    display: 'block',
                    width: '100%',
                    textAlign: 'start',
                    color: 'inherit',
                    borderRadius: `${RADIUS.md}px`,
                    // The focus ring goes on the artwork, which scales up
                    '&.Mui-focusVisible': { outline: 'none' },
                    '&:hover .lantern-card-image': {
                        transform: layout === 'desktop' ? 'scale(1.03)' : undefined
                    },
                    '&.Mui-focusVisible .lantern-card-image': {
                        transform: 'scale(1.04)',
                        outline: (theme) => `2px solid ${theme.vars.palette.secondary.main}`,
                        outlineOffset: 3,
                        boxShadow: 8,
                        [TV_SELECTOR]: {
                            transform: `scale(${TV.focusScale})`,
                            outlineWidth: TV.focusRingWidth
                        }
                    },
                    '@media (prefers-reduced-motion: reduce)': {
                        '& .lantern-card-image': { transform: 'none !important' }
                    }
                }}
            >
                <Box
                    className='lantern-card-image'
                    sx={{
                        position: 'relative',
                        width: '100%',
                        // Padding keeps the ratio on older TV browsers without `aspect-ratio`
                        paddingTop: `${CARD_ASPECT[shape] * 100}%`,
                        borderRadius: radius,
                        overflow: 'hidden',
                        bgcolor: 'action.hover',
                        transition: `transform ${MOTION.durationFast}ms ${MOTION.easingStandard}, box-shadow ${MOTION.durationFast}ms`
                    }}
                >
                    {blurhash && imageUrl && !isLoaded && !hasFailed && (
                        <BlurhashCanvas hash={blurhash} width={20} height={20} punch={1} style={imageFill} />
                    )}
                    {imageUrl && !hasFailed && (
                        <Box
                            component='img'
                            src={imageUrl}
                            alt=''
                            loading='lazy'
                            decoding='async'
                            onLoad={onLoad}
                            onError={onError}
                            sx={{
                                ...imageFill,
                                objectFit: 'cover',
                                opacity: isLoaded ? 1 : 0,
                                // Scaled up so the soft edges fall outside the frame
                                ...(isImageHidden && { filter: 'blur(20px)', transform: 'scale(1.2)' }),
                                transition: `opacity ${MOTION.durationBase}ms`
                            }}
                        />
                    )}
                    {(!imageUrl || hasFailed) && (
                        <Box
                            aria-hidden
                            sx={{
                                ...imageFill,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: 'text.secondary',
                                '& .MuiSvgIcon-root': { fontSize: '3rem' }
                            }}
                        >
                            {fallbackIcon ?? <MovieRounded />}
                        </Box>
                    )}
                    {played && (
                        <Box
                            role='img'
                            aria-label={globalize.translate('Played')}
                            sx={{
                                position: 'absolute',
                                top: 8,
                                // The menu button always shows on phones, in the other corner
                                ...(layout === 'mobile' ? { left: 8 } : { right: 8 }),
                                display: 'flex',
                                p: 0.25,
                                borderRadius: `${RADIUS.pill}px`,
                                bgcolor: 'primary.main',
                                color: 'primary.contrastText',
                                boxShadow: 2,
                                [TV_SELECTOR]: { top: 12, right: 12, '& .MuiSvgIcon-root': { fontSize: '1.75rem' } }
                            }}
                        >
                            <CheckRounded fontSize='small' />
                        </Box>
                    )}
                    {badge && (
                        <Box
                            component='span'
                            sx={{
                                position: 'absolute',
                                left: 8,
                                bottom: showProgress ? 12 : 8,
                                px: '5px',
                                borderRadius: '3px',
                                bgcolor: 'rgba(0, 0, 0, 0.72)',
                                color: '#fff',
                                fontSize: '0.6875rem',
                                fontWeight: 700,
                                lineHeight: 1.5,
                                [TV_SELECTOR]: { fontSize: '1rem', left: 12 }
                            }}
                        >
                            {badge}
                        </Box>
                    )}
                    {isRecording && (
                        <Box
                            role='img'
                            aria-label={globalize.translate('LanternRecordingNow')}
                            sx={{
                                position: 'absolute',
                                top: 8,
                                left: 8,
                                width: 14,
                                height: 14,
                                borderRadius: '50%',
                                bgcolor: 'error.main',
                                // Keeps the dot visible on red or busy artwork
                                border: '2px solid #fff',
                                boxShadow: 2,
                                [TV_SELECTOR]: { top: 12, left: 12, width: 22, height: 22 }
                            }}
                        />
                    )}
                    {showProgress && (
                        <LinearProgress
                            variant='determinate'
                            value={progress}
                            aria-label={progressLabel ?? globalize.translate('LanternPercentWatched', Math.round(progress))}
                            sx={{
                                position: 'absolute',
                                left: 0,
                                right: 0,
                                bottom: 0,
                                height: 4,
                                bgcolor: 'rgba(0, 0, 0, 0.55)',
                                [TV_SELECTOR]: { height: 6 }
                            }}
                        />
                    )}
                </Box>
                <Box sx={{ pt: 1, px: shape === 'circle' ? 0 : 0.25, textAlign: shape === 'circle' ? 'center' : 'start' }}>
                    <Typography component='span' variant='body2' noWrap sx={{ display: 'block', fontWeight: 600 }}>
                        {title}
                    </Typography>
                    {subtitle && (
                        <Typography component='span' variant='caption' noWrap sx={{ display: 'block', color: 'text.secondary' }}>
                            {subtitle}
                        </Typography>
                    )}
                </Box>
            </ButtonBase>
            {showMenuButton && (
                <IconButton
                    className='lantern-card-menu'
                    size='small'
                    tabIndex={-1}
                    aria-label={globalize.translate('ButtonMore')}
                    onClick={onMenuButtonClick}
                    sx={{
                        position: 'absolute',
                        top: 6,
                        right: 6,
                        color: '#fff',
                        bgcolor: 'rgba(0, 0, 0, 0.55)',
                        opacity: layout === 'mobile' ? 1 : 0,
                        transition: `opacity ${MOTION.durationFast}ms`,
                        '&:hover': { bgcolor: 'rgba(0, 0, 0, 0.75)' },
                        '.lantern-card:hover &, .lantern-card:focus-within &': { opacity: 1 }
                    }}
                >
                    <MoreVertRounded fontSize='small' />
                </IconButton>
            )}
        </Box>
    );
};

export default MediaCard;
