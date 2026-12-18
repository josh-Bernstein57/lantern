import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import BookmarkBorderRounded from '@mui/icons-material/BookmarkBorderRounded';
import BookmarkRounded from '@mui/icons-material/BookmarkRounded';
import LyricsRounded from '@mui/icons-material/LyricsRounded';
import MoreHorizRounded from '@mui/icons-material/MoreHorizRounded';
import MovieRounded from '@mui/icons-material/MovieRounded';
import MusicNoteRounded from '@mui/icons-material/MusicNoteRounded';
import OpenInFullRounded from '@mui/icons-material/OpenInFullRounded';
import PauseRounded from '@mui/icons-material/PauseRounded';
import PlayArrowRounded from '@mui/icons-material/PlayArrowRounded';
import RepeatOneRounded from '@mui/icons-material/RepeatOneRounded';
import RepeatRounded from '@mui/icons-material/RepeatRounded';
import ShuffleRounded from '@mui/icons-material/ShuffleRounded';
import SkipNextRounded from '@mui/icons-material/SkipNextRounded';
import SkipPreviousRounded from '@mui/icons-material/SkipPreviousRounded';
import VolumeOffRounded from '@mui/icons-material/VolumeOffRounded';
import VolumeUpRounded from '@mui/icons-material/VolumeUpRounded';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import IconButton from '@mui/material/IconButton';
import LinearProgress from '@mui/material/LinearProgress';
import Link from '@mui/material/Link';
import Slide from '@mui/material/Slide';
import Slider from '@mui/material/Slider';
import Typography from '@mui/material/Typography';
import { useQueryClient } from '@tanstack/react-query';
import React, { type FC, Fragment, type MouseEvent, type ReactNode, useCallback, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';

import { useToggleFavoriteMutation } from 'apps/modern/features/libraries/hooks/api/useToggleFavorite';
import { appHost } from 'components/apphost';
import itemContextMenu from 'components/itemContextMenu';
import itemHelper from 'components/itemHelper';
import { appRouter } from 'components/router/appRouter';
import { BOTTOM_NAV_HEIGHT, useLayoutMode } from 'components/ui';
import { AppFeature } from 'constants/appFeature';
import { useApi } from 'hooks/useApi';
import { getItemQuery, useItem } from 'hooks/useItem';
import globalize from 'lib/globalize';
import { getDisplayRunningTime } from 'scripts/datetime';

import { getCardImage } from '../utils/itemImage';
import { getNowPlayingText, type TextLink } from './nowPlayingText';
import { type PlayerSnapshot, playerActions, shouldShowMiniPlayer, usePlayerState } from './playerStore';

/** Height of the bar on desktop, in px. */
export const MINI_PLAYER_HEIGHT = 80;
/** Height of the bar on phones, where it floats above the tabs, in px. */
export const MOBILE_MINI_PLAYER_HEIGHT = 56;

const REPEAT_LABEL = {
    RepeatNone: 'Repeat',
    RepeatAll: 'RepeatAll',
    RepeatOne: 'RepeatOne'
} as const;

interface PlayerButtonProps {
    label: string;
    onClick: (event: MouseEvent<HTMLElement>) => void;
    /** For toggles (repeat, shuffle, lyrics): shown in the accent colour while on. */
    isActive?: boolean;
    disabled?: boolean;
    children: ReactNode;
}

const PlayerButton: FC<PlayerButtonProps> = ({ label, onClick, isActive, disabled, children }) => (
    <IconButton
        aria-label={label}
        aria-pressed={isActive}
        title={label}
        onClick={onClick}
        disabled={disabled}
        sx={{ color: isActive ? 'primary.main' : 'text.primary' }}
    >
        {children}
    </IconButton>
);

/** Play or pause: a filled circle, the one control that stands out. */
const PlayPauseButton: FC<{ isPaused: boolean; size: number }> = ({ isPaused, size }) => {
    const label = globalize.translate(isPaused ? 'Play' : 'ButtonPause');
    return (
        <IconButton
            aria-label={label}
            title={label}
            onClick={playerActions.playPause}
            sx={{
                width: size,
                height: size,
                bgcolor: 'text.primary',
                color: 'background.default',
                '&:hover': { bgcolor: 'text.primary', opacity: 0.85 }
            }}
        >
            {isPaused ? <PlayArrowRounded /> : <PauseRounded />}
        </IconButton>
    );
};

const Artwork: FC<{ item: BaseItemDto; size: number }> = ({ item, size }) => {
    const { api } = useApi();
    const image = getCardImage(api, item, 'square', size * 2);
    const Fallback = item.MediaType === 'Video' ? MovieRounded : MusicNoteRounded;

    return (
        <Box
            sx={{
                width: size,
                height: size,
                flexShrink: 0,
                borderRadius: '4px',
                overflow: 'hidden',
                bgcolor: 'action.hover',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'text.secondary'
            }}
        >
            {image ?
                <Box component='img' src={image.url} alt='' sx={{ width: '100%', height: '100%', objectFit: 'cover' }} /> :
                <Fallback sx={{ fontSize: size * 0.5 }} />}
        </Box>
    );
};

const TextLinkOrSpan: FC<{ text: string; link?: TextLink; isLinked: boolean }> = ({ text, link, isLinked }) => (
    link && isLinked ? (
        <Link href={appRouter.getRouteUrl(link)} color='inherit' underline='hover'>{text}</Link>
    ) : <span>{text}</span>
);

/** The name and, under it, the artists or show; links on desktop, plain text where the whole bar is a button. */
const NowPlayingLines: FC<{ item: BaseItemDto; isLinked: boolean }> = ({ item, isLinked }) => {
    const { title, subtitle } = getNowPlayingText(item);
    return (
        <Box sx={{ minWidth: 0, ml: 1.5, textAlign: 'left' }}>
            <Typography noWrap sx={{ fontWeight: 700, fontSize: '0.95rem' }}>
                <TextLinkOrSpan {...title} isLinked={isLinked} />
            </Typography>
            {subtitle.length > 0 && (
                <Typography noWrap sx={{ color: 'text.secondary', fontSize: '0.8rem' }}>
                    {subtitle.map((part, index) => (
                        <Fragment key={`${part.text}-${part.link?.Id ?? ''}`}>
                            {index > 0 && ', '}
                            <TextLinkOrSpan {...part} isLinked={isLinked} />
                        </Fragment>
                    ))}
                </Typography>
            )}
        </Box>
    );
};

const timeSx = { fontSize: '0.75rem', color: 'text.secondary', minWidth: 44, fontVariantNumeric: 'tabular-nums' };

/** The position as a slider between the time played and the length; it seeks when let go. */
const SeekBar: FC<{ state: PlayerSnapshot }> = ({ state }) => {
    const [ dragValue, setDragValue ] = useState<number | null>(null);
    const { positionTicks, runtimeTicks } = state;
    const percent = runtimeTicks ? Math.min(100, (positionTicks / runtimeTicks) * 100) : 0;
    const value = dragValue ?? percent;
    const toTime = (pct: number) => getDisplayRunningTime((pct / 100) * runtimeTicks);

    const onChange = useCallback((_event: Event, next: number | number[]) => setDragValue(next as number), []);
    const onChangeCommitted = useCallback((_event: unknown, next: number | number[]) => {
        playerActions.seekPercent(next as number);
        setDragValue(null);
    }, []);

    return (
        <Box sx={{ display: 'flex', alignItems: 'center', width: '100%' }}>
            <Typography component='span' sx={{ ...timeSx, textAlign: 'right', mr: 1.5 }}>
                {runtimeTicks ? toTime(value) : getDisplayRunningTime(positionTicks)}
            </Typography>
            <Slider
                size='small'
                min={0}
                max={100}
                step={0.1}
                value={value}
                disabled={!state.canSeek || !runtimeTicks}
                onChange={onChange}
                onChangeCommitted={onChangeCommitted}
                aria-label={globalize.translate('LanternPosition')}
                // The time on the left follows the thumb, so no bubble over the controls
                getAriaValueText={toTime}
                sx={{ py: '8px', '& .MuiSlider-thumb': { width: 12, height: 12 } }}
            />
            <Typography component='span' sx={{ ...timeSx, ml: 1.5 }}>
                {runtimeTicks ? getDisplayRunningTime(runtimeTicks) : ''}
            </Typography>
        </Box>
    );
};

/** Mute and a volume slider, where the player takes them and the device has no volume buttons of its own. */
const VolumeControl: FC<{ state: PlayerSnapshot }> = ({ state }) => {
    const hasHardwareVolume = state.isLocalPlayer && appHost.supports(AppFeature.PhysicalVolumeControl);
    const canMute = !hasHardwareVolume && state.commands.includes('ToggleMute');
    const canSetVolume = !hasHardwareVolume && state.commands.includes('SetVolume');
    const onVolume = useCallback((_event: Event, next: number | number[]) => playerActions.setVolume(next as number), []);

    return (
        <>
            {canMute && (
                <PlayerButton label={globalize.translate(state.isMuted ? 'Unmute' : 'Mute')} onClick={playerActions.toggleMute}>
                    {state.isMuted ? <VolumeOffRounded /> : <VolumeUpRounded />}
                </PlayerButton>
            )}
            {canSetVolume && (
                <Slider
                    size='small'
                    min={0}
                    max={100}
                    value={state.isMuted ? 0 : state.volume}
                    onChange={onVolume}
                    aria-label={globalize.translate('LanternVolume')}
                    sx={{ width: 96, mx: 1, display: { xs: 'none', lg: 'inline-flex' } }}
                />
            )}
        </>
    );
};

/** My List, for the full item (the player's copy has no user data). */
const MyListButton: FC<{ item: BaseItemDto }> = ({ item }) => {
    const { api, user } = useApi();
    const queryClient = useQueryClient();
    const { data } = useItem(item.Id);
    const { mutateAsync: toggleFavorite, isPending } = useToggleFavoriteMutation();
    const full = data as BaseItemDto | undefined;

    const onClick = useCallback(() => {
        if (!full?.UserData || isPending) return;
        const { queryKey } = getItemQuery(api, item.Id, user?.Id);
        const isFavorite = Boolean(full.UserData.IsFavorite);
        queryClient.setQueryData(queryKey, { ...full, UserData: { ...full.UserData, IsFavorite: !isFavorite } });
        toggleFavorite({ itemId: item.Id!, isFavorite }).catch((err: unknown) => {
            console.error('[NowPlayingBar] failed to update My List', err);
            queryClient.setQueryData(queryKey, full);
        });
    }, [ api, full, isPending, item.Id, queryClient, toggleFavorite, user?.Id ]);

    if (!full?.UserData || !itemHelper.canRate(full)) return null;
    const isFavorite = Boolean(full.UserData.IsFavorite);
    return (
        <PlayerButton
            label={globalize.translate(isFavorite ? 'LanternRemoveFromMyList' : 'LanternAddToMyList')}
            isActive={isFavorite}
            onClick={onClick}
        >
            {isFavorite ? <BookmarkRounded /> : <BookmarkBorderRounded />}
        </PlayerButton>
    );
};

const MoreButton: FC<{ item: BaseItemDto }> = ({ item }) => {
    const { user } = useApi();
    const { data } = useItem(item.Id);
    const onClick = useCallback((event: MouseEvent<HTMLElement>) => {
        if (!user) return;
        itemContextMenu.show({
            item: (data as BaseItemDto | undefined) ?? item,
            user,
            positionTo: event.currentTarget,
            play: false,
            queue: false,
            stopPlayback: true,
            clearQueue: true
        })
            // Rejects when dismissed
            .catch(() => { /* no-op */ });
    }, [ data, item, user ]);

    return (
        <PlayerButton label={globalize.translate('ButtonMore')} onClick={onClick}>
            <MoreHorizRounded />
        </PlayerButton>
    );
};

const openNowPlaying = () => {
    void appRouter.showNowPlaying();
};

const DesktopBar: FC<{ state: PlayerSnapshot; item: BaseItemDto }> = ({ state, item }) => {
    const location = useLocation();
    const isLyricsPage = location.pathname.toLowerCase() === '/lyrics';
    const hasLyrics = item.Type === 'Audio' && Boolean(item.HasLyrics);
    const onLyrics = useCallback(() => {
        if (isLyricsPage) void appRouter.back();
        else void appRouter.show('lyrics');
    }, [ isLyricsPage ]);

    return (
        <>
            <Box sx={{ display: 'flex', alignItems: 'center', minWidth: 0, pr: 2 }}>
                <Artwork item={item} size={56} />
                <NowPlayingLines item={item} isLinked />
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: 0 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', '& > * + *': { marginLeft: '8px' } }}>
                    <PlayerButton label={globalize.translate('Shuffle')} isActive={state.isShuffled} onClick={playerActions.toggleShuffle}>
                        <ShuffleRounded />
                    </PlayerButton>
                    <PlayerButton label={globalize.translate('ButtonPreviousTrack')} onClick={playerActions.previous}>
                        <SkipPreviousRounded />
                    </PlayerButton>
                    <PlayPauseButton isPaused={state.isPaused} size={40} />
                    <PlayerButton label={globalize.translate('ButtonNextTrack')} onClick={playerActions.next}>
                        <SkipNextRounded />
                    </PlayerButton>
                    {state.commands.includes('SetRepeatMode') ? (
                        <PlayerButton
                            label={globalize.translate(REPEAT_LABEL[state.repeatMode])}
                            isActive={state.repeatMode !== 'RepeatNone'}
                            onClick={playerActions.cycleRepeat}
                        >
                            {state.repeatMode === 'RepeatOne' ? <RepeatOneRounded /> : <RepeatRounded />}
                        </PlayerButton>
                    ) : <Box sx={{ width: 40 }} />}
                </Box>
                <Box sx={{ width: '100%', maxWidth: 600 }}>
                    <SeekBar state={state} />
                </Box>
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', minWidth: 0, pl: 2 }}>
                {hasLyrics && (
                    <PlayerButton label={globalize.translate('Lyrics')} isActive={isLyricsPage} onClick={onLyrics}>
                        <LyricsRounded />
                    </PlayerButton>
                )}
                <VolumeControl state={state} />
                <MyListButton item={item} />
                <MoreButton item={item} />
                <PlayerButton label={globalize.translate('LanternNowPlaying')} onClick={openNowPlaying}>
                    <OpenInFullRounded />
                </PlayerButton>
            </Box>
        </>
    );
};

const MobileBar: FC<{ state: PlayerSnapshot; item: BaseItemDto }> = ({ state, item }) => {
    const { title } = getNowPlayingText(item);
    const progress = state.runtimeTicks ? Math.min(100, (state.positionTicks / state.runtimeTicks) * 100) : 0;

    return (
        <>
            <ButtonBase
                onClick={openNowPlaying}
                aria-label={`${globalize.translate('LanternNowPlaying')}: ${title.text}`}
                sx={{ flexGrow: 1, minWidth: 0, height: '100%', justifyContent: 'flex-start', pl: 1, borderRadius: '8px' }}
            >
                <Artwork item={item} size={40} />
                <NowPlayingLines item={item} isLinked={false} />
            </ButtonBase>
            <Box sx={{ display: 'flex', alignItems: 'center', flexShrink: 0, pr: 0.5 }}>
                <PlayerButton label={globalize.translate(state.isPaused ? 'Play' : 'ButtonPause')} onClick={playerActions.playPause}>
                    {state.isPaused ? <PlayArrowRounded /> : <PauseRounded />}
                </PlayerButton>
                <PlayerButton label={globalize.translate('ButtonNextTrack')} onClick={playerActions.next}>
                    <SkipNextRounded />
                </PlayerButton>
            </Box>
            <LinearProgress
                variant='determinate'
                value={progress}
                aria-hidden
                sx={{ position: 'absolute', left: 8, right: 8, bottom: 0, height: 2, bgcolor: 'action.hover' }}
            />
        </>
    );
};

/**
 * The mini-player: what's playing and its controls, along the bottom of every page that allows it. A full-width bar
 * on desktop; on phones a card floating above the tabs, opening Now playing when tapped. Not shown on TV.
 */
const NowPlayingBar: FC = () => {
    const layout = useLayoutMode();
    const state = usePlayerState();
    const isShown = shouldShowMiniPlayer(state, layout);
    // Keep the last item on screen while the bar slides away
    const lastShown = useRef<{ state: PlayerSnapshot; item: BaseItemDto }>();
    if (isShown && state.item) lastShown.current = { state, item: state.item };
    const shown = lastShown.current;
    const isMobile = layout === 'mobile';

    return (
        <Slide direction='up' in={isShown && Boolean(shown)} mountOnEnter unmountOnExit appear={false}>
            <Box
                component='section'
                aria-label={globalize.translate('LanternNowPlaying')}
                className='lanternMiniPlayer'
                sx={isMobile ? {
                    position: 'fixed',
                    left: 8,
                    right: 8,
                    bottom: `calc(${BOTTOM_NAV_HEIGHT + 8}px + env(safe-area-inset-bottom))`,
                    zIndex: 'appBar',
                    height: MOBILE_MINI_PLAYER_HEIGHT,
                    display: 'flex',
                    alignItems: 'center',
                    borderRadius: '8px',
                    bgcolor: 'background.paper',
                    backgroundImage: 'linear-gradient(rgba(255, 255, 255, 0.08), rgba(255, 255, 255, 0.08))',
                    boxShadow: 6
                } : {
                    position: 'fixed',
                    left: 0,
                    right: 0,
                    bottom: 0,
                    zIndex: 'appBar',
                    height: MINI_PLAYER_HEIGHT,
                    px: 2,
                    display: 'grid',
                    gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.6fr) minmax(0, 1fr)',
                    alignItems: 'center',
                    bgcolor: 'background.paper',
                    borderTop: '1px solid',
                    borderColor: 'divider',
                    paddingBottom: 'env(safe-area-inset-bottom)'
                }}
            >
                {shown && (isMobile ?
                    <MobileBar state={shown.state} item={shown.item} /> :
                    <DesktopBar state={shown.state} item={shown.item} />)}
            </Box>
        </Slide>
    );
};

export default NowPlayingBar;
