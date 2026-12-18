import { fireEvent, screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations, renderUi } from 'components/ui/testUtils';

vi.mock('lib/globalize', () => ({ default: { translate: (key: string) => key } }));
vi.mock('../Billboard', () => ({ ['PAGE_GUTTER']: { desktop: '48px', mobile: '16px', tv: '64px' } }));

import SeasonTabs from './SeasonTabs';

const seasons = [
    { Id: 'sp', Name: 'Specials', IndexNumber: 0 },
    { Id: 's1', Name: 'Season 1', IndexNumber: 1 },
    { Id: 's2', Name: 'Season 2', IndexNumber: 2 }
];

describe('SeasonTabs', () => {
    it('marks the picked season and reports a new pick', async () => {
        const onSelect = vi.fn();
        const { container } = renderUi(<SeasonTabs seasons={seasons} selectedId='s1' onSelect={onSelect} />);
        expect(screen.getByRole('group', { name: 'HeaderSeasons' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Season 1' })).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByRole('button', { name: 'Season 2' })).toHaveAttribute('aria-pressed', 'false');
        fireEvent.click(screen.getByRole('button', { name: 'Season 2' }));
        expect(onSelect).toHaveBeenCalledWith('s2');
        await expectNoAxeViolations(container);
    });
});
