import { screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { renderUi } from 'components/ui/testUtils';

vi.mock('lib/globalize', () => ({ default: { translate: (key: string, value?: unknown) => `${key}(${String(value)})` } }));
vi.mock('scripts/datetime', () => ({
    toLocaleDateString: (date: Date, options: Intl.DateTimeFormatOptions) => date.toLocaleDateString('en-GB', options)
}));

import PersonFacts from './PersonFacts';

describe('PersonFacts', () => {
    it('gives birth, death with age, and birthplace, on the right day whatever the time zone', () => {
        renderUi(<PersonFacts person={{
            PremiereDate: '1882-10-17T00:00:00.0000000Z',
            EndDate: '1956-08-16T00:00:00.0000000Z',
            ProductionLocations: [ 'Lugos' ]
        }} />);
        expect(screen.getAllByRole('paragraph').map(line => line.textContent)).toEqual([
            'BirthDateValue(17 October 1882)',
            'DeathDateValue(16 August 1956) AgeValue(73)',
            'BirthPlaceValue(Lugos)'
        ]);
    });

    it('shows nothing when nothing is known', () => {
        const { container } = renderUi(<PersonFacts person={{}} />);
        expect(container).toBeEmptyDOMElement();
    });
});
