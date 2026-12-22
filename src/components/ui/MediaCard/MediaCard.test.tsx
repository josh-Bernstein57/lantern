import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations, renderUi } from '../testUtils';
import MediaCard from './MediaCard';

vi.mock('lib/globalize', () => ({
    default: {
        translate: (key: string, ...args: unknown[]) => [ key, ...args ].join(' ')
    }
}));

describe('MediaCard', () => {
    it('is a link named by its title and subtitle', () => {
        renderUi(<MediaCard title='Jungle Book' subtitle='1942' href='#/details?id=1' imageUrl='poster.jpg' />);
        const link = screen.getByRole('link', { name: /Jungle Book\s*1942/ });
        expect(link).toHaveAttribute('href', '#/details?id=1');
        expect(link).toHaveAttribute('data-focus-item');
    });

    it('shows watch progress while partly watched', () => {
        const { rerender } = renderUi(<MediaCard title='Film' progress={42.4} />);
        expect(screen.getByRole('progressbar', { name: 'LanternPercentWatched 42' })).toHaveAttribute('aria-valuenow', '42');

        rerender(<MediaCard title='Film' progress={100} />);
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    });

    it('marks played items', () => {
        renderUi(<MediaCard title='Film' played />);
        expect(screen.getByRole('img', { name: 'Played' })).toBeInTheDocument();
    });

    it('falls back to an icon when the artwork fails to load', () => {
        const { container } = renderUi(<MediaCard title='Film' imageUrl='broken.jpg' />);
        const img = container.querySelector('img');
        expect(img).not.toBeNull();
        fireEvent.error(img!);
        expect(container.querySelector('img')).toBeNull();
        expect(container.querySelector('svg')).not.toBeNull();
    });

    it('opens the item menu from the button, the context menu key and right-click', async () => {
        const user = userEvent.setup();
        const onMenuClick = vi.fn();
        renderUi(<MediaCard title='Film' href='#/x' onMenuClick={onMenuClick} />);

        await user.click(screen.getByRole('button', { name: 'ButtonMore' }));
        fireEvent.keyDown(screen.getByRole('link'), { key: 'ContextMenu' });
        fireEvent.contextMenu(screen.getByRole('link'));
        expect(onMenuClick).toHaveBeenCalledTimes(3);
    });

    it('opens the item menu by holding OK on TV, and clicks when it is only pressed', () => {
        vi.useFakeTimers();
        const onMenuClick = vi.fn();
        const onClick = vi.fn();
        renderUi(<MediaCard title='Film' onClick={onClick} onMenuClick={onMenuClick} />, 'tv');
        const card = screen.getByRole('button', { name: /Film/ });

        fireEvent.keyDown(card, { key: 'Enter' });
        fireEvent.keyUp(card, { key: 'Enter' });
        expect(onClick).toHaveBeenCalledTimes(1);
        expect(onMenuClick).not.toHaveBeenCalled();

        fireEvent.keyDown(card, { key: 'Enter' });
        fireEvent.keyDown(card, { key: 'Enter', repeat: true });
        vi.advanceTimersByTime(600);
        fireEvent.keyUp(card, { key: 'Enter' });
        expect(onMenuClick).toHaveBeenCalledTimes(1);
        expect(onClick).toHaveBeenCalledTimes(1);
        vi.useRealTimers();
    });

    it('keeps the menu button out of the tab order', () => {
        renderUi(<MediaCard title='Film' onMenuClick={vi.fn()} />);
        expect(screen.getByRole('button', { name: 'ButtonMore' })).toHaveAttribute('tabindex', '-1');
    });

    it('has no menu button on TV, where the remote uses the context menu key', () => {
        renderUi(<MediaCard title='Film' onMenuClick={vi.fn()} />, 'tv');
        expect(screen.queryByRole('button', { name: 'ButtonMore' })).not.toBeInTheDocument();
    });

    it.each([ 'desktop', 'mobile', 'tv' ] as const)('has no accessibility violations (%s)', async (layout) => {
        const { container } = renderUi(
            <MediaCard title='Film' subtitle='2024' href='#/x' imageUrl='a.jpg' progress={30} played onMenuClick={vi.fn()} />,
            layout
        );
        await expectNoAxeViolations(container);
    });
});
