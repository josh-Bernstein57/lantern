import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import type { UserItemDataDto } from '@jellyfin/sdk/lib/generated-client/models/user-item-data-dto';
import BookmarkBorderRounded from '@mui/icons-material/BookmarkBorderRounded';
import BookmarkRounded from '@mui/icons-material/BookmarkRounded';
import CheckRounded from '@mui/icons-material/CheckRounded';
import FavoriteBorderRounded from '@mui/icons-material/FavoriteBorderRounded';
import FavoriteRounded from '@mui/icons-material/FavoriteRounded';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import MoreVertRounded from '@mui/icons-material/MoreVertRounded';
import PlayArrowRounded from '@mui/icons-material/PlayArrowRounded';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import LinearProgress from '@mui/material/LinearProgress';
import Typography from '@mui/material/Typography';
import React, { type FC, type MouseEvent, type ReactNode, useCallback } from 'react';

import { useToggleFavoriteMutation } from 'apps/modern/features/libraries/hooks/api/useToggleFavorite';
import { useTogglePlayedMutation } from 'apps/modern/features/libraries/hooks/api/useTogglePlayed';
import itemHelper from 'components/itemHelper';
import { playbackManager } from 'components/playback/playbackmanager';
import { useApi } from 'hooks/useApi';
import { useItem } from 'hooks/useItem';
import globalize from 'lib/globalize';

import { useToggleWatchlist } from '../hooks/useToggleWatchlist';
import { getMediaBadges } from '../utils/details';
import { getCardImage } from '../utils/itemImage';
import { getCardText, getMetaLine } from '../utils/itemText';
import { isResumable, playItem } from '../utils/playItem';
import { hasWideArtwork } from '../utils/preview';
import { guardSpoilers, isSpoiler, SPOILER_IMAGE_SX } from '../utils/spoilers';
import { canWatchlist, isOnWatchlist } from '../utils/watchlist';

/** Wide enough for the largest preview on a high-density screen. */
const IMAGE_WIDTH = 840;

interface ActionProps {
    label: string;
    /** The main action, filled in. */
    isPrimary?: boolean;
    /** On, such as a title that's already in My List. */
    isActive?: boolean;
    href?: string;
    onClick?: (event: MouseEvent<HTMLElement>) => void;
    children: ReactNode;
}

const Action: FC<ActionProps> = ({ label, isPrimary = false, isActive = false, href, onClick, children }) => (
    <IconButton
        aria-label={label}
        title={label}
        {...(href ? { href } : {})}
        onClick={onClick}
        sx={{
            width: 40,
            height: 40,
            border: '2px solid',
            borderColor: isPrimary || isActive ? 'transparent' : 'divider',
            color: 'text.primary',
            ...(isPrimary && {
                bgcolor: 'text.primary',
                color: 'background.paper',
                '&:hover': { bgcolor: 'text.primary', opacity: 0.85 }
            }),
            ...(isActive && {
                bgcolor: 'primary.main',
                color: 'primary.contrastText',
                '&:hover': { bgcolor: 'primary.main', opacity: 0.85 }
            })
        }}
    >
        {children}
    </IconButton>
);

interface ItemPreviewProps {
    item: BaseItemDto;
    /** The item's page. */
    href: string;
    progress?: number;
    progressLabel?: string;
    /** The user's data changed here (My List, played), for the card to show at once. */
    onUserDataChange: (userData: UserItemDataDto) => void;
    /** A change reached the server: refetch the list the card is in. */
    onChanged?: () => void;
    onMenuClick: (anchor: HTMLElement) => void;
    close: () => void;
}

/** What a card grows into on hover: wide artwork, quick actions, the facts line and a short synopsis. */
const ItemPreview: FC<ItemPreviewProps> = ({
    item, href, progress, progressLabel, onUserDataChange, onChanged, onMenuClick, close
}) => {
    const { api } = useApi();
    // The list the card came from has no synopsis or genres, and often no wide artwork
    const { data, isPending } = useItem(item.Id);
    const loaded = (data as BaseItemDto | undefined) ?? item;
    const isHidden = isSpoiler(item);
    const details = isHidden ? guardSpoilers(loaded) : loaded;
    const badges = getMediaBadges(loaded.MediaSources?.[0]);
    const { mutateAsync: toggleFavorite, isPending: isFavoritePending } = useToggleFavoriteMutation();
    const { mutateAsync: toggleWatchlist, isPending: isWatchlistPending } = useToggleWatchlist();
    const { mutateAsync: togglePlayed, isPending: isPlayedPending } = useTogglePlayedMutation();

    const isWide = hasWideArtwork(item);
    const artworkItem = isWide ? item : details;
    const image = isWide || !isPending ?
        getCardImage(api, artworkItem, 'landscape', IMAGE_WIDTH, { preferEpisodeImage: true }) :
        undefined;
    const { title, subtitle } = getCardText(guardSpoilers(item));
    const meta = getMetaLine(details);
    const isFavorite = Boolean(item.UserData?.IsFavorite);
    const isPlayed = Boolean(item.UserData?.Played);
    const showProgress = progress !== undefined && progress > 0 && progress < 100;

    const onPlay = useCallback(() => {
        close();
        playItem(item);
    }, [ close, item ]);

    /**
     * Shows a change at once and puts it back if the server refuses it. Uses the promise rather than the mutation's
     * own callbacks, which don't run once the preview has closed.
     */
    const change = useCallback((changes: Partial<UserItemDataDto>, save: () => Promise<unknown>) => {
        const before = item.UserData!;
        onUserDataChange({ ...before, ...changes });
        save()
            .then(() => onChanged?.())
            .catch((err: unknown) => {
                console.error('[ItemPreview] failed to update user data', err);
                onUserDataChange(before);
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
        // The server also forgets the position, either way
        change(
            { Played: !isPlayed, PlaybackPositionTicks: 0, PlayedPercentage: undefined },
            () => togglePlayed({ itemId: item.Id!, isPlayed })
        );
    }, [ change, isPlayed, isPlayedPending, item, togglePlayed ]);

    const onMenu = useCallback((event: MouseEvent<HTMLElement>) => {
        // The menu reads its position a moment later, when the button is gone with the preview: keep where it was
        const rect = event.currentTarget.getBoundingClientRect();
        onMenuClick({ getBoundingClientRect: () => rect } as HTMLElement);
        close();
    }, [ close, onMenuClick ]);

    return (
        <>
            <Box
                component='a'
                href={href}
                tabIndex={-1}
                aria-hidden
                sx={{ display: 'block', position: 'relative', overflow: 'hidden', paddingTop: '56.25%', bgcolor: 'action.hover' }}
            >
                {image && (
                    <Box
                        component='img'
                        src={image.url}
                        alt=''
                        sx={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', objectFit: 'cover', ...(isHidden && SPOILER_IMAGE_SX) }}
                    />
                )}
            </Box>
            {showProgress && (
                <LinearProgress
                    variant='determinate'
                    value={progress}
                    aria-label={progressLabel ?? globalize.translate('LanternPercentWatched', Math.round(progress))}
                />
            )}
            <Box sx={{ p: '16px' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', mb: '12px', '&& > * + *': { marginLeft: '8px' } }}>
                    {playbackManager.canPlay(item) && (
                        <Action label={globalize.translate(isResumable(item) ? 'ButtonResume' : 'Play')} isPrimary onClick={onPlay}>
                            <PlayArrowRounded />
                        </Action>
                    )}
                    {canList && (
                        <Action
                            label={globalize.translate(isListed ? 'LanternRemoveFromMyList' : 'LanternAddToMyList')}
                            isActive={isListed}
                            onClick={onToggleWatchlist}
                        >
                            {isListed ? <BookmarkRounded /> : <BookmarkBorderRounded />}
                        </Action>
                    )}
                    {!canList && itemHelper.canRate(item) && (
                        <Action
                            label={globalize.translate(isFavorite ? 'RemoveFromFavorites' : 'AddToFavorites')}
                            isActive={isFavorite}
                            onClick={onToggleFavorite}
                        >
                            {isFavorite ? <FavoriteRounded /> : <FavoriteBorderRounded />}
                        </Action>
                    )}
                    {item.UserData && itemHelper.canMarkPlayed(item) && (
                        <Action
                            label={globalize.translate(isPlayed ? 'MarkUnplayed' : 'MarkPlayed')}
                            isActive={isPlayed}
                            onClick={onTogglePlayed}
                        >
                            <CheckRounded />
                        </Action>
                    )}
                    <Box sx={{ flexGrow: 1 }} />
                    <Action label={globalize.translate('LanternMoreInfo')} href={href}>
                        <InfoOutlined />
                    </Action>
                    <Action label={globalize.translate('ButtonMore')} onClick={onMenu}>
                        <MoreVertRounded />
                    </Action>
                </Box>
                <Typography variant='body1' component='p' noWrap sx={{ fontWeight: 700 }}>{title}</Typography>
                {item.Type === 'Episode' && subtitle && (
                    <Typography variant='body2' component='p' noWrap>{subtitle}</Typography>
                )}
                {/* Fixed heights, so the preview doesn't grow or jump when the synopsis arrives */}
                <Typography variant='caption' component='p' noWrap sx={{ minHeight: '1.35em', color: 'text.secondary', mt: '2px' }}>
                    {[ meta, ...badges ].filter(Boolean).join('  ·  ')}
                </Typography>
                <Typography
                    variant='body2'
                    component='p'
                    sx={{
                        height: '4.35em',
                        mt: '8px',
                        display: '-webkit-box',
                        WebkitLineClamp: 3,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden'
                    }}
                >
                    {details.Overview}
                </Typography>
            </Box>
        </>
    );
};

export default ItemPreview;
