import { fireEvent, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import MediaCard from '../MediaCard/MediaCard';
import { expectNoAxeViolations, renderUi } from '../testUtils';
import MediaRow from './MediaRow';

vi.mock('lib/globalize', () => ({
    default: {
        translate: (key: string, ...args: unknown[]) => [ key, ...args ].join(' ')
    }
}));

const row = (count = 4) => (
    <MediaRow title='Continue watching' seeAllHref='#/list'>
        {Array.from({ length: count }, (_, i) => (
            <MediaCard key={i} title={`Film ${i}`} href={`#/details?id=${i}`} />
        ))}
    </MediaRow>
);

const card = (i: number) => screen.getByRole('link', { name: `Film ${i}` });

describe('MediaRow', () => {
    const scrollIntoView = vi.fn();

    beforeEach(() => {
        Element.prototype.scrollIntoView = scrollIntoView;
    });

    afterEach(() => {
        scrollIntoView.mockReset();
    });

    it('is a section named by its heading, with a See all link', () => {
        renderUi(row());
        expect(screen.getByRole('region', { name: 'Continue watching' })).toBeInTheDocument();
        expect(screen.getByRole('heading', { level: 2, name: 'Continue watching' })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'LanternSeeAll' })).toHaveAttribute('href', '#/list');
        expect(screen.getAllByRole('listitem')).toHaveLength(4);
    });

    it.each([ 'desktop', 'mobile', 'tv' ] as const)('moves along the row with the arrow keys / D-pad (%s)', (layout) => {
        renderUi(row(), layout);
        card(0).focus();
        fireEvent.keyDown(card(0), { key: 'ArrowRight' });
        fireEvent.keyDown(card(1), { key: 'ArrowRight' });
        expect(card(2)).toHaveFocus();
        fireEvent.keyDown(card(2), { key: 'ArrowLeft' });
        expect(card(1)).toHaveFocus();
    });

    it('keeps the focused card at the start of the row on TV', () => {
        renderUi(row(), 'tv');
        card(0).focus();
        fireEvent.keyDown(card(0), { key: 'ArrowRight' });
        expect(scrollIntoView).toHaveBeenLastCalledWith(expect.objectContaining({ inline: 'start' }));
    });

    it('only scrolls a card into view when it is cut off on desktop', () => {
        renderUi(row());
        card(0).focus();
        fireEvent.keyDown(card(0), { key: 'ArrowRight' });
        expect(scrollIntoView).toHaveBeenLastCalledWith(expect.objectContaining({ inline: 'nearest' }));
    });

    it.each([ 'desktop', 'mobile', 'tv' ] as const)('has no accessibility violations (%s)', async (layout) => {
        const { container } = renderUi(row(), layout);
        await expectNoAxeViolations(container);
    });
});
