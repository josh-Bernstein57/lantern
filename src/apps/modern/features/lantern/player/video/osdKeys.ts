import { playbackManager } from 'components/playback/playbackmanager';

import { playerActions } from '../playerStore';

/** What a key asks to have focus when it brings the controls back. */
export type FocusTarget = 'play' | 'scrubber';

/** The panels at the side of the picture. */
export type SheetKind = 'tracks' | 'chapters' | 'quality';

/** The controls' state and actions, as the keys need them. */
export interface OsdKeyContext {
    isTv: boolean;
    isVisible: boolean;
    isSheetOpen: boolean;
    isPreviewing: boolean;
    hasChapters: boolean;
    /* eslint-disable-next-line @typescript-eslint/no-explicit-any -- players are untyped JavaScript */
    player: any;
    show: (target?: FocusTarget) => void;
    hide: () => void;
    closeSheet: () => void;
    openSheet: (kind: SheetKind) => void;
    cancelSeek: () => void;
    stepSeek: (direction: number) => void;
}

/** A key press, reduced to what the controls look at. */
export interface OsdKey {
    key: string;
    isSpace: boolean;
    isShift: boolean;
    /** The focused element's tag, e.g. BUTTON or INPUT. */
    targetTag?: string;
    /** Focus is on a button over the picture that isn't part of the controls: Skip intro, or the Up next card. */
    isOnPrompt?: boolean;
}

/** handled: the key is used up (its default is prevented); ignored: left alone; undefined: not decided yet. */
type Outcome = 'handled' | 'ignored' | undefined;

const ARROWS = [ 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown' ];

function onSheetKey({ key }: OsdKey, ctx: OsdKeyContext): Outcome {
    if (!ctx.isSheetOpen) return undefined;
    // The panel's own buttons take the rest; on TV Escape is Back, which closes it with the remote's
    if (key === 'Escape' && !ctx.isTv) {
        ctx.closeSheet();
        return 'handled';
    }
    return 'ignored';
}

function onSpace({ isSpace, targetTag }: OsdKey, ctx: OsdKeyContext): Outcome {
    if (!isSpace) return undefined;
    if (ctx.isTv && targetTag === 'BUTTON') {
        ctx.show();
        return 'ignored';
    }
    playerActions.playPause();
    ctx.show('play');
    return 'handled';
}

/**
 * TV: with the controls hidden, Left/Right seek, OK pauses, Up opens audio and subtitles and Down the chapters (or
 * brings the controls back when there are none); shown, the D-pad moves.
 */
function onTvKey({ key, isOnPrompt }: OsdKey, ctx: OsdKeyContext): Outcome {
    if (!ctx.isTv) return undefined;
    if (ctx.isVisible) {
        if (ARROWS.includes(key) || key === 'Enter') {
            ctx.show();
            return 'ignored';
        }
        return undefined;
    }
    // OK presses Skip intro or the Up next card's button rather than pausing
    if (isOnPrompt && key === 'Enter') return 'ignored';
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
        ctx.show('scrubber');
        ctx.stepSeek(key === 'ArrowLeft' ? -1 : 1);
        return 'handled';
    }
    if (key === 'Enter') {
        playerActions.playPause();
        ctx.show('play');
        return 'handled';
    }
    if (key === 'ArrowUp') {
        ctx.openSheet('tracks');
        return 'handled';
    }
    if (key === 'ArrowDown') {
        if (ctx.hasChapters) ctx.openSheet('chapters');
        else ctx.show('play');
        return 'handled';
    }
    return 'ignored';
}

function onDigit({ key }: OsdKey, ctx: OsdKeyContext): Outcome {
    if (!/^(Digit|Numpad)\d$/.test(key)) return undefined;
    playbackManager.seekPercent(Number(key.slice(-1)) * 10, ctx.player);
    ctx.show();
    return 'handled';
}

function onEscape({ key }: OsdKey, ctx: OsdKeyContext): Outcome {
    // On TV Escape is Back, which onOsdCommand handles
    if (key !== 'Escape' || ctx.isTv) return key === 'Escape' ? 'ignored' : undefined;
    if (ctx.isPreviewing) {
        ctx.cancelSeek();
        return 'handled';
    }
    if (ctx.isVisible) {
        ctx.hide();
        return 'handled';
    }
    return 'ignored';
}

function getShortcut({ key, isShift }: OsdKey, ctx: OsdKeyContext): (() => void) | undefined {
    const { player } = ctx;
    const seek = (direction: number) => () => {
        ctx.stepSeek(direction);
        ctx.show();
    };
    if (isShift) {
        return ({
            KeyP: () => playbackManager.previousTrack(player),
            KeyN: () => playbackManager.nextTrack(player),
            Comma: () => playbackManager.decreasePlaybackRate(player),
            Period: () => playbackManager.increasePlaybackRate(player)
        } as Record<string, () => void>)[key];
    }
    return ({
        Enter: () => ctx.show(),
        KeyK: () => {
            playerActions.playPause();
            ctx.show('play');
        },
        KeyJ: seek(-1),
        KeyL: seek(1),
        ArrowLeft: seek(-1),
        ArrowRight: seek(1),
        ArrowUp: () => playbackManager.volumeUp(player),
        ArrowDown: () => playbackManager.volumeDown(player),
        KeyF: () => playbackManager.toggleFullscreen(player),
        KeyM: () => playbackManager.toggleMute(player),
        Home: () => playbackManager.seekPercent(0, player),
        End: () => playbackManager.seekPercent(100, player),
        PageUp: () => playbackManager.nextChapter(player),
        PageDown: () => playbackManager.previousChapter(player),
        Comma: () => playbackManager.seekFrames(-1, player),
        Period: () => playbackManager.seekFrames(1, player)
    } as Record<string, () => void>)[key];
}

function onShortcut(osdKey: OsdKey, ctx: OsdKeyContext): Outcome {
    // Enter on a button presses it; the volume slider has its own arrows
    if (osdKey.key === 'Enter' && osdKey.targetTag === 'BUTTON') return 'ignored';
    if (osdKey.targetTag === 'INPUT') return 'ignored';
    const shortcut = getShortcut(osdKey, ctx);
    if (!shortcut) return 'ignored';
    shortcut();
    return 'handled';
}

/**
 * The video player's keys, as the existing player has them: Space/K play-pause, Left/Right/J/L seek, Up/Down volume,
 * F full screen, M mute, Home/End, PageUp/PageDown chapters, digits jump to a tenth, comma/period step a frame (with
 * Shift, the speed), Shift+N/P next/previous. Returns whether the key was used (so its default is prevented).
 */
export function onOsdKey(osdKey: OsdKey, ctx: OsdKeyContext) {
    for (const step of [ onSheetKey, onSpace, onTvKey, onDigit, onEscape, onShortcut ]) {
        const outcome = step(osdKey, ctx);
        if (outcome) return outcome === 'handled';
    }
    return false;
}

const SHOWING_COMMANDS = [
    'play', 'pause', 'playpause', 'fastforward', 'rewind', 'next', 'previous', 'nexttrack', 'previoustrack', 'info', 'menu', 'select'
];

/**
 * inputManager's commands: Back closes the panel, drops a seek in progress or hides the controls before it leaves the
 * page; media keys (which inputManager carries out itself) bring the controls up. Returns whether Back was used.
 */
export function onOsdCommand(command: string, ctx: OsdKeyContext & { toggleStats: () => void }, isDialogOpen: boolean) {
    if (command === 'back') {
        if (isDialogOpen) return false;
        if (ctx.isSheetOpen) ctx.closeSheet();
        else if (ctx.isPreviewing) ctx.cancelSeek();
        else if (ctx.isVisible) ctx.hide();
        else return false;
        return true;
    }
    if (command === 'togglestats') ctx.toggleStats();
    else if (SHOWING_COMMANDS.includes(command)) ctx.show();
    return false;
}
