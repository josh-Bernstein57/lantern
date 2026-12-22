import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';

import { PlayerEvent } from 'apps/legacy/features/playback/constants/playerEvent';
import focusManager from 'components/focusManager';
import { playbackManager } from 'components/playback/playbackmanager';
import { pluginManager } from 'components/pluginManager';
import SubtitleSync from 'components/subtitlesync/subtitlesync';
import { PluginType } from 'constants/pluginType';
import * as userSettings from 'scripts/settings/userSettings';
import Events from 'utils/events';

import { guardSpoilers } from '../../utils/spoilers';
import { getSyncPlayStatus, isUpNextDue, type SyncPlayStatus } from './videoOsd';

export type { SyncPlayStatus } from './videoOsd';

/* eslint-disable @typescript-eslint/no-explicit-any -- the existing player components are untyped JavaScript */

interface UpNextDialogLike {
    destroy: () => void;
}

/**
 * The existing Up next card, shown in `containerRef` near the end of an episode (or when the credits segment starts)
 * if the user has it on. Returns whether it's showing, so the controls can stay out of its way.
 */
export function useUpNext(
    containerRef: RefObject<HTMLDivElement>,
    player: any,
    item: BaseItemDto | undefined,
    positionTicks: number,
    runtimeTicks: number,
    isOsdVisible: boolean
) {
    const [ isShowing, setIsShowing ] = useState(false);
    const dialogRef = useRef<UpNextDialogLike>();
    const wasShownRef = useRef(false);

    const reset = useCallback(() => {
        dialogRef.current?.destroy();
        dialogRef.current = undefined;
        wasShownRef.current = false;
        setIsShowing(false);
    }, []);

    const onDialogHidden = useCallback(() => setIsShowing(false), []);

    const show = useCallback(() => {
        if (wasShownRef.current || !containerRef.current || !player) return;
        wasShownRef.current = true;
        import('components/upnextdialog/upnextdialog').then(({ default: UpNextDialog }) => {
            return playbackManager.nextItem(player).then((nextItem: BaseItemDto) => {
                if (!containerRef.current) return;
                const dialog = new UpNextDialog({ parent: containerRef.current, player, nextItem: guardSpoilers(nextItem) });
                dialogRef.current = dialog;
                setIsShowing(true);
                Events.on(dialog, 'hide', onDialogHidden);
            });
        }).catch((err: unknown) => {
            console.warn('[Lantern video] could not show Up next', err);
        });
    }, [ containerRef, onDialogHidden, player ]);

    // A new item starts afresh
    useEffect(() => reset, [ item?.Id, reset ]);

    useEffect(() => {
        if (
            item?.Type === 'Episode' && !isOsdVisible && userSettings.enableNextVideoInfoOverlay()
            && isUpNextDue(positionTicks, runtimeTicks)
        ) {
            show();
        }
    }, [ isOsdVisible, item?.Type, positionTicks, runtimeTicks, show ]);

    // The credits: as the existing player, when a skippable segment runs to the end and something follows
    useEffect(() => {
        if (!player) return;
        const onPromptSkip = (_e: unknown, segment?: { EndTicks?: number | null }) => {
            if (
                segment?.EndTicks != null && segment.EndTicks >= (playbackManager.duration(player) as number)
                && playbackManager.getNextItem() && userSettings.enableNextVideoInfoOverlay()
            ) {
                show();
            }
        };
        Events.on(player, PlayerEvent.PromptSkip, onPromptSkip);
        return () => Events.off(player, PlayerEvent.PromptSkip, onPromptSkip);
    }, [ player, show ]);

    return isShowing;
}

/**
 * TV: when the existing Skip button comes up (intro, recap…), hides the controls and puts focus on it. It only takes
 * focus itself when nothing else has it, and Play/Pause usually does.
 */
export function useSkipPrompt(isTv: boolean, player: any, hideControls: () => void) {
    useEffect(() => {
        if (!isTv || !player) return;
        let timeout: ReturnType<typeof setTimeout> | undefined;
        const onPromptSkip = () => {
            // After the button's own handler has shown it
            timeout = setTimeout(() => {
                const button = document.querySelector<HTMLElement>('.skip-button:not(.hide)');
                if (!button) return;
                hideControls();
                focusManager.focus(button);
            }, 0);
        };
        Events.on(player, PlayerEvent.PromptSkip, onPromptSkip);
        return () => {
            clearTimeout(timeout);
            Events.off(player, PlayerEvent.PromptSkip, onPromptSkip);
        };
    }, [ hideControls, isTv, player ]);
}

/**
 * The existing subtitle offset slider: there while subtitles are on and the offset was asked for (Settings → Subtitle
 * offset), shown with the controls.
 */
export function useSubtitleSync(player: any, subtitleIndex: number, hasSubtitles: boolean, isOsdVisible: boolean) {
    const syncRef = useRef<any>();

    useEffect(() => {
        if (!player) return;
        if (!hasSubtitles) {
            syncRef.current?.toggle('forceToHide');
        } else if (syncRef.current) {
            syncRef.current.toggle();
        } else {
            syncRef.current = new SubtitleSync(player);
        }
    }, [ player, subtitleIndex, hasSubtitles ]);

    useEffect(() => {
        syncRef.current?.toggle(isOsdVisible ? undefined : 'hide');
    }, [ isOsdVisible ]);

    useEffect(() => () => {
        syncRef.current?.destroy();
        syncRef.current = undefined;
    }, [ player ]);

    return useCallback(() => {
        if (!player) return;
        playbackManager.enableShowingSubtitleOffset(player);
        if (syncRef.current) syncRef.current.toggle();
        else syncRef.current = new SubtitleSync(player);
    }, [ player ]);
}

/** The existing playback stats overlay (Settings → Playback info, or the remote's info command). */
export function usePlayerStats(player: any) {
    const statsRef = useRef<any>();

    useEffect(() => () => {
        statsRef.current?.destroy();
        statsRef.current = undefined;
    }, [ player ]);

    return useCallback(() => {
        if (!player) return;
        import('components/playerstats/playerstats').then(({ default: PlayerStats }) => {
            if (statsRef.current) statsRef.current.toggle();
            else statsRef.current = new PlayerStats({ player });
        }).catch((err: unknown) => {
            console.warn('[Lantern video] could not show the stats', err);
        });
    }, [ player ]);
}

/** Statuses that pass on their own after a moment; the others last until the group moves on. */
const BRIEF_STATUSES: SyncPlayStatus[] = [ 'unpause', 'pause' ];

/** The SyncPlay group's state, while this device is in a group. */
export function useSyncPlayStatus() {
    const [ status, setStatus ] = useState<SyncPlayStatus>();

    useEffect(() => {
        const manager = pluginManager.firstOfType(PluginType.SyncPlay)?.instance?.Manager;
        if (!manager) return;
        let timeout: ReturnType<typeof setTimeout> | undefined;

        const apply = (next: string | undefined) => {
            clearTimeout(timeout);
            const known = next && next !== 'clear' ? next as SyncPlayStatus : undefined;
            setStatus(known);
            if (known && BRIEF_STATUSES.includes(known)) timeout = setTimeout(() => setStatus(undefined), 1500);
        };
        const onEnabled = (_e: unknown, isEnabled: boolean) => {
            if (!isEnabled) apply(undefined);
        };
        const onNotify = (_e: unknown, action: string) => apply(action);
        const onGroupState = (_e: unknown, state: string, reason: string) => {
            const next = getSyncPlayStatus(state, reason);
            if (next) apply(next);
        };

        Events.on(manager, 'enabled', onEnabled);
        Events.on(manager, 'notify-osd', onNotify);
        Events.on(manager, 'group-state-update', onGroupState);
        return () => {
            clearTimeout(timeout);
            Events.off(manager, 'enabled', onEnabled);
            Events.off(manager, 'notify-osd', onNotify);
            Events.off(manager, 'group-state-update', onGroupState);
        };
    }, []);

    return status;
}
/* eslint-enable @typescript-eslint/no-explicit-any */
