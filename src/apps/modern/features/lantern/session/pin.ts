import { pbkdf2 } from 'fast-sha256';

/*
 * A profile's PIN keeps the rest of the household out of it on a shared screen. It's kept with the user's
 * preferences on the server, salted and hashed, so it applies on every device. It is no replacement for a password:
 * four digits can be guessed by anyone who can read the hash.
 *
 * Hashed in JavaScript: the browser's own functions only work over HTTPS, which few home servers have. The library is
 * one that runs on old TVs (no BigInt).
 */

export const PIN_LENGTH = 4;
/** The preference's name. */
export const PIN_KEY = 'lanternPin';

/** Slow enough to be a nuisance to guess, quick enough for a TV. */
const ROUNDS = 5000;
const SALT_BYTES = 8;

const toHex = (bytes: Uint8Array) => Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
/** Only for the digits of a PIN and hexadecimal salts, so one byte a character. */
const toBytes = (text: string) => Uint8Array.from(text, character => character.charCodeAt(0));

/** Standard PBKDF2 with SHA-256, which the Lantern plugin checks too. */
const hash = (pin: string, salt: string) => toHex(pbkdf2(toBytes(pin), toBytes(salt), ROUNDS, 32));

/** What to store for a PIN. */
export function protectPin(pin: string) {
    // eslint-disable-next-line compat/compat -- the rule means crypto.subtle; this part is in every browser we support
    const salt = toHex(crypto.getRandomValues(new Uint8Array(SALT_BYTES)));
    return `${salt}:${hash(pin, salt)}`;
}

export function isPinRight(pin: string, stored: string) {
    const [ salt, expected ] = stored.split(':');
    return Boolean(salt && expected) && hash(pin, salt) === expected;
}

const TRIES_KEY = 'lanternPinTries';
/** Wrong PINs before having to wait, and how long. */
const FREE_TRIES = 5;
const WAIT_MS = 30 * 1000;

interface Tries {
    count: number;
    last: number;
}

function readTries(): Record<string, Tries> {
    try {
        return JSON.parse(localStorage.getItem(TRIES_KEY) ?? '{}') ?? {};
    } catch {
        return {};
    }
}

/** Seconds to wait before trying a profile's PIN again. */
export function getPinWait(userId: string, now = Date.now()) {
    const tries = readTries()[userId];
    if (!tries || tries.count < FREE_TRIES) return 0;
    return Math.max(0, Math.ceil((tries.last + WAIT_MS - now) / 1000));
}

/** Checks a PIN for a profile and keeps count of the wrong ones, also across restarts. */
export function tryPin(userId: string, pin: string, stored: string, now = Date.now()) {
    if (getPinWait(userId, now) > 0) return false;
    const isRight = isPinRight(pin, stored);
    const { [userId]: mine, ...others } = readTries();
    const next = isRight ? others : { ...others, [userId]: { count: (mine?.count ?? 0) + 1, last: now } };
    localStorage.setItem(TRIES_KEY, JSON.stringify(next));
    return isRight;
}

const UNLOCKED_KEY = 'lanternUnlockedProfile';

/** A profile stays open until the app closes or someone switches. */
export const setUnlocked = (userId: string | undefined) => {
    if (userId) sessionStorage.setItem(UNLOCKED_KEY, userId);
    else sessionStorage.removeItem(UNLOCKED_KEY);
};

export const isUnlocked = (userId: string) => sessionStorage.getItem(UNLOCKED_KEY) === userId;
