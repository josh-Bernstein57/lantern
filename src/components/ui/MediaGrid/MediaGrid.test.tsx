import { fireEvent, screen } from '@testing-library/react';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import MediaCard from '../MediaCard/MediaCard';
import { expectNoAxeViolations, renderUi } from '../testUtils';
import MediaGrid, { countColumns } from './MediaGrid';

vi.mock('lib/globalize', () => ({
    default: {
        translate: (key: string) => key
    }
}));

const grid = (count = 8, columns?: number) => (
    <MediaGrid aria-label='Movies' columns={columns}>
        {Array.from({ length: count }, (_, i) => (
            <MediaCard key={i} title={`Film ${i}`} href={`#/details?id=${i}`} />
        ))}
    </MediaGrid>
);

const card = (i: number) => screen.getByRole('link', { name: `Film ${i}` });

describe('MediaGrid', () => {
    beforeEach(() => {
        Element.prototype.scrollIntoView = vi.fn();
    });

    it('is a named list of cards', () => {
        renderUi(grid());
        expect(screen.getByRole('list', { name: 'Movies' })).toBeInTheDocument();
        expect(screen.getAllByRole('listitem')).toHaveLength(8);
    });

    it.each([ 'desktop', 'mobile', 'tv' ] as const)('moves by card and by row with the arrow keys / D-pad (%s)', (layout) => {
        renderUi(grid(8, 3), layout);
        card(1).focus();
        fireEvent.keyDown(card(1), { key: 'ArrowDown' });
        expect(card(4)).toHaveFocus();
        fireEvent.keyDown(card(4), { key: 'ArrowRight' });
        expect(card(5)).toHaveFocus();
        // Onto the shorter last row
        fireEvent.keyDown(card(5), { key: 'ArrowDown' });
        expect(card(7)).toHaveFocus();
        fireEvent.keyDown(card(7), { key: 'ArrowUp' });
        expect(card(4)).toHaveFocus();
    });

    it('leaves Right at the end of a row to the app', () => {
        renderUi(grid(8, 3));
        card(2).focus();
        expect(fireEvent.keyDown(card(2), { key: 'ArrowRight' })).toBe(true);
        expect(card(2)).toHaveFocus();
    });

    it('counts the columns the browser laid out', () => {
        const element = document.createElement('div');
        element.style.gridTemplateColumns = '168px 168px 168px 168px';
        expect(countColumns(element, 168, 16)).toBe(4);
    });

    it('works out the columns from the width without CSS grid', () => {
        const element = document.createElement('div');
        Object.defineProperty(element, 'clientWidth', { value: 1000 });
        // (1000 + 16) / (168 + 16) = 5.5 → 5 columns
        expect(countColumns(element, 168, 16)).toBe(5);
    });

    it.each([ 'desktop', 'mobile', 'tv' ] as const)('has no accessibility violations (%s)', async (layout) => {
        const { container } = renderUi(grid(), layout);
        await expectNoAxeViolations(container);
    });
});
