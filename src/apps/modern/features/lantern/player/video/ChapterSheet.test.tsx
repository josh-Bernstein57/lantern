import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('hooks/useApi', () => ({
    useApi: () => ({ api: { getUri: (path: string) => `https://server${path}` } })
}));
vi.mock('components/focusManager', () => ({ default: { focus: vi.fn() } }));
vi.mock('components/playback/playbackmanager', () => ({ playbackManager: {} }));
vi.mock('lib/globalize', () => ({ default: { translate: (key: string) => key } }));
vi.mock('scripts/datetime', () => ({
    getDisplayRunningTime: (ticks: number) => `${Math.floor(ticks / 600_000_000)}:00`
}));

import ChapterSheet from './ChapterSheet';

const MINUTE = 60 * 10_000_000;

const item = {
    Id: 'film',
    Chapters: [
        { StartPositionTicks: 0, Name: 'Opening', ImageTag: 'a' },
        { StartPositionTicks: 10 * MINUTE, Name: 'The castle', ImageTag: 'b' },
        { StartPositionTicks: 20 * MINUTE }
    ]
};

describe('ChapterSheet', () => {
    it('lists the chapters with their pictures, marking the one playing', () => {
        const { container } = render(
            <ChapterSheet item={item} mediaSourceId='source' positionTicks={12 * MINUTE} onSelect={vi.fn()} onClose={vi.fn()} isTv={false} />
        );
        const rows = screen.getAllByRole('button').filter(button => button.closest('li'));
        expect(rows.map(row => row.textContent)).toEqual([ 'Opening0:00', 'The castle10:00', '20:00' ]);
        expect(rows[1].getAttribute('aria-current')).toBe('true');
        expect([ ...container.querySelectorAll('img') ].map(img => img.getAttribute('src'))).toEqual([
            'https://server/Items/source/Images/Chapter/0',
            'https://server/Items/source/Images/Chapter/1'
        ]);
    });

    it('plays from the chapter picked', () => {
        const onSelect = vi.fn();
        render(<ChapterSheet item={item} positionTicks={0} onSelect={onSelect} onClose={vi.fn()} isTv />);
        fireEvent.click(screen.getByText('The castle'));
        expect(onSelect).toHaveBeenCalledWith(10 * MINUTE);
    });
});
