import { beforeEach, describe, expect, it } from 'vitest';

import { getPinWait, isPinRight, isUnlocked, protectPin, setUnlocked, tryPin } from './pin';

beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
});

describe('PINs', () => {
    it('are stored salted and hashed, and recognised', () => {
        const stored = protectPin('2468');
        expect(stored).not.toContain('2468');
        expect(protectPin('2468')).not.toBe(stored);
        expect(isPinRight('2468', stored)).toBe(true);
        expect(isPinRight('2469', stored)).toBe(false);
        expect(isPinRight('2468', '')).toBe(false);
    });

    it('are hashed the standard way, so the plugin can check them', () => {
        expect(isPinRight('2468', '0011223344556677:18e33520a688b8566e8050cfc1dfe433fcb193f63d417b89c8b20d6228efe183')).toBe(true);
    });

    it('make you wait after five wrong ones, even with the right one', () => {
        const stored = protectPin('2468');
        for (let i = 0; i < 5; i++) expect(tryPin('me', '0000', stored, 1000)).toBe(false);
        expect(getPinWait('me', 1000)).toBe(30);
        expect(tryPin('me', '2468', stored, 2000)).toBe(false);
        expect(getPinWait('other', 1000)).toBe(0);
        expect(tryPin('me', '2468', stored, 32000)).toBe(true);
        expect(getPinWait('me', 32000)).toBe(0);
    });

    it('stay open for one profile at a time', () => {
        setUnlocked('me');
        expect(isUnlocked('me')).toBe(true);
        expect(isUnlocked('you')).toBe(false);
        setUnlocked(undefined);
        expect(isUnlocked('me')).toBe(false);
    });
});
