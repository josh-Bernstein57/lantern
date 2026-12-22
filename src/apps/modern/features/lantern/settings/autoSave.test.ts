import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AUTO_SAVE_DELAY, startAutoSave } from './autoSave';

describe('startAutoSave', () => {
    let form: HTMLElement;
    const save = vi.fn();
    const change = (selector: string) => form.querySelector(selector)!.dispatchEvent(new Event('change', { bubbles: true }));
    const touch = () => form.querySelector('select')!.dispatchEvent(new Event('pointerdown', { bubbles: true }));

    beforeEach(() => {
        vi.useFakeTimers();
        save.mockClear();
        form = document.createElement('form');
        form.innerHTML = '<select></select><input class="chkPreview"><button type="button" class="btnViewItemMove"><span></span></button>';
    });
    afterEach(() => {
        vi.useRealTimers();
    });

    it('saves once for several changes in a row', () => {
        startAutoSave(form, save);
        touch();
        change('select');
        vi.advanceTimersByTime(AUTO_SAVE_DELAY - 1);
        change('select');
        vi.advanceTimersByTime(AUTO_SAVE_DELAY - 1);
        expect(save).not.toHaveBeenCalled();
        vi.advanceTimersByTime(1);
        expect(save).toHaveBeenCalledTimes(1);
    });

    it('ignores the form filling itself in, and the preview switch', () => {
        startAutoSave(form, save);
        change('select');
        touch();
        change('.chkPreview');
        vi.runAllTimers();
        expect(save).not.toHaveBeenCalled();
    });

    it('saves when a library is moved', () => {
        startAutoSave(form, save);
        form.querySelector('span')!.dispatchEvent(new Event('click', { bubbles: true }));
        vi.runAllTimers();
        expect(save).toHaveBeenCalledTimes(1);
    });

    it('saves a waiting change on leaving, and nothing otherwise', () => {
        startAutoSave(form, save)();
        expect(save).not.toHaveBeenCalled();
        const stop = startAutoSave(form, save);
        touch();
        change('select');
        stop();
        expect(save).toHaveBeenCalledTimes(1);
        vi.runAllTimers();
        expect(save).toHaveBeenCalledTimes(1);
    });
});
