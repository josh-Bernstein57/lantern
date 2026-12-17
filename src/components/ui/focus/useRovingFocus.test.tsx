import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React, { type FC } from 'react';
import { describe, expect, it } from 'vitest';

import { FOCUS_ITEM_ATTR, getNextIndex, type RovingFocusOptions, useRovingFocus } from './useRovingFocus';

const Items: FC<RovingFocusOptions & { name: string; count: number }> = ({ name, count, ...options }) => {
    const { containerProps } = useRovingFocus<HTMLDivElement>(options);
    return (
        <div {...containerProps}>
            {Array.from({ length: count }, (_, i) => (
                <button key={i} {...{ [FOCUS_ITEM_ATTR]: '' }}>{`${name} ${i}`}</button>
            ))}
        </div>
    );
};

const item = (name: string) => screen.getByRole('button', { name });

describe('getNextIndex', () => {
    it('moves along a single row and stops at the ends', () => {
        expect(getNextIndex('ArrowRight', 0, 4, 4)).toBe(1);
        expect(getNextIndex('ArrowLeft', 1, 4, 4)).toBe(0);
        expect(getNextIndex('ArrowLeft', 0, 4, 4)).toBeUndefined();
        expect(getNextIndex('ArrowRight', 3, 4, 4)).toBeUndefined();
        expect(getNextIndex('ArrowUp', 2, 4, 4)).toBeUndefined();
        expect(getNextIndex('ArrowDown', 2, 4, 4)).toBeUndefined();
    });

    it('moves by whole rows in a grid', () => {
        // 3 columns, 8 items: rows [0 1 2] [3 4 5] [6 7]
        expect(getNextIndex('ArrowDown', 1, 8, 3)).toBe(4);
        expect(getNextIndex('ArrowUp', 4, 8, 3)).toBe(1);
        expect(getNextIndex('ArrowRight', 2, 8, 3)).toBeUndefined();
        expect(getNextIndex('ArrowLeft', 3, 8, 3)).toBeUndefined();
        // From the end of a full row down onto the shorter last row
        expect(getNextIndex('ArrowDown', 5, 8, 3)).toBe(7);
        expect(getNextIndex('ArrowDown', 7, 8, 3)).toBeUndefined();
    });

    it('moves up and down a vertical list', () => {
        expect(getNextIndex('ArrowDown', 0, 3, 1)).toBe(1);
        expect(getNextIndex('ArrowUp', 0, 3, 1)).toBeUndefined();
        expect(getNextIndex('ArrowRight', 0, 3, 1)).toBeUndefined();
    });

    it('mirrors left and right in right-to-left layouts', () => {
        expect(getNextIndex('ArrowLeft', 0, 4, 4, true)).toBe(1);
        expect(getNextIndex('ArrowRight', 0, 4, 4, true)).toBeUndefined();
    });

    it('jumps to the ends with Home and End', () => {
        expect(getNextIndex('Home', 2, 4, 4)).toBe(0);
        expect(getNextIndex('End', 1, 4, 4)).toBe(3);
    });
});

describe('useRovingFocus', () => {
    it('keeps a single tab stop', () => {
        render(<Items name='Card' count={3} />);
        expect(item('Card 0')).toHaveAttribute('tabindex', '0');
        expect(item('Card 1')).toHaveAttribute('tabindex', '-1');
        expect(item('Card 2')).toHaveAttribute('tabindex', '-1');
    });

    it('moves focus with the arrow keys and hands keys that leave the row to the app', () => {
        render(<Items name='Card' count={3} />);
        item('Card 0').focus();

        // Handled: focus moves and the key is marked as used, so keyboardNavigation.js ignores it
        expect(fireEvent.keyDown(item('Card 0'), { key: 'ArrowRight' })).toBe(false);
        expect(item('Card 1')).toHaveFocus();
        expect(item('Card 1')).toHaveAttribute('tabindex', '0');
        expect(item('Card 0')).toHaveAttribute('tabindex', '-1');

        // Not handled: Up/Down and Left from the first card go to the app's spatial navigation
        expect(fireEvent.keyDown(item('Card 1'), { key: 'ArrowUp' })).toBe(true);
        fireEvent.keyDown(item('Card 1'), { key: 'ArrowLeft' });
        expect(fireEvent.keyDown(item('Card 0'), { key: 'ArrowLeft' })).toBe(true);
        expect(item('Card 0')).toHaveFocus();
    });

    it('ignores keys with modifiers', () => {
        render(<Items name='Card' count={3} />);
        item('Card 0').focus();
        expect(fireEvent.keyDown(item('Card 0'), { key: 'ArrowRight', shiftKey: true })).toBe(true);
        expect(item('Card 0')).toHaveFocus();
    });

    it('moves by rows in a grid', () => {
        render(<Items name='Tile' count={7} columns={3} />);
        item('Tile 1').focus();
        fireEvent.keyDown(item('Tile 1'), { key: 'ArrowDown' });
        expect(item('Tile 4')).toHaveFocus();
        fireEvent.keyDown(item('Tile 4'), { key: 'ArrowDown' });
        expect(item('Tile 6')).toHaveFocus();
    });

    it('returns to the card focused last when focus comes back to the row (D-pad Up/Down between rows)', () => {
        render(
            <>
                <Items name='Top' count={4} />
                <Items name='Bottom' count={4} />
            </>
        );
        item('Top 0').focus();
        fireEvent.keyDown(item('Top 0'), { key: 'ArrowRight' });
        fireEvent.keyDown(item('Top 1'), { key: 'ArrowRight' });
        expect(item('Top 2')).toHaveFocus();

        // Spatial navigation moves down to the nearest card of the next row...
        item('Bottom 0').focus();
        expect(item('Bottom 0')).toHaveFocus();
        // ...and back up, landing on a different card than the one we left
        item('Top 0').focus();
        expect(item('Top 2')).toHaveFocus();
    });

    it('keeps the card spatial navigation picked the first time focus comes in', () => {
        render(
            <>
                <button>Above</button>
                <Items name='Card' count={4} />
            </>
        );
        item('Above').focus();
        item('Card 2').focus();
        expect(item('Card 2')).toHaveFocus();
        expect(item('Card 2')).toHaveAttribute('tabindex', '0');
    });

    it('lets a click focus the clicked card', async () => {
        const user = userEvent.setup();
        render(
            <>
                <Items name='Card' count={4} />
                <button>Outside</button>
            </>
        );
        item('Card 0').focus();
        fireEvent.keyDown(item('Card 0'), { key: 'ArrowRight' });
        item('Outside').focus();

        await user.click(item('Card 3'));
        expect(item('Card 3')).toHaveFocus();
    });

    it('always enters at entryIndex', () => {
        render(
            <>
                <Items name='Nav' count={4} columns={1} entryIndex={2} />
                <button>Page</button>
            </>
        );
        item('Nav 0').focus();
        expect(item('Nav 2')).toHaveFocus();
        fireEvent.keyDown(item('Nav 2'), { key: 'ArrowDown' });
        expect(item('Nav 3')).toHaveFocus();

        item('Page').focus();
        item('Nav 0').focus();
        expect(item('Nav 2')).toHaveFocus();
    });

    it('keeps one tab stop as items are added', async () => {
        const { rerender } = render(<Items name='Card' count={2} />);
        rerender(<Items name='Card' count={4} />);
        // The MutationObserver runs after the DOM change
        await Promise.resolve();
        const stops = screen.getAllByRole('button').filter(b => b.getAttribute('tabindex') === '0');
        expect(stops).toHaveLength(1);
    });
});
