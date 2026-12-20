import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import type { TrickplayInfoDto } from '@jellyfin/sdk/lib/generated-client/models/trickplay-info-dto';
import AirplayRounded from '@mui/icons-material/AirplayRounded';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import FastForwardRounded from '@mui/icons-material/FastForwardRounded';
import FastRewindRounded from '@mui/icons-material/FastRewindRounded';
import Forward10Rounded from '@mui/icons-material/Forward10Rounded';
import FullscreenExitRounded from '@mui/icons-material/FullscreenExitRounded';
import FullscreenRounded from '@mui/icons-material/FullscreenRounded';
import PauseCircleOutlineRounded from '@mui/icons-material/PauseCircleOutlineRounded';
import PauseRounded from '@mui/icons-material/PauseRounded';
import PictureInPictureAltRounded from '@mui/icons-material/PictureInPictureAltRounded';
import PlayArrowRounded from '@mui/icons-material/PlayArrowRounded';
import PlayCircleOutlineRounded from '@mui/icons-material/PlayCircleOutlineRounded';
import Replay10Rounded from '@mui/icons-material/Replay10Rounded';
import ScheduleRounded from '@mui/icons-material/ScheduleRounded';
import SettingsRounded from '@mui/icons-material/SettingsRounded';
import SkipNextRounded from '@mui/icons-material/SkipNextRounded';
import SkipPreviousRounded from '@mui/icons-material/SkipPreviousRounded';
import SubtitlesRounded from '@mui/icons-material/SubtitlesRounded';
import SyncRounded from '@mui/icons-material/SyncRounded';
import UpdateRounded from '@mui/icons-material/UpdateRounded';
import ViewListRounded from '@mui/icons-material/ViewListRounded';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import React, { type FC, type KeyboardEvent, type MouseEvent, type ReactNode, type Ref } from 'react';

import RemotePlayButton from 'apps/modern/components/AppToolbar/RemotePlayButton';
import SyncPlayButton from 'apps/modern/components/AppToolbar/SyncPlayButton';
import { playbackManager } from 'components/playback/playbackmanager';
import globalize from 'lib/globalize';
import { getDisplayRunningTime, getDisplayTime } from 'scripts/datetime';
import { FOCUS_RING_WIDTH, TV } from 'themes/lantern/tokens';

import { MyListButton, VolumeControl } from '../PlayerControls';
import { type PlayerSnapshot, playerActions } from '../playerStore';
import type { SyncPlayStatus } from './useVideoExtras';
import type { VideoPlayerInfo } from './useVideoPlayer';
import VideoScrubber from './VideoScrubber';
import { getEndsAt, getVideoTitle } from './videoOsd';

interface OsdButtonProps {
    label: string;
    onClick: (event: MouseEvent<HTMLElement>) => void;
    isTv: boolean;
    buttonRef?: Ref<HTMLButtonElement>;
    disabled?: boolean;
    children: ReactNode;
}

export const OsdButton: FC<OsdButtonProps> = ({ label, onClick, isTv, buttonRef, disabled, children }) => (
    <IconButton
        ref={buttonRef}
        aria-label={label}
        title={isTv ? undefined : label}
        onClick={onClick}
        disabled={disabled}
        color='inherit'
        sx={{
            fontSize: isTv ? 40 : 32,
            p: isTv ? 1.25 : 1,
            '&.Mui-focusVisible': {
                bgcolor: 'rgba(255, 255, 255, 0.16)',
                outline: `${isTv ? TV.focusRingWidth : FOCUS_RING_WIDTH}px solid`,
                outlineColor: 'secondary.main'
            }
        }}
    >
        {children}
    </IconButton>
);

const SYNC_PLAY_ICONS: Record<SyncPlayStatus, ReactNode> = {
    'schedule-play': <SyncRounded fontSize='inherit' sx={{ animation: 'lanternSpin 1.2s linear infinite' }} />,
    unpause: <PlayCircleOutlineRounded fontSize='inherit' />,
    pause: <PauseCircleOutlineRounded fontSize='inherit' />,
    seek: <UpdateRounded fontSize='inherit' />,
    buffering: <ScheduleRounded fontSize='inherit' />,
    'wait-pause': <ScheduleRounded fontSize='inherit' />,
    'wait-unpause': <ScheduleRounded fontSize='inherit' />
};

/** SyncPlay's state, large in the middle of the picture. */
export const SyncPlayIndicator: FC<{ status: SyncPlayStatus; isTv: boolean }> = ({ status, isTv }) => (
    <Box
        role='status'
        sx={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            fontSize: isTv ? 120 : 96,
            p: 2,
            borderRadius: '50%',
            bgcolor: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            pointerEvents: 'none',
            '@keyframes lanternSpin': { to: { transform: 'rotate(360deg)' } }
        }}
    >
        {SYNC_PLAY_ICONS[status]}
    </Box>
);

const barPadding = (isTv: boolean) => (isTv ? `${TV.safeAreaY} ${TV.safeAreaX}` : { xs: 2, sm: 4 });

/** Back, what's playing, SyncPlay and cast. TV has no Back button: the remote has one. */
export const TopBar: FC<{ item: BaseItemDto; isTv: boolean; isFetching: boolean; onBack: () => void }> = ({ item, isTv, isFetching, onBack }) => {
    const { title, subtitle } = getVideoTitle(item);
    return (
        <Box
            className='focuscontainer-x'
            sx={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                p: barPadding(isTv),
                pb: isTv ? 8 : 6,
                display: 'flex',
                alignItems: 'flex-start',
                gap: 1,
                background: 'linear-gradient(180deg, rgba(0, 0, 0, 0.75) 0%, rgba(0, 0, 0, 0) 100%)',
                pointerEvents: 'auto'
            }}
        >
            {!isTv && (
                <OsdButton label={globalize.translate('ButtonBack')} onClick={onBack} isTv={isTv}>
                    <ArrowBackRounded fontSize='inherit' />
                </OsdButton>
            )}
            <Box sx={{ flexGrow: 1, minWidth: 0, pt: isTv ? 0 : 0.75 }}>
                <Typography component='h1' noWrap sx={{ fontSize: isTv ? '2rem' : { xs: '1.1rem', sm: '1.5rem' }, fontWeight: 700 }}>
                    {title}
                </Typography>
                {subtitle && (
                    <Typography noWrap sx={{ fontSize: isTv ? '1.25rem' : { xs: '0.9rem', sm: '1rem' }, opacity: 0.8 }}>{subtitle}</Typography>
                )}
                {isFetching && (
                    <Typography sx={{ fontSize: '0.85rem', opacity: 0.7, mt: 0.5 }}>{globalize.translate('FetchingData')}</Typography>
                )}
            </Box>
            <SyncPlayButton />
            <RemotePlayButton />
        </Box>
    );
};

/** The buttons both bars use. */
export interface TransportProps {
    state: PlayerSnapshot;
    isTv: boolean;
    playRef: Ref<HTMLButtonElement>;
    onPlayPause: () => void;
    onSeekStep: (direction: number) => void;
    /** Whether the user's skip lengths are 10 s, for the "10" icons. */
    isTenSeconds: (direction: number) => boolean;
}

/** Back a step, play/pause, forward a step. */
export const Transport: FC<TransportProps> = ({ state, isTv, playRef, onPlayPause, onSeekStep, isTenSeconds }) => (
    <>
        <OsdButton label={globalize.translate(state.isPaused ? 'Play' : 'ButtonPause')} onClick={onPlayPause} isTv={isTv} buttonRef={playRef}>
            {state.isPaused ? <PlayArrowRounded fontSize='inherit' /> : <PauseRounded fontSize='inherit' />}
        </OsdButton>
        <OsdButton label={globalize.translate('Rewind')} onClick={() => onSeekStep(-1)} isTv={isTv} disabled={!state.canSeek}>
            {isTenSeconds(-1) ? <Replay10Rounded fontSize='inherit' /> : <FastRewindRounded fontSize='inherit' />}
        </OsdButton>
        <OsdButton label={globalize.translate('FastForward')} onClick={() => onSeekStep(1)} isTv={isTv} disabled={!state.canSeek}>
            {isTenSeconds(1) ? <Forward10Rounded fontSize='inherit' /> : <FastForwardRounded fontSize='inherit' />}
        </OsdButton>
    </>
);

/** Phones: the main buttons in the middle, within reach of a thumb, play/pause larger between the steps. */
export const MobileTransport: FC<TransportProps> = props => (
    <Box
        sx={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            pointerEvents: 'auto',
            '& > .MuiIconButton-root': { fontSize: 44 },
            // Transport's order is play, back, forward: shown back, play, forward
            '& > .MuiIconButton-root:nth-of-type(1)': { order: 1, fontSize: 64, bgcolor: 'rgba(0, 0, 0, 0.35)' },
            '& > .MuiIconButton-root:nth-of-type(3)': { order: 2 }
        }}
    >
        <Transport {...props} />
    </Box>
);

/** Previous and next item, when the queue has more than one. */
const QueueButtons: FC<{ isTv: boolean }> = ({ isTv }) => (
    <>
        <OsdButton label={globalize.translate('ButtonPreviousTrack')} onClick={playerActions.previous} isTv={isTv}>
            <SkipPreviousRounded fontSize='inherit' />
        </OsdButton>
        <OsdButton label={globalize.translate('ButtonNextTrack')} onClick={playerActions.next} isTv={isTv}>
            <SkipNextRounded fontSize='inherit' />
        </OsdButton>
    </>
);

const ChapterButtons: FC<{ info: VideoPlayerInfo; isTv: boolean; onOpenChapters?: () => void }> = ({ info, isTv, onOpenChapters }) => (
    <>
        {onOpenChapters && (
            <OsdButton label={globalize.translate('HeaderScenes')} onClick={onOpenChapters} isTv={isTv}>
                <ViewListRounded fontSize='inherit' />
            </OsdButton>
        )}
        <OsdButton label={globalize.translate('PreviousChapter')} onClick={() => playbackManager.previousChapter(info.player)} isTv={isTv}>
            <FastRewindRounded fontSize='inherit' />
        </OsdButton>
        <OsdButton label={globalize.translate('NextChapter')} onClick={() => playbackManager.nextChapter(info.player)} isTv={isTv}>
            <FastForwardRounded fontSize='inherit' />
        </OsdButton>
    </>
);

/** Picture in picture, AirPlay and full screen, where the player has them. */
const WindowButtons: FC<{ state: PlayerSnapshot; info: VideoPlayerInfo; isTv: boolean }> = ({ state, info, isTv }) => {
    const canFullscreen = state.commands.includes('ToggleFullscreen') && !(state.isLocalPlayer && isTv && info.isFullscreen);
    return (
        <>
            {state.commands.includes('AirPlay') && (
                <OsdButton label={globalize.translate('AirPlay')} onClick={() => playbackManager.toggleAirPlay(info.player)} isTv={isTv}>
                    <AirplayRounded fontSize='inherit' />
                </OsdButton>
            )}
            {state.commands.includes('PictureInPicture') && !isTv && (
                <OsdButton label={globalize.translate('PictureInPicture')} onClick={() => playbackManager.togglePictureInPicture(info.player)} isTv={isTv}>
                    <PictureInPictureAltRounded fontSize='inherit' />
                </OsdButton>
            )}
            {canFullscreen && (
                <OsdButton
                    label={globalize.translate(info.isFullscreen ? 'ExitFullscreen' : 'Fullscreen')}
                    onClick={() => playbackManager.toggleFullscreen(info.player)}
                    isTv={isTv}
                >
                    {info.isFullscreen ? <FullscreenExitRounded fontSize='inherit' /> : <FullscreenRounded fontSize='inherit' />}
                </OsdButton>
            )}
        </>
    );
};

const timeSx = (isTv: boolean) => ({ fontSize: isTv ? '1.15rem' : '0.95rem', fontVariantNumeric: 'tabular-nums', minWidth: '4.5em' });

export interface BottomBarProps extends TransportProps {
    item: BaseItemDto;
    info: VideoPlayerInfo;
    isMobile: boolean;
    trickplay?: TrickplayInfoDto;
    previewTicks: number | null;
    scrubberRef: Ref<HTMLDivElement>;
    onScrubberPreview: (ticks: number | null) => void;
    onScrubberSeek: (ticks: number) => void;
    onScrubberKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
    isRemainingShown: boolean;
    onToggleRemaining: () => void;
    onOpenTracks: () => void;
    onOpenChapters?: () => void;
    onOpenSettings: (event: MouseEvent<HTMLElement>) => void;
}

/** The bar with its times, then the buttons: playback on the left, tracks, settings, My List and the window on the right. */
export const BottomBar: FC<BottomBarProps> = props => {
    const { item, info, state, isTv, isMobile, isRemainingShown } = props;
    const hasChapters = (item.Chapters?.length ?? 0) > 1 && !isMobile;
    const hasTracks = info.subtitleTracks.length > 0 || info.audioTracks.length > 1;
    const playbackRate = info.player ? playbackManager.getPlaybackRate(info.player) as number : 1;
    const endsAt = isMobile ? undefined : getEndsAt(state.positionTicks, state.runtimeTicks, playbackRate, Date.now());
    const durationText = isRemainingShown ?
        `-${getDisplayRunningTime(state.runtimeTicks - state.positionTicks)}` :
        getDisplayRunningTime(state.runtimeTicks);

    return (
        <Box
            className='focuscontainer-y'
            sx={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 0,
                p: barPadding(isTv),
                pt: isTv ? 14 : 10,
                pb: isTv ? TV.safeAreaY : { xs: 'calc(env(safe-area-inset-bottom) + 12px)', sm: 2 },
                background: 'linear-gradient(0deg, rgba(0, 0, 0, 0.8) 0%, rgba(0, 0, 0, 0) 100%)',
                pointerEvents: 'auto'
            }}
        >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Typography component='span' sx={timeSx(isTv)}>{getDisplayRunningTime(state.positionTicks)}</Typography>
                <VideoScrubber
                    item={item}
                    mediaSourceId={info.mediaSourceId}
                    trickplay={props.trickplay}
                    positionTicks={state.positionTicks}
                    runtimeTicks={state.runtimeTicks}
                    canSeek={state.canSeek}
                    previewTicks={props.previewTicks}
                    onPreview={props.onScrubberPreview}
                    onSeek={props.onScrubberSeek}
                    onKeyDown={props.onScrubberKeyDown}
                    isTv={isTv}
                    scrubberRef={props.scrubberRef}
                />
                <ButtonBase
                    aria-label={globalize.translate('LanternToggleRemaining')}
                    onClick={props.onToggleRemaining}
                    tabIndex={isTv ? -1 : 0}
                    sx={{ ...timeSx(isTv), justifyContent: 'flex-end' }}
                >
                    {state.runtimeTicks ? durationText : ''}
                </ButtonBase>
            </Box>

            <Box className='focuscontainer-x' sx={{ display: 'flex', alignItems: 'center', gap: isTv ? 1.5 : 0.5, mt: isTv ? 1.5 : 0.5 }}>
                {!isMobile && <Transport {...props} />}
                {info.hasPlaylist && <QueueButtons isTv={isTv} />}
                {!isTv && !isMobile && <VolumeControl state={state} />}
                {endsAt && (
                    <Typography component='span' sx={{ ml: 1, fontSize: isTv ? '1.1rem' : '0.9rem', opacity: 0.75, whiteSpace: 'nowrap' }}>
                        {globalize.translate('EndsAtValue', getDisplayTime(endsAt))}
                    </Typography>
                )}

                <Box sx={{ flexGrow: 1 }} />

                {hasChapters && <ChapterButtons info={info} isTv={isTv} onOpenChapters={props.onOpenChapters} />}
                {hasTracks && (
                    <OsdButton label={globalize.translate('LanternAudioAndSubtitles')} onClick={props.onOpenTracks} isTv={isTv}>
                        <SubtitlesRounded fontSize='inherit' />
                    </OsdButton>
                )}
                <OsdButton label={globalize.translate('Settings')} onClick={props.onOpenSettings} isTv={isTv}>
                    <SettingsRounded fontSize='inherit' />
                </OsdButton>
                {!isMobile && <MyListButton item={item} />}
                <WindowButtons state={state} info={info} isTv={isTv} />
            </Box>
        </Box>
    );
};
