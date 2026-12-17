import { act, fireEvent, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderUi } from '../testUtils';
import HoverPreview, { HOVER_DELAY_MS } from './HoverPreview';
import { getPreviewPosition, getPreviewWidth } from './previewPosition';

describe('preview position', () => {
    const viewport = { width: 1000, height: 800 };
    const preview = { width: 320, height: 400 };

    it('is wider than the card, within limits', () => {
        expect(getPreviewWidth(168)).toBe(320);
        expect(getPreviewWidth(296)).toBe(400);
        expect(getPreviewWidth(600)).toBe(420);
    });

    it('centres over the card', () => {
        expect(getPreviewPosition({ top: 300, left: 400, width: 160, height: 240 }, preview, viewport))
            .toEqual({ top: 220, left: 320 });
    });

    it('stays inside the window', () => {
        expect(getPreviewPosition({ top: 0, left: 0, width: 160, height: 240 }, preview, viewport))
            .toEqual({ top: 12, left: 12 });
        expect(getPreviewPosition({ top: 700, left: 900, width: 160, height: 240 }, preview, viewport))
            .toEqual({ top: 388, left: 668 });
    });
});

describe('HoverPreview', () => {
    const preview = () => screen.queryByRole('group', { name: 'Film' });
    const card = () => screen.getByRole('link', { name: 'Card' });
    const rest = (ms = HOVER_DELAY_MS) => {
        act(() => {
            vi.advanceTimersByTime(ms);
        });
    };
    const enter = (pointerType = 'mouse') => fireEvent.pointerEnter(card(), { pointerType });

    beforeEach(() => {
        vi.useFakeTimers();
        renderUi(
            <HoverPreview label='Film' renderPreview={close => <button type='button' onClick={close}>Play</button>}>
                <a href='#film'>Card</a>
            </HoverPreview>
        );
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('opens once the mouse has rested on the card', () => {
        enter();
        rest(HOVER_DELAY_MS - 1);
        expect(preview()).not.toBeInTheDocument();
        rest(1);
        expect(preview()).toBeInTheDocument();
        // Placed before it's first painted
        expect(preview()!.style.top).not.toBe('');
    });

    it('doesn\'t open when the mouse only passes over, or for touch', () => {
        enter();
        rest(200);
        fireEvent.pointerLeave(card(), { pointerType: 'mouse' });
        rest();
        expect(preview()).not.toBeInTheDocument();

        enter('touch');
        rest();
        expect(preview()).not.toBeInTheDocument();
    });

    it('doesn\'t open on top of a click', () => {
        enter();
        fireEvent.pointerDown(card(), { pointerType: 'mouse' });
        rest();
        expect(preview()).not.toBeInTheDocument();
    });

    it('waits for scrolling to stop, and closes when it starts', () => {
        enter();
        rest(300);
        fireEvent.scroll(window);
        rest(300);
        expect(preview()).not.toBeInTheDocument();
        rest(100);
        expect(preview()).toBeInTheDocument();
        fireEvent.scroll(window);
        expect(preview()).not.toBeInTheDocument();
    });

    it('stays open while the mouse moves onto it, and closes when it leaves', () => {
        enter();
        rest();
        const play = screen.getByRole('button', { name: 'Play' });
        fireEvent.pointerOut(card(), { pointerType: 'mouse', relatedTarget: play });
        expect(preview()).toBeInTheDocument();
        fireEvent.pointerOut(play, { pointerType: 'mouse', relatedTarget: document.body });
        expect(preview()).not.toBeInTheDocument();
    });

    it('closes on Escape, and only the preview', () => {
        enter();
        rest();
        const onAppKey = vi.fn();
        document.addEventListener('keydown', onAppKey);
        fireEvent.keyDown(document.body, { key: 'Escape' });
        document.removeEventListener('keydown', onAppKey);
        expect(preview()).not.toBeInTheDocument();
        expect(onAppKey).not.toHaveBeenCalled();
    });

    it('closes when its content asks, and doesn\'t take keyboard focus on a click', () => {
        enter();
        rest();
        const play = screen.getByRole('button', { name: 'Play' });
        // `false`: the default (moving focus) was prevented
        expect(fireEvent.mouseDown(play)).toBe(false);
        fireEvent.click(play);
        expect(preview()).not.toBeInTheDocument();
    });
});
