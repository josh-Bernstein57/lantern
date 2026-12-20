import ArrowDownwardRounded from '@mui/icons-material/ArrowDownwardRounded';
import ArrowUpwardRounded from '@mui/icons-material/ArrowUpwardRounded';
import CloseRounded from '@mui/icons-material/CloseRounded';
import GraphicEqRounded from '@mui/icons-material/GraphicEqRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import React, { type FC, useEffect, useRef } from 'react';

import globalize from 'lib/globalize';
import { getDisplayRunningTime } from 'scripts/datetime';

import { Artwork } from './PlayerControls';
import { getNowPlayingText } from './nowPlayingText';
import { getCurrentIndex, getMoveTarget, getSaveableIds, type QueueItem, type QueueSnapshot, queueActions } from './playQueue';

interface QueueRowProps {
    entry: QueueItem;
    index: number;
    length: number;
    isCurrent: boolean;
    /** Already played: dimmed. */
    isPast: boolean;
    isTv: boolean;
}

const QueueRow: FC<QueueRowProps> = ({ entry, index, length, isCurrent, isPast, isTv }) => {
    const id = entry.PlaylistItemId;
    const { title, subtitle } = getNowPlayingText(entry);
    const up = getMoveTarget(index, -1, length);
    const down = getMoveTarget(index, 1, length);
    const artSize = isTv ? 56 : 44;
    const buttonSize = isTv ? 'medium' : 'small';
    const label = [ title.text, ...subtitle.map(part => part.text) ].join(', ');

    if (!id) return null;
    return (
        <Box
            component='li'
            data-current={isCurrent || undefined}
            aria-current={isCurrent || undefined}
            // Left and Right move between the track and its buttons
            className='focuscontainer-x'
            sx={{
                display: 'flex',
                alignItems: 'center',
                borderRadius: '6px',
                opacity: isPast && !isCurrent ? 0.55 : 1,
                bgcolor: isCurrent ? 'rgba(255, 255, 255, 0.1)' : 'transparent',
                '&:hover': { bgcolor: 'rgba(255, 255, 255, 0.08)' }
            }}
        >
            <ButtonBase
                onClick={() => {
                    if (!isCurrent) queueActions.play(id);
                }}
                aria-label={label}
                sx={{ flexGrow: 1, minWidth: 0, justifyContent: 'flex-start', textAlign: 'left', p: isTv ? '8px' : '6px', borderRadius: '6px' }}
            >
                <Box sx={{ position: 'relative', flexShrink: 0 }}>
                    <Artwork item={entry} size={artSize} />
                    {isCurrent && (
                        <Box
                            aria-hidden
                            sx={{
                                position: 'absolute',
                                top: 0,
                                left: 0,
                                width: '100%',
                                height: '100%',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                bgcolor: 'rgba(0, 0, 0, 0.55)',
                                color: 'primary.main',
                                borderRadius: '4px'
                            }}
                        >
                            <GraphicEqRounded />
                        </Box>
                    )}
                </Box>
                <Box sx={{ minWidth: 0, flexGrow: 1, ml: 1.5 }}>
                    <Typography noWrap sx={{ fontWeight: 600, color: isCurrent ? 'primary.main' : 'inherit', fontSize: isTv ? '1.05rem' : '0.95rem' }}>
                        {title.text}
                    </Typography>
                    {subtitle.length > 0 && (
                        <Typography noWrap sx={{ color: 'text.secondary', fontSize: isTv ? '0.9rem' : '0.8rem' }}>
                            {subtitle.map(part => part.text).join(', ')}
                        </Typography>
                    )}
                </Box>
                {Boolean(entry.RunTimeTicks) && (
                    <Typography component='span' sx={{ color: 'text.secondary', fontSize: isTv ? '0.9rem' : '0.8rem', ml: 1.5, fontVariantNumeric: 'tabular-nums' }}>
                        {getDisplayRunningTime(entry.RunTimeTicks)}
                    </Typography>
                )}
            </ButtonBase>
            <IconButton
                size={buttonSize}
                aria-label={globalize.translate('Up')}
                title={globalize.translate('Up')}
                disabled={up === undefined}
                onClick={() => {
                    if (up !== undefined) queueActions.move(id, up);
                }}
                sx={{ color: 'text.secondary', ml: 0.5 }}
            >
                <ArrowUpwardRounded fontSize='small' />
            </IconButton>
            <IconButton
                size={buttonSize}
                aria-label={globalize.translate('Down')}
                title={globalize.translate('Down')}
                disabled={down === undefined}
                onClick={() => {
                    if (down !== undefined) queueActions.move(id, down);
                }}
                sx={{ color: 'text.secondary' }}
            >
                <ArrowDownwardRounded fontSize='small' />
            </IconButton>
            <IconButton
                size={buttonSize}
                aria-label={globalize.translate('ButtonRemove')}
                title={globalize.translate('ButtonRemove')}
                onClick={() => {
                    queueActions.remove(id);
                }}
                sx={{ color: 'text.secondary', mr: 0.5 }}
            >
                <CloseRounded fontSize='small' />
            </IconButton>
        </Box>
    );
};

interface QueueListProps {
    queue: QueueSnapshot;
    isTv: boolean;
}

/**
 * The play queue: every track, the playing one marked and scrolled to, those already played dimmed. Pick a track to
 * play it; each has buttons to move it up or down (no dragging, so it works with a remote) and to take it out.
 */
const QueueList: FC<QueueListProps> = ({ queue, isTv }) => {
    const listRef = useRef<HTMLUListElement>(null);
    const currentIndex = getCurrentIndex(queue);
    const canSave = getSaveableIds(queue.items).length > 0;

    // Keep the playing track in view as the queue moves on, unless the list is being browsed
    useEffect(() => {
        const list = listRef.current;
        if (!list || list.contains(document.activeElement)) return;
        const row = list.querySelector<HTMLElement>('[data-current]');
        const scroller = list.closest<HTMLElement>('[data-queue-scroller]');
        if (row && scroller) scroller.scrollTop = Math.max(0, row.offsetTop - list.offsetTop - 8);
    }, [ queue.currentId, queue.items.length ]);

    return (
        <Box>
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1 }}>
                {canSave && (
                    <Button size={isTv ? 'medium' : 'small'} color='inherit' variant='outlined' onClick={queueActions.save} sx={{ whiteSpace: 'nowrap' }}>
                        {globalize.translate('LanternSaveAsPlaylist')}
                    </Button>
                )}
                {queue.items.length > 1 && (
                    <Button size={isTv ? 'medium' : 'small'} color='inherit' variant='outlined' onClick={queueActions.clear} sx={{ whiteSpace: 'nowrap', ml: '8px' }}>
                        {globalize.translate('ClearQueue')}
                    </Button>
                )}
            </Box>
            <Box
                component='ul'
                ref={listRef}
                aria-label={globalize.translate('LanternUpNext')}
                sx={{ listStyle: 'none', m: 0, p: 0, position: 'relative' }}
            >
                {queue.items.map((entry, index) => (
                    <QueueRow
                        key={entry.PlaylistItemId ?? `${entry.Id}-${index}`}
                        entry={entry}
                        index={index}
                        length={queue.items.length}
                        isCurrent={index === currentIndex}
                        isPast={currentIndex >= 0 && index < currentIndex}
                        isTv={isTv}
                    />
                ))}
            </Box>
        </Box>
    );
};

export default QueueList;
