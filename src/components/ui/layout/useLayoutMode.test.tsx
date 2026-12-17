import { act, render, screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it } from 'vitest';

import { setLayout } from '../testUtils';
import { getLayoutMode, useLayoutMode } from './useLayoutMode';

const Show = () => <output>{useLayoutMode()}</output>;

describe('useLayoutMode', () => {
    it('reads the layout class layoutManager puts on <html>', () => {
        setLayout('tv');
        expect(getLayoutMode()).toBe('tv');
        setLayout('mobile');
        expect(getLayoutMode()).toBe('mobile');
        document.documentElement.className = '';
        expect(getLayoutMode()).toBe('desktop');
    });

    it('re-renders when the layout changes', async () => {
        setLayout('desktop');
        render(<Show />);
        expect(screen.getByRole('status')).toHaveTextContent('desktop');
        await act(async () => {
            setLayout('tv');
            // The MutationObserver reports after the class change
            await Promise.resolve();
        });
        expect(screen.getByRole('status')).toHaveTextContent('tv');
    });
});
