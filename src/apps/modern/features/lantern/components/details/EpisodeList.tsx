import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import PlayArrowRounded from '@mui/icons-material/PlayArrowRounded';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import LinearProgress from '@mui/material/LinearProgress';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useMemo } from 'react';

import { playbackManager } from 'components/playback/playbackmanager';
import { appRouter } from 'components/router/appRouter';
import { useLayoutMode } from 'components/ui';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import { getDisplayDuration } from 'scripts/datetime';

import { getCardImage } from '../../utils/itemImage';
import { getPlayState, getSeasonEpisodeText } from '../../utils/itemText';
import { playItem } from '../../utils/playItem';
import { guardSpoilers, isSpoiler, SPOILER_IMAGE_SX } from '../../utils/spoilers';
import { PAGE_GUTTER } from '../Billboard';

const THUMB_WIDTH = { desktop: 224, mobile: 136 } as const;

// No `inset`: older TV browsers don't support it
const fill = { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' } as const;

/** One episode: its still (which plays it), number and name (which open its page), length and synopsis. */
const EpisodeListItem: FC<{ episode: BaseItemDto }> = ({ episode: listed }) => {
    const isHidden = isSpoiler(listed);
    const episode = useMemo(() => guardSpoilers(listed), [ listed ]);
    const { api } = useApi();
    const layout = useLayoutMode();
    const isMobile = layout === 'mobile';
    const width = THUMB_WIDTH[isMobile ? 'mobile' : 'desktop'];
    const image = useMemo(() => getCardImage(api, episode, 'landscape', width * Math.min(window.devicePixelRatio || 1, 2), {
        preferEpisodeImage: true
    }), [ api, episode, width ]);
    const href = useMemo(() => appRouter.getRouteUrl(episode, { context: 'tvshows' }), [ episode ]);
    const { title } = getSeasonEpisodeText(episode);
    const { progress, played } = getPlayState(episode);
    const length = episode.RunTimeTicks ? getDisplayDuration(episode.RunTimeTicks) : undefined;
    const canPlay = playbackManager.canPlay(episode);
    const onPlay = useCallback(() => playItem(episode), [ episode ]);

    const thumb = (
        <Box sx={{ position: 'relative', width, flexShrink: 0, paddingTop: `${width * 0.5625}px`, borderRadius: '6px', overflow: 'hidden', bgcolor: 'action.hover' }}>
            {image && <Box component='img' src={image.url} alt='' loading='lazy' sx={{ ...fill, objectFit: 'cover', ...(isHidden && SPOILER_IMAGE_SX) }} />}
            {canPlay && (
                <Box
                    className='lanternEpisodePlay'
                    aria-hidden
                    sx={{
                        position: 'absolute',
                        top: '50%',
                        left: '50%',
                        width: 40,
                        height: 40,
                        mt: '-20px',
                        ml: '-20px',
                        borderRadius: '50%',
                        border: '2px solid #fff',
                        bgcolor: 'rgba(0, 0, 0, 0.5)',
                        color: '#fff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        opacity: isMobile ? 1 : 0,
                        transition: 'opacity 150ms'
                    }}
                >
                    <PlayArrowRounded />
                </Box>
            )}
            {played && (
                <CheckCircleRounded
                    aria-label={globalize.translate('Played')}
                    sx={{ position: 'absolute', top: '6px', right: '6px', color: 'primary.main', bgcolor: '#fff', borderRadius: '50%' }}
                />
            )}
            {progress !== undefined && progress > 0 && progress < 100 && (
                <LinearProgress
                    variant='determinate'
                    value={progress}
                    aria-label={globalize.translate('LanternPercentWatched', Math.round(progress))}
                    sx={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 4 }}
                />
            )}
        </Box>
    );

    return (
        <Box
            component='li'
            sx={{
                py: '16px',
                borderBottom: '1px solid',
                borderColor: 'divider',
                '&:last-of-type': { borderBottom: 0 }
            }}
        >
            <Box sx={{ display: 'flex', alignItems: isMobile ? 'center' : 'flex-start' }}>
                {canPlay ? (
                    <ButtonBase
                        aria-label={globalize.translate('LanternPlayEpisode', episode.Name ?? '')}
                        onClick={onPlay}
                        sx={{
                            borderRadius: '6px',
                            flexShrink: 0,
                            '&:hover .lanternEpisodePlay, &.Mui-focusVisible .lanternEpisodePlay': { opacity: 1 }
                        }}
                    >
                        {thumb}
                    </ButtonBase>
                ) : thumb}
                <Box sx={{ flexGrow: 1, minWidth: 0, ml: '16px' }}>
                    <Box sx={{ display: 'flex', alignItems: 'baseline' }}>
                        <Link
                            href={href}
                            color='inherit'
                            underline='hover'
                            variant='body1'
                            sx={{ fontWeight: 700, flexGrow: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                        >
                            {title}
                        </Link>
                        {length && !isMobile && (
                            <Typography variant='body2' sx={{ color: 'text.secondary', ml: '16px', flexShrink: 0 }}>{length}</Typography>
                        )}
                    </Box>
                    {isMobile ? (
                        length && <Typography variant='body2' sx={{ color: 'text.secondary' }}>{length}</Typography>
                    ) : (
                        <Overview text={episode.Overview} />
                    )}
                </Box>
            </Box>
            {isMobile && <Overview text={episode.Overview} />}
        </Box>
    );
};

const Overview: FC<{ text?: string | null }> = ({ text }) => (text ? (
    <Typography
        variant='body2'
        component='p'
        sx={{
            color: 'text.secondary',
            mt: '8px',
            display: '-webkit-box',
            WebkitLineClamp: 3,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden'
        }}
    >
        {text}
    </Typography>
) : null);

/** A season's episodes as a list (desktop and phone; TV uses a row of cards instead). */
const EpisodeList: FC<{ episodes: BaseItemDto[] }> = ({ episodes }) => {
    const layout = useLayoutMode();
    return (
        <Box component='ol' sx={{ listStyle: 'none', m: 0, p: 0, px: PAGE_GUTTER[layout], maxWidth: 1100 }}>
            {episodes.map(episode => <EpisodeListItem key={episode.Id} episode={episode} />)}
        </Box>
    );
};

export default EpisodeList;
