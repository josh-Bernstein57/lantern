import Box from '@mui/material/Box';
import React, {
    type FC, type KeyboardEvent, type MouseEvent, type MutableRefObject, type PointerEvent, type WheelEvent, useCallback, useEffect,
    useLayoutEffect, useMemo, useRef, useState
} from 'react';

import Page from 'components/Page';
import { setBackdropTransparency, TRANSPARENCY_LEVEL } from 'components/backdrop/backdrop';
import focusManager from 'components/focusManager';
import { playbackManager } from 'components/playback/playbackmanager';
import { appRouter } from 'components/router/appRouter';
import { useLayoutMode } from 'components/ui';
import inputManager from 'scripts/inputManager';
import { getKeyName } from 'scripts/keyboardNavigation';
import * as userSettings from 'scripts/settings/userSettings';
import shell from 'scripts/shell';
import Events from 'utils/events';

import { type PlayerSnapshot, playerActions, usePlayerState } from '../playerStore';
import { BottomBar, MobileTransport, SyncPlayIndicator, TopBar } from './OsdBars';
import { type FocusTarget, type OsdKeyContext, onOsdCommand, onOsdKey, type SheetKind } from './osdKeys';
import ChapterSheet from './ChapterSheet';
import QualitySheet from './QualitySheet';
import TrackSheet from './TrackSheet';
import { usePlayerStats, useSkipPrompt, useSubtitleSync, useSyncPlayStatus, useUpNext } from './useVideoExtras';
import { useVideoPlayer } from './useVideoPlayer';
import { OSD_HIDE_DELAY, SEEK_RUN_GAP, TICKS_PER_SECOND, clampTicks, getSeekStep, pickTrickplayInfo } from './videoOsd';

const isDialogOpen = () => Boolean(document.querySelector('.dialogContainer .dialog.opened'));

const skipSeconds = (direction: number) => (
    direction < 0 ? userSettings.skipBackLength(undefined) : userSettings.skipForwardLength(undefined)
) / 1000;

const isTenSeconds = (direction: number) => skipSeconds(direction) === 10;

const goBack = () => {
    void appRouter.back();
};

/** Whether something wants the controls to stay: a pause, the panel, a seek in progress. */
interface Busy {
    isPaused: boolean;
    isSheetOpen: boolean;
    isPreviewing: boolean;
}

const isBusy = (busy: Busy) => busy.isPaused || busy.isSheetOpen || busy.isPreviewing;

/**
 * Shown and hidden controls: they hide 3 s after the last movement or key unless busy (or a dialog is open); while
 * shown on TV, focus is on Play/Pause unless a key asked for the bar.
 */
function useOsdVisibility(isTv: boolean, busyRef: MutableRefObject<Busy>, osdRef: MutableRefObject<HTMLDivElement | null>) {
    const [ isVisible, setIsVisible ] = useState(true);
    const [ focusRequest, setFocusRequest ] = useState<FocusTarget>();
    const hideTimer = useRef<ReturnType<typeof setTimeout>>();

    const scheduleHide = useCallback(() => {
        clearTimeout(hideTimer.current);
        hideTimer.current = setTimeout(function hideUnlessBusy() {
            if (isBusy(busyRef.current)) return;
            if (isDialogOpen()) {
                hideTimer.current = setTimeout(hideUnlessBusy, OSD_HIDE_DELAY);
                return;
            }
            setIsVisible(false);
        }, OSD_HIDE_DELAY);
    }, [ busyRef ]);

    const show = useCallback((target?: FocusTarget) => {
        setIsVisible(true);
        if (target) setFocusRequest(target);
        scheduleHide();
    }, [ scheduleHide ]);

    const hide = useCallback(() => {
        clearTimeout(hideTimer.current);
        setIsVisible(false);
    }, []);

    useEffect(() => {
        if (!isVisible) {
            // Nothing hidden keeps focus (Firefox doesn't drop it by itself)
            if (osdRef.current?.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
        } else if (isTv && !osdRef.current?.contains(document.activeElement)) {
            setFocusRequest(request => request ?? 'play');
        }
    }, [ isTv, isVisible, osdRef ]);

    useEffect(() => () => clearTimeout(hideTimer.current), []);

    return { isVisible, show, hide, scheduleHide, focusRequest, clearFocusRequest: () => setFocusRequest(undefined) };
}

/** Moves subtitles at the bottom up while the controls are there (htmlVideoPlayer/style.scss does the moving). */
function useSubtitleLift(osdRef: MutableRefObject<HTMLDivElement | null>, isVisible: boolean) {
    useLayoutEffect(() => {
        const bar = osdRef.current?.lastElementChild as HTMLElement | null | undefined;
        const { verticalPosition } = userSettings.getSubtitleAppearanceSettings(undefined) as { verticalPosition: number | string };
        if (!isVisible || !bar || Number(verticalPosition) >= 0) return;
        const root = document.documentElement;
        // Without the bar's fade at the top
        root.style.setProperty('--subtitleLift', `${-(bar.offsetHeight - parseFloat(getComputedStyle(bar).paddingTop))}px`);
        root.classList.add('hasLiftedSubtitles');
        return () => root.classList.remove('hasLiftedSubtitles');
    }, [ isVisible, osdRef ]);
}

/**
 * Left and Right. On TV presses gather into a run that speeds up and shows where it will land (with its trickplay
 * frame), seeking once the presses stop; elsewhere each press seeks straight away.
 */
function useSeekRun(isTv: boolean, stateRef: MutableRefObject<PlayerSnapshot>) {
    const [ previewTicks, setPreviewTicks ] = useState<number | null>(null);
    const run = useRef({ presses: 0, last: 0, direction: 0, target: 0, timer: undefined as ReturnType<typeof setTimeout> | undefined });

    const commit = useCallback(() => {
        const current = run.current;
        clearTimeout(current.timer);
        if (current.presses) playerActions.seek(current.target);
        current.presses = 0;
        setPreviewTicks(null);
    }, []);

    const cancel = useCallback(() => {
        clearTimeout(run.current.timer);
        run.current.presses = 0;
        setPreviewTicks(null);
    }, []);

    const step = useCallback((direction: number) => {
        const { positionTicks, runtimeTicks, canSeek } = stateRef.current;
        if (!canSeek || !runtimeTicks) return;
        const limit = Math.max(runtimeTicks - TICKS_PER_SECOND, 0);

        if (!isTv) {
            playerActions.seek(clampTicks(positionTicks + direction * skipSeconds(direction) * TICKS_PER_SECOND, limit));
            return;
        }

        const current = run.current;
        const now = Date.now();
        if (!current.presses || now - current.last > SEEK_RUN_GAP) {
            current.presses = 0;
            current.target = positionTicks;
        } else if (direction !== current.direction) {
            current.presses = 0;
        }
        current.presses++;
        current.last = now;
        current.direction = direction;
        current.target = clampTicks(current.target + direction * getSeekStep(skipSeconds(direction), current.presses) * TICKS_PER_SECOND, limit);
        setPreviewTicks(current.target);
        clearTimeout(current.timer);
        current.timer = setTimeout(commit, SEEK_RUN_GAP);
    }, [ commit, isTv, stateRef ]);

    useEffect(() => () => clearTimeout(run.current.timer), []);

    return { previewTicks, setPreviewTicks, step, commit, cancel, isRunning: () => run.current.presses > 0 };
}

/** The existing settings menu: quality, speed, aspect ratio, repeat, playback info and subtitle offset. */
function showSettingsMenu(
    /* eslint-disable-next-line @typescript-eslint/no-explicit-any -- players are untyped JavaScript */
    player: any,
    button: HTMLElement,
    onOption: (option: string) => void,
    onDone: () => void
) {
    import('components/playback/playersettingsmenu').then(({ show: showMenu }) => {
        const playerState = playbackManager.getPlayerState(player) as { MediaSource?: { SupportsTranscoding?: boolean } };
        return showMenu({
            mediaType: 'Video',
            player,
            positionTo: button,
            quality: playerState.MediaSource?.SupportsTranscoding,
            stats: true,
            suboffset: playbackManager.supportSubtitleOffset(player) && playbackManager.canHandleOffsetOnCurrentSubtitle(player),
            onOption
        });
    }).then(onDone, () => {
        // Closing the menu without a choice rejects
        onDone();
    });
}

/** Lantern's video controls, over the picture the existing video player draws. */
const VideoOsd: FC = () => {
    const layout = useLayoutMode();
    const isTv = layout === 'tv';
    const isMobile = layout === 'mobile';
    const state = usePlayerState();
    const info = useVideoPlayer();
    const { item } = state;

    const [ sheet, setSheet ] = useState<SheetKind>();
    const isSheetOpen = sheet != null;
    const [ isRemainingShown, setIsRemainingShown ] = useState(() => userSettings.enableVideoRemainingTime(undefined));
    const playRef = useRef<HTMLButtonElement>(null);
    const scrubberRef = useRef<HTMLDivElement>(null);
    const osdRef = useRef<HTMLDivElement>(null);
    const upNextRef = useRef<HTMLDivElement>(null);
    const clickTimer = useRef<ReturnType<typeof setTimeout>>();
    const lastPointer = useRef<{ x: number; y: number }>();

    const stateRef = useRef(state);
    stateRef.current = state;
    const busyRef = useRef<Busy>({ isPaused: state.isPaused, isSheetOpen, isPreviewing: false });

    const osd = useOsdVisibility(isTv, busyRef, osdRef);
    const seek = useSeekRun(isTv, stateRef);
    const { isVisible, show, hide, scheduleHide } = osd;
    useSubtitleLift(osdRef, isVisible);
    busyRef.current = { isPaused: state.isPaused, isSheetOpen, isPreviewing: seek.previewTicks != null };
    const isPinned = isBusy(busyRef.current);

    const isUpNextShowing = useUpNext(upNextRef, info.player, item, state.positionTicks, state.runtimeTicks, isVisible);
    const showSubtitleOffset = useSubtitleSync(info.player, info.subtitleIndex, info.subtitleTracks.length > 0, isVisible);
    const toggleStats = usePlayerStats(info.player);
    const syncPlayStatus = useSyncPlayStatus();

    const trickplay = useMemo(
        () => pickTrickplayInfo(item?.Trickplay, info.mediaSourceId, window.screen.width * window.devicePixelRatio * 0.2),
        [ item?.Trickplay, info.mediaSourceId ]
    );

    // Staying while busy, hiding again after
    useEffect(() => {
        if (!isPinned && isVisible) scheduleHide();
    }, [ isPinned, isVisible, scheduleHide ]);

    // TV: Skip intro takes the screen too, so that OK skips instead of pausing
    useSkipPrompt(isTv, info.player, hide);

    const { focusRequest, clearFocusRequest } = osd;
    useEffect(() => {
        if (!focusRequest || !isVisible || isSheetOpen) return;
        const element = focusRequest === 'scrubber' ? scrubberRef.current : playRef.current;
        if (element) focusManager.focus(element);
        clearFocusRequest();
    }, [ clearFocusRequest, focusRequest, isSheetOpen, isVisible ]);

    // The Up next card and SyncPlay's waits take the screen; a SyncPlay pause brings the controls back
    useEffect(() => {
        if (isUpNextShowing) hide();
    }, [ hide, isUpNextShowing ]);
    useEffect(() => {
        if (syncPlayStatus === 'schedule-play') hide();
        else if (syncPlayStatus === 'pause') show();
    }, [ hide, show, syncPlayStatus ]);

    useEffect(() => () => clearTimeout(clickTimer.current), []);

    const closeSheet = useCallback(() => {
        setSheet(undefined);
        show(isTv ? 'play' : undefined);
    }, [ isTv, show ]);
    const openSheet = useCallback((kind: SheetKind) => {
        setSheet(kind);
        show();
    }, [ show ]);
    const hasChapters = (item?.Chapters?.length ?? 0) > 1;

    // Keys and remote commands
    const keyContext = useRef<OsdKeyContext & { toggleStats: () => void }>();
    keyContext.current = {
        isTv,
        isVisible,
        isSheetOpen,
        isPreviewing: seek.previewTicks != null,
        hasChapters,
        player: info.player,
        show,
        hide,
        closeSheet,
        openSheet,
        cancelSeek: seek.cancel,
        stepSeek: seek.step,
        toggleStats
    };

    useEffect(() => {
        const onKeyDown = (event: globalThis.KeyboardEvent) => {
            if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey || isDialogOpen() || !keyContext.current) return;
            const handled = onOsdKey({
                key: getKeyName(event),
                isSpace: event.key === ' ' || event.code === 'Space',
                isShift: event.shiftKey,
                targetTag: (event.target as HTMLElement | null)?.tagName,
                isOnPrompt: Boolean((event.target as HTMLElement | null)?.closest?.('.skip-button-container, .upNextContainer'))
            }, keyContext.current);
            if (handled) event.preventDefault();
        };
        const onCommand = (event: CustomEvent<{ command: string }>) => {
            if (keyContext.current && onOsdCommand(event.detail.command, keyContext.current, isDialogOpen())) event.preventDefault();
        };

        document.addEventListener('keydown', onKeyDown);
        inputManager.on(window, onCommand);
        return () => {
            document.removeEventListener('keydown', onKeyDown);
            inputManager.off(window, onCommand);
        };
    }, []);

    // The bar

    const onScrubberKeyDown = useCallback((event: KeyboardEvent<HTMLDivElement>) => {
        const key = getKeyName(event.nativeEvent);
        if (key === 'ArrowLeft' || key === 'ArrowRight') {
            event.preventDefault();
            seek.step(key === 'ArrowLeft' ? -1 : 1);
            show();
        } else if (key === 'Enter') {
            event.preventDefault();
            if (seek.isRunning()) seek.commit();
            else playerActions.playPause();
            show();
        }
    }, [ seek, show ]);

    const onScrubberSeek = useCallback((ticks: number) => {
        playerActions.seek(ticks);
        show();
    }, [ show ]);

    const { isRunning, setPreviewTicks } = seek;
    const onScrubberPreview = useCallback((ticks: number | null) => {
        if (!isRunning()) setPreviewTicks(ticks);
    }, [ isRunning, setPreviewTicks ]);

    const onPlayPause = useCallback(() => {
        playerActions.playPause();
        show();
    }, [ show ]);

    const onToggleRemaining = useCallback(() => {
        userSettings.enableVideoRemainingTime(!isRemainingShown);
        setIsRemainingShown(!isRemainingShown);
    }, [ isRemainingShown ]);

    const onOpenSettings = useCallback((event: MouseEvent<HTMLElement>) => {
        if (!info.player) return;
        setSheet(undefined);
        showSettingsMenu(info.player, event.currentTarget, option => {
            if (option === 'stats') toggleStats();
            else if (option === 'suboffset') showSubtitleOffset();
        }, () => {
            // Back where the menu was opened from; on TV, Play/Pause when that was the audio and subtitles panel (gone now)
            setTimeout(() => show(isTv && !osdRef.current?.contains(document.activeElement) ? 'play' : undefined), 0);
        });
    }, [ info.player, isTv, show, showSubtitleOffset, toggleStats ]);

    // Pointer

    const onPointerMove = useCallback((event: PointerEvent) => {
        if (event.pointerType !== 'mouse') return;
        const last = lastPointer.current;
        lastPointer.current = { x: event.clientX, y: event.clientY };
        if (last && Math.abs(event.clientX - last.x) < 10 && Math.abs(event.clientY - last.y) < 10) return;
        show();
    }, [ show ]);

    /** On the picture: a click pauses or plays (a double click goes full screen instead); a tap shows or hides the controls. */
    const onSurfaceClick = useCallback(() => {
        if (isMobile) {
            if (isVisible) hide();
            else show();
            return;
        }
        if (clickTimer.current) {
            clearTimeout(clickTimer.current);
            clickTimer.current = undefined;
            playbackManager.toggleFullscreen(info.player);
            return;
        }
        clickTimer.current = setTimeout(() => {
            clickTimer.current = undefined;
            playerActions.playPause();
            show();
        }, 300);
    }, [ hide, info.player, isMobile, isVisible, show ]);

    const onWheel = useCallback((event: WheelEvent) => {
        if (isDialogOpen() || isSheetOpen) return;
        if (event.deltaY < 0) playbackManager.volumeUp(info.player);
        else if (event.deltaY > 0) playbackManager.volumeDown(info.player);
    }, [ info.player, isSheetOpen ]);

    if (!item) return null;

    const isLocal = Boolean((info.player as { isLocalPlayer?: boolean } | undefined)?.isLocalPlayer);
    const transport = { state, isTv, playRef, onPlayPause, onSeekStep: seek.step, isTenSeconds };

    return (
        <Box
            data-theme='dark'
            onPointerMove={onPointerMove}
            onWheel={onWheel}
            sx={{ position: 'fixed', inset: 0, zIndex: 1001, color: '#fff', cursor: isVisible ? 'default' : 'none' }}
        >
            {/* The picture: clicks and taps on it */}
            <Box onClick={onSurfaceClick} sx={{ position: 'absolute', inset: 0 }} />

            {syncPlayStatus && <SyncPlayIndicator status={syncPlayStatus} isTv={isTv} />}

            <div ref={upNextRef} className='upNextContainer hide' />

            <Box
                ref={osdRef}
                sx={{
                    position: 'absolute',
                    inset: 0,
                    pointerEvents: 'none',
                    opacity: isVisible ? 1 : 0,
                    visibility: isVisible ? 'visible' : 'hidden',
                    transition: isVisible ? 'opacity 200ms ease-out' : 'opacity 300ms ease-out, visibility 0s 300ms'
                }}
            >
                <TopBar item={item} isTv={isTv} isFetching={info.isFetching} onBack={goBack} />
                {isMobile && <MobileTransport {...transport} />}
                <BottomBar
                    {...transport}
                    item={item}
                    info={info}
                    isMobile={isMobile}
                    trickplay={trickplay}
                    previewTicks={seek.previewTicks}
                    scrubberRef={scrubberRef}
                    onScrubberPreview={onScrubberPreview}
                    onScrubberSeek={onScrubberSeek}
                    onScrubberKeyDown={onScrubberKeyDown}
                    isRemainingShown={isRemainingShown}
                    onToggleRemaining={onToggleRemaining}
                    onOpenTracks={() => openSheet('tracks')}
                    onOpenChapters={hasChapters ? () => openSheet('chapters') : undefined}
                    onOpenSettings={onOpenSettings}
                />
            </Box>

            {isSheetOpen && (
                <>
                    <Box onClick={closeSheet} sx={{ position: 'absolute', inset: 0, bgcolor: 'rgba(0, 0, 0, 0.3)' }} />
                    {sheet === 'tracks' && (
                        <TrackSheet
                            info={info}
                            onClose={closeSheet}
                            onOpenSettings={onOpenSettings}
                            onOpenQuality={isLocal ? () => openSheet('quality') : undefined}
                            isTv={isTv}
                        />
                    )}
                    {sheet === 'quality' && <QualitySheet info={info} onClose={closeSheet} isTv={isTv} />}
                    {sheet === 'chapters' && (
                        <ChapterSheet
                            item={item}
                            mediaSourceId={info.mediaSourceId}
                            positionTicks={state.positionTicks}
                            onSelect={ticks => {
                                playerActions.seek(ticks);
                                closeSheet();
                            }}
                            onClose={closeSheet}
                            isTv={isTv}
                        />
                    )}
                </>
            )}
        </Box>
    );
};

const isOnVideoPage = () => window.location.hash.startsWith('#/video');

/**
 * What the existing player page does besides its controls: the picture shows through, playback stops when the page is
 * left (Back) and the page is left when playback stops (unless another video follows), and the speed picked earlier
 * in the session carries on.
 */
function useVideoPageLifecycle() {
    useEffect(() => {
        shell.enableFullscreen();
        setBackdropTransparency(TRANSPARENCY_LEVEL.Full);

        const restoreSpeed = () => {
            const speed = sessionStorage.getItem('playbackRateSpeed');
            const player = playbackManager.getCurrentPlayer();
            if (speed !== null && player?.setPlaybackRate) player.setPlaybackRate(speed);
        };
        const onPlaybackStop = (_e: unknown, stopInfo?: { nextMediaType?: string | null }) => {
            if (stopInfo?.nextMediaType !== 'Video' && isOnVideoPage()) void appRouter.back();
        };

        restoreSpeed();
        Events.on(playbackManager, 'playbackstart', restoreSpeed);
        Events.on(playbackManager, 'playbackstop', onPlaybackStop);
        return () => {
            Events.off(playbackManager, 'playbackstart', restoreSpeed);
            Events.off(playbackManager, 'playbackstop', onPlaybackStop);
            // Checked once the route has changed: switching to the existing controls (live TV) stays on the page
            setTimeout(() => {
                if (!isOnVideoPage() && playbackManager.isPlayingVideo()) {
                    shell.disableFullscreen();
                    playbackManager.stop();
                }
            }, 0);
        };
    }, []);
}

/** The page around the controls. */
export const LanternVideoPage: FC = () => {
    useVideoPageLifecycle();
    return (
        <Page id='lanternVideoOsdPage' isNowPlayingBarEnabled={false} isThemeMediaSupported>
            <VideoOsd />
        </Page>
    );
};

export default LanternVideoPage;
