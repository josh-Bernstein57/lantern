import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import type { UserItemDataDto } from '@jellyfin/sdk/lib/generated-client/models/user-item-data-dto';
import BookmarkBorderRounded from '@mui/icons-material/BookmarkBorderRounded';
import BookmarkRounded from '@mui/icons-material/BookmarkRounded';
import CheckRounded from '@mui/icons-material/CheckRounded';
import FavoriteBorderRounded from '@mui/icons-material/FavoriteBorderRounded';
import FavoriteRounded from '@mui/icons-material/FavoriteRounded';
import MoreHorizRounded from '@mui/icons-material/MoreHorizRounded';
import MovieRounded from '@mui/icons-material/MovieRounded';
import PlayArrowRounded from '@mui/icons-material/PlayArrowRounded';
import ReplayRounded from '@mui/icons-material/ReplayRounded';
import ShuffleRounded from '@mui/icons-material/ShuffleRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import { useQueryClient } from '@tanstack/react-query';
import React, { type FC, type MouseEvent, type ReactNode, useCallback, useEffect, useRef } from 'react';

import { useToggleFavoriteMutation } from 'apps/modern/features/libraries/hooks/api/useToggleFavorite';
import { useTogglePlayedMutation } from 'apps/modern/features/libraries/hooks/api/useTogglePlayed';
import focusManager from 'components/focusManager';
import itemContextMenu from 'components/itemContextMenu';
import itemHelper from 'components/itemHelper';
import { playbackManager } from 'components/playback/playbackmanager';
import { appRouter } from 'components/router/appRouter';
import { useLayoutMode } from 'components/ui';
import { useApi } from 'hooks/useApi';
import { getItemQuery } from 'hooks/useItem';
import globalize from 'lib/globalize';

import { useToggleWatchlist } from '../../hooks/useToggleWatchlist';
import RecapButton from '../../plugin/RecapButton';
import { isMusicPage, type TrackChoice } from '../../utils/details';
import { getEpisodeNumber } from '../../utils/itemText';
import { isResumable } from '../../utils/playItem';
import { canWatchlist, isOnWatchlist } from '../../utils/watchlist';

interface IconActionProps {
    label: string;
    isActive?: boolean;
    onClick: (event: MouseEvent<HTMLElement>) => void;
    children: ReactNode;
}

/** A round button for a secondary action, filled in when it's on (in My List, watched). */
const IconAction: FC<IconActionProps> = ({ label, isActive = false, onClick, children }) => (
    <IconButton
        aria-label={label}
        aria-pressed={isActive}
        title={label}
        onClick={onClick}
        sx={{
            width: 48,
            height: 48,
            border: '2px solid',
            borderColor: isActive ? 'transparent' : 'rgba(255, 255, 255, 0.5)',
            color: '#fff',
            bgcolor: isActive ? 'primary.main' : 'rgba(42, 42, 42, 0.6)',
            '&:hover': { borderColor: '#fff', bgcolor: isActive ? 'primary.main' : 'rgba(42, 42, 42, 0.8)' }
        }}
    >
        {children}
    </IconButton>
);

const secondaryButton = {
    bgcolor: 'rgba(109, 109, 110, 0.7)',
    color: '#fff',
    fontWeight: 700,
    '&:hover': { bgcolor: 'rgba(109, 109, 110, 0.5)' }
};

interface DetailsActionsProps {
    item: BaseItemDto;
    /** The version and tracks picked on the page, if it offers a choice. */
    choice?: TrackChoice;
    /** What Play plays, if not the item itself: a show's next episode. */
    playTarget?: BaseItemDto;
    /** What to call Play when it doesn't play: a string to translate, such as Read. */
    playLabel?: string;
    /** Offer Shuffle (a show). */
    canShuffle?: boolean;
    /** Shows a change to the user's data at once, before the server confirms it. */
    onUserDataChange: (userData: UserItemDataDto | undefined) => void;
    /** Something changed on the server: refetch the page. */
    onChanged: () => void;
    /** More buttons, after Play. */
    children?: ReactNode;
}

/**
 * The page's buttons: Play or Resume, Start over, the trailer, My List, watched and the menu of everything else.
 * On TV, Play has focus when the page opens, so OK starts watching.
 */
const DetailsActions: FC<DetailsActionsProps> = ({
    item, choice, playTarget, playLabel = 'Play', canShuffle = false, onUserDataChange, onChanged, children
}) => {
    const { api, user } = useApi();
    const queryClient = useQueryClient();
    const layout = useLayoutMode();
    const playRef = useRef<HTMLButtonElement>(null);
    const { mutateAsync: toggleFavorite, isPending: isFavoritePending } = useToggleFavoriteMutation();
    const { mutateAsync: toggleWatchlist, isPending: isWatchlistPending } = useToggleWatchlist();
    const { mutateAsync: togglePlayed, isPending: isPlayedPending } = useTogglePlayedMutation();

    const target = playTarget ?? item;
    const canPlay = playbackManager.canPlay(target);
    const resumable = isResumable(target);
    // "Resume S1 · E3" when Play is for a show's next episode
    const episodeLabel = target !== item && target.Type === 'Episode' ? getEpisodeNumber(target) : '';
    const hasTrailer = Boolean(item.LocalTrailerCount || item.RemoteTrailers?.length)
        && playbackManager.getSupportedCommands().includes('PlayTrailers');
    const isFavorite = Boolean(item.UserData?.IsFavorite);
    const isPlayed = Boolean(item.UserData?.Played);
    const isMobile = layout === 'mobile';

    const groupRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (layout !== 'tv') return;
        // Play, or the first button when there's nothing to play (a person), so the remote always starts here
        const first = playRef.current ?? groupRef.current?.querySelector('button');
        if (first) focusManager.focus(first);
    }, [ layout ]);

    const play = useCallback((startPositionTicks: number) => {
        playbackManager.play({
            items: [ target ],
            startPositionTicks,
            ...(choice && target === item && {
                mediaSourceId: choice.mediaSourceId,
                audioStreamIndex: choice.audioStreamIndex,
                subtitleStreamIndex: choice.subtitleStreamIndex
            })
        }).catch((err: unknown) => {
            console.error('[DetailsActions] failed to play', err);
        });
    }, [ choice, item, target ]);

    const onPlay = useCallback(() => {
        play(resumable ? target.UserData?.PlaybackPositionTicks ?? 0 : 0);
    }, [ play, resumable, target ]);
    const onShuffle = useCallback(() => {
        playbackManager.shuffle(item);
    }, [ item ]);
    const onStartOver = useCallback(() => play(0), [ play ]);
    const onTrailer = useCallback(() => {
        playbackManager.playTrailers(item).catch((err: unknown) => {
            console.error('[DetailsActions] failed to play the trailer', err);
        });
    }, [ item ]);

    /** Shows a change at once; the refetch replaces it, or it's undone if the server refuses. */
    const change = useCallback((changes: Partial<UserItemDataDto>, save: () => Promise<unknown>) => {
        onUserDataChange({ ...item.UserData, ...changes } as UserItemDataDto);
        save()
            .then(onChanged)
            .catch((err: unknown) => {
                console.error('[DetailsActions] failed to update user data', err);
                onUserDataChange(undefined);
            });
    }, [ item, onChanged, onUserDataChange ]);

    const onToggleFavorite = useCallback(() => {
        if (isFavoritePending) return;
        change({ IsFavorite: !isFavorite }, () => toggleFavorite({ itemId: item.Id!, isFavorite }));
    }, [ change, isFavorite, isFavoritePending, item, toggleFavorite ]);

    const canList = canWatchlist(item);
    const isListed = isOnWatchlist(item);
    const onToggleWatchlist = useCallback(() => {
        if (isWatchlistPending) return;
        change({ Likes: isListed ? null : true }, () => toggleWatchlist(item));
    }, [ change, isListed, isWatchlistPending, item, toggleWatchlist ]);

    const onTogglePlayed = useCallback(() => {
        if (isPlayedPending) return;
        change(
            { Played: !isPlayed, PlaybackPositionTicks: 0, PlayedPercentage: undefined },
            () => togglePlayed({ itemId: item.Id!, isPlayed })
        );
    }, [ change, isPlayed, isPlayedPending, item, togglePlayed ]);

    const onMore = useCallback(async (event: MouseEvent<HTMLElement>) => {
        if (!user) return;
        const button = event.currentTarget;
        // With several versions, the menu (delete, edit, download…) is for the one picked
        const versionId = choice?.mediaSourceId;
        const menuItem = versionId && versionId !== item.Id ?
            await queryClient.query(getItemQuery(api, versionId, user.Id)) :
            item;

        itemContextMenu.show({
            item: menuItem,
            user,
            positionTo: button,
            open: false,
            play: false,
            playAllFromHere: false,
            queueAllFromHere: false,
            cancelTimer: false,
            record: false,
            deleteItem: menuItem.CanDelete === true,
            shuffle: false,
            // An album or artist: a mix of music like it
            instantMix: isMusicPage(item),
            share: true
        })
            .then((result: { updated?: boolean; deleted?: boolean }) => {
                if (result.deleted) {
                    const parentId = menuItem.SeasonId || menuItem.SeriesId || menuItem.ParentId;
                    // Its page is gone: go up to the season or show, or Home
                    Promise.resolve(parentId ? appRouter.showItem(parentId, menuItem.ServerId) : appRouter.goHome())
                        .catch((err: unknown) => console.error('[DetailsActions] failed to leave a deleted item', err));
                } else if (result.updated) {
                    onChanged();
                }
            })
            // Rejects when dismissed
            .catch(() => { /* no-op */ });
    }, [ api, choice, item, onChanged, queryClient, user ]);

    return (
        <Box
            // Every button takes focus, so the remote moves to whichever is nearest from above or below
            ref={groupRef}
            role='group'
            aria-label={globalize.translate('LanternActions')}
            sx={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                // Spacing without flex gap (older TV browsers): a margin on every button, cancelled on the row
                m: '-6px',
                // (&& so it wins over the buttons' own margin, whatever order the styles load in)
                '&& > *': { m: '6px' }
            }}
        >
            {canPlay && (
                <Button
                    ref={playRef}
                    variant='contained'
                    size='large'
                    startIcon={<PlayArrowRounded />}
                    onClick={onPlay}
                    sx={{
                        bgcolor: '#fff',
                        color: '#000',
                        fontWeight: 700,
                        px: '28px',
                        '&:hover': { bgcolor: 'rgba(255, 255, 255, 0.8)' },
                        ...(isMobile && { width: 'calc(100% - 12px)' })
                    }}
                >
                    {[ globalize.translate(resumable ? 'ButtonResume' : playLabel), episodeLabel ].filter(Boolean).join(' ')}
                </Button>
            )}
            {canPlay && resumable && (
                <Button
                    variant='contained'
                    size='large'
                    startIcon={<ReplayRounded />}
                    onClick={onStartOver}
                    sx={{ ...secondaryButton, ...(isMobile && { width: 'calc(100% - 12px)' }) }}
                >
                    {globalize.translate('LanternStartOver')}
                </Button>
            )}
            {canPlay && <RecapButton item={target} sx={secondaryButton} />}
            {children}
            {hasTrailer && (
                <Button variant='contained' size='large' startIcon={<MovieRounded />} onClick={onTrailer} sx={secondaryButton}>
                    {globalize.translate('ButtonTrailer')}
                </Button>
            )}
            {canShuffle && canPlay && (
                <IconAction label={globalize.translate('Shuffle')} onClick={onShuffle}>
                    <ShuffleRounded />
                </IconAction>
            )}
            {canList && (
                <IconAction
                    label={globalize.translate(isListed ? 'LanternRemoveFromMyList' : 'LanternAddToMyList')}
                    isActive={isListed}
                    onClick={onToggleWatchlist}
                >
                    {isListed ? <BookmarkRounded /> : <BookmarkBorderRounded />}
                </IconAction>
            )}
            {itemHelper.canRate(item) && (
                <IconAction
                    label={globalize.translate(isFavorite ? 'RemoveFromFavorites' : 'AddToFavorites')}
                    isActive={isFavorite}
                    onClick={onToggleFavorite}
                >
                    {isFavorite ? <FavoriteRounded /> : <FavoriteBorderRounded />}
                </IconAction>
            )}
            {item.UserData && itemHelper.canMarkPlayed(item) && (
                <IconAction
                    label={globalize.translate(isPlayed ? 'MarkUnplayed' : 'MarkPlayed')}
                    isActive={isPlayed}
                    onClick={onTogglePlayed}
                >
                    <CheckRounded />
                </IconAction>
            )}
            <IconAction label={globalize.translate('ButtonMore')} onClick={onMore}>
                <MoreHorizRounded />
            </IconAction>
        </Box>
    );
};

export default DetailsActions;
