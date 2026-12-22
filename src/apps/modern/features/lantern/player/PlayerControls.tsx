import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import FavoriteBorderRounded from '@mui/icons-material/FavoriteBorderRounded';
import FavoriteRounded from '@mui/icons-material/FavoriteRounded';
import MoreHorizRounded from '@mui/icons-material/MoreHorizRounded';
import MovieRounded from '@mui/icons-material/MovieRounded';
import MusicNoteRounded from '@mui/icons-material/MusicNoteRounded';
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
import IconButton from '@mui/material/IconButton';
import Link from '@mui/material/Link';
import Slider from '@mui/material/Slider';
import Typography from '@mui/material/Typography';
import { useQueryClient } from '@tanstack/react-query';
import React, { type FC, type KeyboardEvent, type MouseEvent, type ReactNode, type Ref, useCallback, useState } from 'react';

import { useToggleFavoriteMutation } from 'apps/modern/features/libraries/hooks/api/useToggleFavorite';
import { appHost } from 'components/apphost';
import itemContextMenu from 'components/itemContextMenu';
import itemHelper from 'components/itemHelper';
import { appRouter } from 'components/router/appRouter';
import { AppFeature } from 'constants/appFeature';
import { useApi } from 'hooks/useApi';
import { getItemQuery, useItem } from 'hooks/useItem';
import globalize from 'lib/globalize';
import { getDisplayRunningTime } from 'scripts/datetime';
import { getKeyName } from 'scripts/keyboardNavigation';
import { FOCUS_RING_WIDTH, TV } from 'themes/lantern/tokens';

import { getCardImage } from '../utils/itemImage';
import type { TextLink } from './nowPlayingText';
import { type PlayerSnapshot, playerActions } from './playerStore';

const REPEAT_LABEL = {
    RepeatNone: 'Repeat',
    RepeatAll: 'RepeatAll',
    RepeatOne: 'RepeatOne'
} as const;

/** How far the TV seek bar moves for each press of Left or Right, in seconds. */
const TV_SEEK_STEP = 10;

interface PlayerButtonProps {
    label: string;
    onClick: (event: MouseEvent<HTMLElement>) => void;
    /** For toggles (repeat, shuffle, lyrics): shown in the accent colour while on. */
    isActive?: boolean;
    disabled?: boolean;
    size?: 'small' | 'medium' | 'large';
    children: ReactNode;
}

export const PlayerButton: FC<PlayerButtonProps> = ({ label, onClick, isActive, disabled, size, children }) => (
    <IconButton
        aria-label={label}
        aria-pressed={isActive}
        title={label}
        onClick={onClick}
        disabled={disabled}
        size={size}
        sx={{ color: isActive ? 'primary.main' : 'inherit' }}
    >
        {children}
    </IconButton>
);

interface PlayPauseButtonProps {
    isPaused: boolean;
    size: number;
    buttonRef?: Ref<HTMLButtonElement>;
}

/** Play or pause: a filled circle, the one control that stands out. */
export const PlayPauseButton: FC<PlayPauseButtonProps> = ({ isPaused, size, buttonRef }) => {
    const label = globalize.translate(isPaused ? 'Play' : 'ButtonPause');
    const iconSx = { fontSize: Math.round(size * 0.55) };
    return (
        <IconButton
            ref={buttonRef}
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
            {isPaused ? <PlayArrowRounded sx={iconSx} /> : <PauseRounded sx={iconSx} />}
        </IconButton>
    );
};

export const ShuffleButton: FC<{ state: PlayerSnapshot; size?: PlayerButtonProps['size'] }> = ({ state, size }) => (
    <PlayerButton label={globalize.translate('Shuffle')} isActive={state.isShuffled} onClick={playerActions.toggleShuffle} size={size}>
        <ShuffleRounded fontSize='inherit' />
    </PlayerButton>
);

export const PreviousButton: FC<{ size?: PlayerButtonProps['size'] }> = ({ size }) => (
    <PlayerButton label={globalize.translate('ButtonPreviousTrack')} onClick={playerActions.previous} size={size}>
        <SkipPreviousRounded fontSize='inherit' />
    </PlayerButton>
);

export const NextButton: FC<{ size?: PlayerButtonProps['size'] }> = ({ size }) => (
    <PlayerButton label={globalize.translate('ButtonNextTrack')} onClick={playerActions.next} size={size}>
        <SkipNextRounded fontSize='inherit' />
    </PlayerButton>
);

/** Repeat off → all → one; keeps its space when the player can't repeat, so the row stays centred. */
export const RepeatButton: FC<{ state: PlayerSnapshot; size?: PlayerButtonProps['size'] }> = ({ state, size }) => {
    if (!state.commands.includes('SetRepeatMode')) return <Box sx={{ width: size === 'large' ? 48 : 40 }} />;
    return (
        <PlayerButton
            label={globalize.translate(REPEAT_LABEL[state.repeatMode])}
            isActive={state.repeatMode !== 'RepeatNone'}
            onClick={playerActions.cycleRepeat}
            size={size}
        >
            {state.repeatMode === 'RepeatOne' ? <RepeatOneRounded fontSize='inherit' /> : <RepeatRounded fontSize='inherit' />}
        </PlayerButton>
    );
};

/** The item's square artwork, or a note (a film for videos) when there's none. */
export const Artwork: FC<{ item: BaseItemDto; size: number }> = ({ item, size }) => {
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

export const TextLinkOrSpan: FC<{ text: string; link?: TextLink; isLinked: boolean }> = ({ text, link, isLinked }) => (
    link && isLinked ? (
        <Link href={appRouter.getRouteUrl(link)} color='inherit' underline='hover'>{text}</Link>
    ) : <span>{text}</span>
);

const timeSx = { fontSize: '0.75rem', color: 'text.secondary', minWidth: 44, fontVariantNumeric: 'tabular-nums' };

const getPercent = ({ positionTicks, runtimeTicks }: PlayerSnapshot) => (
    runtimeTicks ? Math.min(100, (positionTicks / runtimeTicks) * 100) : 0
);

interface SeekBarProps {
    state: PlayerSnapshot;
    /** The times under the bar, at each end (Now playing), rather than beside it (the mini-player). */
    timesBelow?: boolean;
}

/** The position as a slider between the time played and the length; it seeks when let go. */
export const SeekBar: FC<SeekBarProps> = ({ state, timesBelow }) => {
    const [ dragValue, setDragValue ] = useState<number | null>(null);
    const { positionTicks, runtimeTicks } = state;
    const value = dragValue ?? getPercent(state);
    const toTime = (pct: number) => getDisplayRunningTime((pct / 100) * runtimeTicks);

    const onChange = useCallback((_event: Event, next: number | number[]) => setDragValue(next as number), []);
    const onChangeCommitted = useCallback((_event: unknown, next: number | number[]) => {
        playerActions.seekPercent(next as number);
        setDragValue(null);
    }, []);

    const played = runtimeTicks ? toTime(value) : getDisplayRunningTime(positionTicks);
    const length = runtimeTicks ? getDisplayRunningTime(runtimeTicks) : '';
    const slider = (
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
            // The time follows the thumb, so no bubble over the controls
            getAriaValueText={toTime}
            sx={{ py: '8px', color: 'text.primary', '& .MuiSlider-thumb': { width: 12, height: 12 } }}
        />
    );

    if (timesBelow) {
        return (
            <Box sx={{ width: '100%' }}>
                {slider}
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: '-4px' }}>
                    <Typography component='span' sx={timeSx}>{played}</Typography>
                    <Typography component='span' sx={{ ...timeSx, textAlign: 'right' }}>{length}</Typography>
                </Box>
            </Box>
        );
    }

    return (
        <Box sx={{ display: 'flex', alignItems: 'center', width: '100%' }}>
            <Typography component='span' sx={{ ...timeSx, textAlign: 'right', mr: 1.5 }}>{played}</Typography>
            {slider}
            <Typography component='span' sx={{ ...timeSx, ml: 1.5 }}>{length}</Typography>
        </Box>
    );
};

/**
 * The seek bar for remotes: one focusable bar (sliders' inputs can't take D-pad focus), Left and Right moving back
 * and forward ten seconds, Up and Down moving on as usual.
 */
export const TvSeekBar: FC<{ state: PlayerSnapshot }> = ({ state }) => {
    const { positionTicks, runtimeTicks } = state;
    const isEnabled = state.canSeek && runtimeTicks > 0;

    const onKeyDown = useCallback((event: KeyboardEvent<HTMLDivElement>) => {
        if (!isEnabled) return;
        const key = getKeyName(event.nativeEvent);
        if (key !== 'ArrowLeft' && key !== 'ArrowRight') return;
        // Handled here, so the remote's navigation doesn't move focus away
        event.preventDefault();
        playerActions.seekBy(key === 'ArrowLeft' ? -TV_SEEK_STEP : TV_SEEK_STEP);
    }, [ isEnabled ]);

    return (
        <Box sx={{ width: '100%' }}>
            <Box
                className='focusable'
                tabIndex={0}
                role='slider'
                aria-label={globalize.translate('LanternPosition')}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(getPercent(state))}
                aria-valuetext={getDisplayRunningTime(positionTicks)}
                aria-disabled={!isEnabled}
                onKeyDown={onKeyDown}
                sx={{
                    position: 'relative',
                    py: '14px',
                    borderRadius: '8px',
                    outline: 'none',
                    '&:focus': {
                        outline: `${TV.focusRingWidth}px solid`,
                        outlineColor: 'secondary.main',
                        outlineOffset: FOCUS_RING_WIDTH
                    },
                    '&:focus .lanternSeekThumb': { transform: 'translate(-50%, -50%) scale(1)' }
                }}
            >
                <Box sx={{ position: 'relative', height: 6, borderRadius: 3, bgcolor: 'rgba(255, 255, 255, 0.25)' }}>
                    <Box sx={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${getPercent(state)}%`, borderRadius: 3, bgcolor: 'text.primary' }} />
                    <Box
                        className='lanternSeekThumb'
                        sx={{
                            position: 'absolute',
                            top: '50%',
                            left: `${getPercent(state)}%`,
                            width: 20,
                            height: 20,
                            borderRadius: '50%',
                            bgcolor: 'text.primary',
                            transform: 'translate(-50%, -50%) scale(0)',
                            transition: 'transform 120ms'
                        }}
                    />
                </Box>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Typography component='span' sx={{ ...timeSx, fontSize: '1rem' }}>{getDisplayRunningTime(positionTicks)}</Typography>
                <Typography component='span' sx={{ ...timeSx, fontSize: '1rem', textAlign: 'right' }}>
                    {runtimeTicks ? getDisplayRunningTime(runtimeTicks) : ''}
                </Typography>
            </Box>
        </Box>
    );
};

interface VolumeControlProps {
    state: PlayerSnapshot;
    /** Show the slider on every width, not just wide windows. */
    isSliderAlwaysShown?: boolean;
}

/** Mute and a volume slider, where the player takes them and the device has no volume buttons of its own. */
export const VolumeControl: FC<VolumeControlProps> = ({ state, isSliderAlwaysShown }) => {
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
                    sx={{ width: 96, mx: 1, color: 'text.primary', display: isSliderAlwaysShown ? 'inline-flex' : { xs: 'none', lg: 'inline-flex' } }}
                />
            )}
        </>
    );
};

/** The favourites heart, for the full item (the player's copy has no user data). */
export const MyListButton: FC<{ item: BaseItemDto }> = ({ item }) => {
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
            console.error('[Lantern player] failed to update favourites', err);
            queryClient.setQueryData(queryKey, full);
        });
    }, [ api, full, isPending, item.Id, queryClient, toggleFavorite, user?.Id ]);

    if (!full?.UserData || !itemHelper.canRate(full)) return null;
    const isFavorite = Boolean(full.UserData.IsFavorite);
    return (
        <PlayerButton
            label={globalize.translate(isFavorite ? 'RemoveFromFavorites' : 'AddToFavorites')}
            isActive={isFavorite}
            onClick={onClick}
        >
            {isFavorite ? <FavoriteRounded /> : <FavoriteBorderRounded />}
        </PlayerButton>
    );
};

/** The item's menu, as on the existing player: no Play or Queue, but Stop and Clear queue. */
export const MoreButton: FC<{ item: BaseItemDto }> = ({ item }) => {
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
