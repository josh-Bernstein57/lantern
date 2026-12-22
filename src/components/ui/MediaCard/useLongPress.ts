import { type KeyboardEvent, useCallback, useEffect, useRef } from 'react';

/** How long OK is held for the menu: Android TV's own long press. */
export const LONG_PRESS_MS = 500;

/** Longer than the gap between a held key's repeats. */
const REPEAT_GAP_MS = 300;

/**
 * Drops the presses a held Enter keeps sending, until it comes up: the menu has focus by then, and they would pick its
 * first entry. Some remotes don't say a press is a repeat, or that the key came up, so a pause counts as up.
 */
function ignoreHeldEnter() {
    let timer: ReturnType<typeof setTimeout>;
    const stop = () => {
        clearTimeout(timer);
        window.removeEventListener('keydown', onKeyDown, true);
        window.removeEventListener('keyup', onKeyUp, true);
    };
    const wait = () => {
        clearTimeout(timer);
        timer = setTimeout(stop, REPEAT_GAP_MS);
    };
    function onKeyDown(event: globalThis.KeyboardEvent) {
        if (event.key !== 'Enter') return;
        event.preventDefault();
        event.stopImmediatePropagation();
        wait();
    }
    function onKeyUp(event: globalThis.KeyboardEvent) {
        if (event.key === 'Enter') stop();
    }
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    wait();
}

/**
 * Tells holding Enter (a remote's OK) from pressing it: held calls `onLongPress`, a press clicks the element when the
 * key comes up. Remotes have no menu key, so this is how the remote opens a title's menu.
 */
export function useLongPress(onLongPress: ((element: HTMLElement) => void) | undefined) {
    const timer = useRef<ReturnType<typeof setTimeout>>();
    const isDown = useRef(false);

    useEffect(() => () => clearTimeout(timer.current), []);

    const onKeyDown = useCallback((event: KeyboardEvent<HTMLElement>) => {
        if (!onLongPress || event.key !== 'Enter') return;
        // Otherwise the browser clicks as soon as the key goes down
        event.preventDefault();
        if (event.repeat || isDown.current) return;
        isDown.current = true;
        const element = event.currentTarget;
        timer.current = setTimeout(() => {
            timer.current = undefined;
            ignoreHeldEnter();
            onLongPress(element);
        }, LONG_PRESS_MS);
    }, [ onLongPress ]);

    const onKeyUp = useCallback((event: KeyboardEvent<HTMLElement>) => {
        if (event.key !== 'Enter' || !isDown.current) return;
        isDown.current = false;
        if (timer.current === undefined) return;
        clearTimeout(timer.current);
        timer.current = undefined;
        event.currentTarget.click();
    }, []);

    /** Moved away with the key still down */
    const onBlur = useCallback(() => {
        clearTimeout(timer.current);
        timer.current = undefined;
        isDown.current = false;
    }, []);

    return { onKeyDown, onKeyUp, onBlur };
}
