import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import ArrowDownwardRounded from '@mui/icons-material/ArrowDownwardRounded';
import ArrowUpwardRounded from '@mui/icons-material/ArrowUpwardRounded';
import CloseRounded from '@mui/icons-material/CloseRounded';
import DragIndicatorRounded from '@mui/icons-material/DragIndicatorRounded';
import MoreHorizRounded from '@mui/icons-material/MoreHorizRounded';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import React, { type DragEvent, type FC, type MouseEvent, type ReactNode, useCallback, useState } from 'react';

import itemContextMenu from 'components/itemContextMenu';
import { playbackManager } from 'components/playback/playbackmanager';
import { useLayoutMode } from 'components/ui';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import { getDisplayRunningTime } from 'scripts/datetime';

import { useChangePlaylist } from '../../hooks/useListQueries';
import { getNowPlayingText } from '../../player/nowPlayingText';
import { Artwork } from '../../player/PlayerControls';
import { PAGE_GUTTER } from '../Billboard';
import LoadMore from '../LoadMore';

/** Rows drawn at first, and added each time the end comes near: a playlist can hold thousands. */
const ROW_STEP = 100;

interface RowProps {
    entry: BaseItemDto;
    index: number;
    length: number;
    canEdit: boolean;
    playlistId: string;
    isDropTarget: boolean;
    onPlay: (index: number) => void;
    onMove: (from: number, to: number) => void;
    onRemove: (index: number) => void;
    onDragStart: (index: number) => void;
    onDragOver: (index: number) => void;
    onDrop: () => void;
    onDragEnd: () => void;
    onChanged: () => void;
}

const RowButton: FC<{ label: string; name: string; disabled?: boolean; onClick: (event: MouseEvent<HTMLElement>) => void; children: ReactNode }> = ({
    label, name, disabled, onClick, children
}) => (
    <IconButton aria-label={`${label}: ${name}`} title={label} disabled={disabled} onClick={onClick} sx={{ color: 'text.secondary' }}>
        {children}
    </IconButton>
);

/** One entry: a button that plays the playlist from it, then the ways to move it or take it out. */
const Row: FC<RowProps> = ({
    entry, index, length, canEdit, playlistId, isDropTarget, onPlay, onMove, onRemove, onDragStart, onDragOver, onDrop, onDragEnd, onChanged
}) => {
    const { user } = useApi();
    const layout = useLayoutMode();
    const isTv = layout === 'tv';
    const isDesktop = layout === 'desktop';
    const { title, subtitle } = getNowPlayingText(entry);
    const line = subtitle.map(part => part.text).join(', ');

    const onMore = useCallback((event: MouseEvent<HTMLElement>) => {
        if (!user) return;
        itemContextMenu.show({
            // Where it is in the list, for "Move to top" and "Move to bottom"
            item: { ...entry, PlaylistIndex: index, PlaylistItemCount: length },
            user,
            positionTo: event.currentTarget,
            playlistId,
            canEditPlaylist: canEdit,
            playAllFromHere: false,
            queueAllFromHere: false,
            share: true
        })
            .then((result: { updated?: boolean; deleted?: boolean }) => {
                if (result.updated || result.deleted) onChanged();
            })
            // Rejects when dismissed
            .catch(() => { /* no-op */ });
    }, [ canEdit, entry, index, length, onChanged, playlistId, user ]);

    const handleDragStart = useCallback((event: DragEvent) => {
        event.dataTransfer.effectAllowed = 'move';
        // Firefox only starts a drag that carries something
        event.dataTransfer.setData('text/plain', title.text);
        onDragStart(index);
    }, [ index, onDragStart, title.text ]);
    const handleDragOver = useCallback((event: DragEvent) => {
        event.preventDefault();
        onDragOver(index);
    }, [ index, onDragOver ]);
    const handleDrop = useCallback((event: DragEvent) => {
        event.preventDefault();
        onDrop();
    }, [ onDrop ]);

    const canDrag = canEdit && isDesktop;
    return (
        <Box
            component='li'
            // Left and Right move between the title and its buttons
            className='focuscontainer-x'
            {...(canDrag && {
                draggable: true, onDragStart: handleDragStart, onDragOver: handleDragOver, onDrop: handleDrop, onDragEnd
            })}
            sx={{
                display: 'flex',
                alignItems: 'center',
                borderRadius: '6px',
                outline: isDropTarget ? '2px solid' : 'none',
                outlineColor: 'primary.main',
                '&:hover': { bgcolor: 'rgba(255, 255, 255, 0.08)' }
            }}
        >
            {canDrag && <DragIndicatorRounded aria-hidden sx={{ color: 'text.disabled', cursor: 'grab', flexShrink: 0 }} />}
            <ButtonBase
                onClick={() => onPlay(index)}
                aria-label={[ globalize.translate('Play'), title.text, line ].filter(Boolean).join(', ')}
                sx={{ flexGrow: 1, minWidth: 0, justifyContent: 'flex-start', textAlign: 'left', p: isTv ? '10px' : '6px', borderRadius: '6px' }}
            >
                <Artwork item={entry} size={isTv ? 64 : 48} />
                <Box sx={{ minWidth: 0, flexGrow: 1, ml: '14px' }}>
                    <Typography noWrap sx={{ fontWeight: 600, fontSize: isTv ? '1.15rem' : '1rem' }}>{title.text}</Typography>
                    {line && <Typography noWrap sx={{ color: 'text.secondary', fontSize: isTv ? '1rem' : '0.875rem' }}>{line}</Typography>}
                </Box>
                {Boolean(entry.RunTimeTicks) && layout !== 'mobile' && (
                    <Typography component='span' sx={{ color: 'text.secondary', ml: '16px', fontVariantNumeric: 'tabular-nums' }}>
                        {getDisplayRunningTime(entry.RunTimeTicks)}
                    </Typography>
                )}
            </ButtonBase>
            {canEdit && layout !== 'mobile' && (
                <>
                    <RowButton label={globalize.translate('Up')} name={title.text} disabled={index === 0} onClick={() => onMove(index, index - 1)}>
                        <ArrowUpwardRounded fontSize='small' />
                    </RowButton>
                    <RowButton label={globalize.translate('Down')} name={title.text} disabled={index === length - 1} onClick={() => onMove(index, index + 1)}>
                        <ArrowDownwardRounded fontSize='small' />
                    </RowButton>
                    <RowButton label={globalize.translate('RemoveFromPlaylist')} name={title.text} onClick={() => onRemove(index)}>
                        <CloseRounded fontSize='small' />
                    </RowButton>
                </>
            )}
            <RowButton label={globalize.translate('ButtonMore')} name={title.text} onClick={onMore}>
                <MoreHorizRounded />
            </RowButton>
        </Box>
    );
};

interface PlaylistItemsProps {
    playlistId: string;
    items: BaseItemDto[];
    canEdit: boolean;
    onChanged: () => void;
}

/**
 * What's in a playlist, in order. Picking an entry plays on from it. Whoever may change the playlist can drag
 * entries (with a mouse), move them with buttons (which a remote can work too) and take them out.
 */
const PlaylistItems: FC<PlaylistItemsProps> = ({ playlistId, items, canEdit, onChanged }) => {
    const layout = useLayoutMode();
    const { mutate } = useChangePlaylist(playlistId);
    const [ shown, setShown ] = useState(ROW_STEP);
    const [ drag, setDrag ] = useState<{ from: number; over: number }>();

    const onPlay = useCallback((index: number) => {
        playbackManager.play({ items, startIndex: index }).catch((err: unknown) => {
            console.error('[PlaylistItems] failed to play', err);
        });
    }, [ items ]);
    const onMove = useCallback((from: number, to: number) => mutate({ entry: items[from], to }), [ items, mutate ]);
    const onRemove = useCallback((index: number) => mutate({ entry: items[index] }), [ items, mutate ]);

    const onDragStart = useCallback((index: number) => setDrag({ from: index, over: index }), []);
    const onDragOver = useCallback((index: number) => {
        setDrag(current => (current && current.over !== index ? { ...current, over: index } : current));
    }, []);
    const onDragEnd = useCallback(() => setDrag(undefined), []);
    const onDrop = useCallback(() => {
        if (drag && drag.from !== drag.over) onMove(drag.from, drag.over);
        setDrag(undefined);
    }, [ drag, onMove ]);
    const showMore = useCallback(() => setShown(count => count + ROW_STEP), []);

    return (
        <Box component='section' sx={{ px: PAGE_GUTTER[layout], py: '16px', maxWidth: 1200 }}>
            <Box component='ol' aria-label={globalize.translate('Items')} sx={{ listStyle: 'none', m: 0, p: 0 }}>
                {items.slice(0, shown).map((entry, index) => (
                    <Row
                        key={entry.PlaylistItemId ?? `${entry.Id}-${index}`}
                        entry={entry}
                        index={index}
                        length={items.length}
                        canEdit={canEdit}
                        playlistId={playlistId}
                        isDropTarget={Boolean(drag) && drag?.over === index && drag.from !== index}
                        onPlay={onPlay}
                        onMove={onMove}
                        onRemove={onRemove}
                        onDragStart={onDragStart}
                        onDragOver={onDragOver}
                        onDrop={onDrop}
                        onDragEnd={onDragEnd}
                        onChanged={onChanged}
                    />
                ))}
            </Box>
            <LoadMore hasMore={shown < items.length} isLoading={false} onLoadMore={showMore} />
        </Box>
    );
};

export default PlaylistItems;
