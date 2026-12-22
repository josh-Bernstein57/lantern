import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import MoreHorizRounded from '@mui/icons-material/MoreHorizRounded';
import PlayArrowRounded from '@mui/icons-material/PlayArrowRounded';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import IconButton from '@mui/material/IconButton';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import React, { type FC, type MouseEvent, useCallback } from 'react';

import itemContextMenu from 'components/itemContextMenu';
import { playbackManager } from 'components/playback/playbackmanager';
import { appRouter } from 'components/router/appRouter';
import { useLayoutMode } from 'components/ui';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import { getDisplayRunningTime } from 'scripts/datetime';

import { getGuestArtists, groupByDisc } from '../../utils/music';
import { PAGE_GUTTER } from '../Billboard';

interface TrackRowProps {
    track: BaseItemDto;
    album: BaseItemDto;
    onPlay: (track: BaseItemDto) => void;
    onChanged: () => void;
}

/** One track: a button that plays the album from it (number, name, guest artists, length), and its menu. */
const TrackRow: FC<TrackRowProps> = ({ track, album, onPlay, onChanged }) => {
    const { user } = useApi();
    const layout = useLayoutMode();
    const guests = getGuestArtists(track, album);
    const length = track.RunTimeTicks ? getDisplayRunningTime(track.RunTimeTicks) : undefined;

    // The number and length match the name's size (a TV's larger type)
    const sideText = { color: 'text.secondary', fontSize: layout === 'tv' ? '1.15rem' : '0.95rem' } as const;
    const onClick = useCallback(() => onPlay(track), [ onPlay, track ]);
    const onMore = useCallback((event: MouseEvent<HTMLElement>) => {
        if (!user) return;
        itemContextMenu.show({
            item: track,
            user,
            positionTo: event.currentTarget,
            open: false,
            openAlbum: false,
            playAllFromHere: false,
            queueAllFromHere: false,
            cancelTimer: false,
            record: false,
            share: true
        })
            .then((result: { updated?: boolean; deleted?: boolean }) => {
                if (result.updated || result.deleted) onChanged();
            })
            // Rejects when dismissed
            .catch(() => { /* no-op */ });
    }, [ onChanged, track, user ]);

    return (
        <Box component='li' sx={{ display: 'flex', alignItems: 'center' }}>
            <ButtonBase
                onClick={onClick}
                aria-label={[ globalize.translate('Play'), track.Name, ...guests ].filter(Boolean).join(', ')}
                sx={{
                    flexGrow: 1,
                    minWidth: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'flex-start',
                    textAlign: 'left',
                    py: layout === 'tv' ? '14px' : '10px',
                    px: '12px',
                    borderRadius: '6px',
                    '&:hover, &.Mui-focusVisible': { bgcolor: 'rgba(255, 255, 255, 0.08)' },
                    '&:hover .lanternTrackNumber, &.Mui-focusVisible .lanternTrackNumber': { display: 'none' },
                    '&:hover .lanternTrackPlay, &.Mui-focusVisible .lanternTrackPlay': { display: 'block' }
                }}
            >
                <Box aria-hidden sx={{ ...sideText, width: '2.5em', flexShrink: 0, textAlign: 'center' }}>
                    <span className='lanternTrackNumber'>{track.IndexNumber ?? '·'}</span>
                    <PlayArrowRounded className='lanternTrackPlay' sx={{ display: 'none', mx: 'auto', color: 'text.primary' }} />
                </Box>
                <Box sx={{ flexGrow: 1, minWidth: 0, ml: '8px' }}>
                    <Typography
                        variant={layout === 'tv' ? 'h6' : 'body1'}
                        component='span'
                        sx={{ display: 'block', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                    >
                        {track.Name}
                    </Typography>
                    {guests.length > 0 && (
                        <Typography variant='body2' component='span' sx={{ display: 'block', color: 'text.secondary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {guests.join(', ')}
                        </Typography>
                    )}
                </Box>
                {length && (
                    <Typography variant='body2' component='span' sx={{ ...sideText, ml: '16px', flexShrink: 0 }}>
                        {length}
                    </Typography>
                )}
            </ButtonBase>
            <IconButton aria-label={`${globalize.translate('ButtonMore')}: ${track.Name ?? ''}`} onClick={onMore} sx={{ ml: '4px', color: 'text.secondary' }}>
                <MoreHorizRounded />
            </IconButton>
        </Box>
    );
};

interface TrackListProps {
    album: BaseItemDto;
    tracks: BaseItemDto[];
    /** A heading, when the page is about something else (a song): its name leads to the album. */
    title?: string;
    onChanged: () => void;
}

/** An album's tracks, under a heading per disc when there's more than one. Picking one plays the album from there. */
const TrackList: FC<TrackListProps> = ({ album, tracks, title, onChanged }) => {
    const layout = useLayoutMode();
    const onPlay = useCallback((track: BaseItemDto) => {
        playbackManager.play({ items: tracks, startIndex: Math.max(0, tracks.indexOf(track)) }).catch((err: unknown) => {
            console.error('[TrackList] failed to play', err);
        });
    }, [ tracks ]);

    return (
        <Box component='section' aria-label={globalize.translate('Songs')} sx={{ px: PAGE_GUTTER[layout], py: '8px', maxWidth: 1100 }}>
            {title && (
                <Typography variant='h4' component='h2' sx={{ fontWeight: 700, mt: '16px', mb: '8px', px: '12px' }}>
                    <Link href={appRouter.getRouteUrl(album)} color='inherit' underline='hover'>{title}</Link>
                </Typography>
            )}
            {groupByDisc(tracks).map(disc => (
                <Box key={disc.number ?? 'all'} sx={{ mb: '8px' }}>
                    {disc.number !== undefined && (
                        <Typography variant='h6' component='h2' sx={{ fontWeight: 700, mt: '16px', mb: '4px', px: '12px' }}>
                            {globalize.translate('ValueDiscNumber', disc.number)}
                        </Typography>
                    )}
                    <Box component='ol' sx={{ listStyle: 'none', m: 0, p: 0 }}>
                        {disc.tracks.map(track => (
                            <TrackRow key={track.Id} track={track} album={album} onPlay={onPlay} onChanged={onChanged} />
                        ))}
                    </Box>
                </Box>
            ))}
        </Box>
    );
};

export default TrackList;
