/** webOS and Tizen remotes send these key codes for Back. */
const BACK_KEY_CODES = [ 461, 10009 ];

/**
 * True for a remote's Back button. Escape is left out on purpose: MUI dialogs and drawers already close on it.
 * Mirrors the Back handling in scripts/keyboardNavigation.js without importing it (it pulls in app globals).
 */
export function isBackKey(event: Pick<KeyboardEvent, 'key' | 'keyCode'>): boolean {
    // keyCode is deprecated but it's the only way older TV browsers report the Back button
    // eslint-disable-next-line @typescript-eslint/no-deprecated
    return event.key === 'GoBack' || event.key === 'BrowserBack' || BACK_KEY_CODES.includes(event.keyCode);
}

/** True if the event has a modifier, which navigation keys should ignore. */
export function hasModifier(event: Pick<KeyboardEvent, 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey'>): boolean {
    return event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
}
