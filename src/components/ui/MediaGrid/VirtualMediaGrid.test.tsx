import { act, fireEvent, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import MediaCard from '../MediaCard/MediaCard';
import { renderUi } from '../testUtils';
import VirtualMediaGrid from './VirtualMediaGrid';
import { getColumnCount, getGridWindow, includeRow } from './virtualWindow';

vi.mock('lib/globalize', () => ({
    default: {
        translate: (key: string) => key
    }
}));

describe('getGridWindow', () => {
    const base = { viewportHeight: 1000, rowHeight: 300, rowCount: 100, overscan: 2 };

    it('renders the rows on screen plus the overscan', () => {
        // Rows 0–3 are on screen at the top
        expect(getGridWindow({ ...base, scrolledPast: 0 })).toEqual({ firstRow: 0, lastRow: 5 });
        // Scrolled 10 rows down: rows 10–13 on screen
        expect(getGridWindow({ ...base, scrolledPast: 3000 })).toEqual({ firstRow: 8, lastRow: 15 });
    });

    it('handles a grid still below the screen, the end of the list and an empty list', () => {
        expect(getGridWindow({ ...base, scrolledPast: -400 })).toEqual({ firstRow: 0, lastRow: 4 });
        // Row 98 at the top of the screen: the window stops at the last row
        expect(getGridWindow({ ...base, scrolledPast: 29_500 })).toEqual({ firstRow: 96, lastRow: 99 });
        expect(getGridWindow({ ...base, scrolledPast: 0, rowCount: 0 })).toEqual({ firstRow: 0, lastRow: -1 });
    });

    it('keeps the focused row rendered when it is near, but not when it is far away', () => {
        expect(includeRow({ firstRow: 10, lastRow: 20 }, 4)).toEqual({ firstRow: 4, lastRow: 20 });
        expect(includeRow({ firstRow: 10, lastRow: 20 }, 25)).toEqual({ firstRow: 10, lastRow: 25 });
        expect(includeRow({ firstRow: 100, lastRow: 110 }, 0)).toEqual({ firstRow: 100, lastRow: 110 });
    });

    it('fits as many columns as the width allows', () => {
        expect(getColumnCount(1000, 168, 16)).toBe(5);
        expect(getColumnCount(100, 168, 16)).toBe(1);
    });
});

const TITLES = Array.from({ length: 1000 }, (_, i) => `Film ${i}`);

const grid = () => (
    <VirtualMediaGrid
        aria-label='Movies'
        items={TITLES}
        getKey={title => title}
        renderItem={title => <MediaCard title={title} href={`#/${title}`} />}
    />
);

describe('VirtualMediaGrid', () => {
    let rect: DOMRect;

    beforeEach(() => {
        Element.prototype.scrollIntoView = vi.fn();
        rect = { top: 0 } as DOMRect;
        vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => rect);
        // Each row is 300px tall
        vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(300);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('renders only the cards near the screen, and tells screen readers the full count', () => {
        renderUi(grid());
        const items = screen.getAllByRole('listitem');
        expect(items.length).toBeGreaterThan(0);
        expect(items.length).toBeLessThan(50);
        expect(items[0]).toHaveAttribute('aria-setsize', '1000');
        expect(items[0]).toHaveAttribute('aria-posinset', '1');
    });

    it('renders later cards once the page scrolls down to them', async () => {
        renderUi(grid());
        expect(screen.queryByRole('link', { name: 'Film 400' })).not.toBeInTheDocument();

        rect = { top: -400 * 300 } as DOMRect;
        await act(async () => {
            fireEvent.scroll(window);
            await new Promise(resolve => requestAnimationFrame(resolve));
        });

        expect(screen.getByRole('link', { name: 'Film 400' })).toBeInTheDocument();
        expect(screen.queryByRole('link', { name: 'Film 0' })).not.toBeInTheDocument();
    });

    it('moves down a row with the D-pad', () => {
        renderUi(grid(), 'tv');
        const first = screen.getByRole('link', { name: 'Film 0' });
        first.focus();
        fireEvent.keyDown(first, { key: 'ArrowDown' });
        // jsdom has no layout, so the grid is one column wide
        expect(screen.getByRole('link', { name: 'Film 1' })).toHaveFocus();
    });

    it('keeps moving when the remote outruns scrolling, past the rows that were rendered', () => {
        renderUi(grid(), 'tv');
        screen.getByRole('link', { name: 'Film 0' }).focus();
        expect(screen.queryByRole('link', { name: 'Film 10' })).not.toBeInTheDocument();
        // No scroll events in between: the grid renders each next row itself
        for (let i = 0; i < 10; i++) fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
        expect(screen.getByRole('link', { name: 'Film 10' })).toHaveFocus();
        // Going back up never drops focus
        for (let i = 0; i < 10; i++) fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' });
        expect(screen.getByRole('link', { name: 'Film 0' })).toHaveFocus();
    });

    it('jumps to the last card with End', async () => {
        vi.spyOn(window, 'scrollTo').mockImplementation(((_x: number, y: number) => {
            rect = { top: -y } as DOMRect;
            fireEvent.scroll(window);
        }) as typeof window.scrollTo);
        renderUi(grid());
        screen.getByRole('link', { name: 'Film 0' }).focus();
        await act(async () => {
            fireEvent.keyDown(document.activeElement!, { key: 'End' });
            await new Promise(resolve => requestAnimationFrame(resolve));
        });
        expect(screen.getByRole('link', { name: 'Film 999' })).toHaveFocus();
    });
});
