import Button from '@mui/material/Button';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations, renderUi } from '../testUtils';
import Sheet from './Sheet';

vi.mock('lib/globalize', () => ({
    default: {
        translate: (key: string) => key
    }
}));

const sheet = (onClose = vi.fn()) => (
    <Sheet open onClose={onClose} title='Audio' actions={<Button>Done</Button>}>
        <Button>English</Button>
        <Button>French</Button>
    </Sheet>
);

describe('Sheet', () => {
    it.each([ 'desktop', 'mobile', 'tv' ] as const)('is a dialog named by its title (%s)', (layout) => {
        renderUi(sheet(), layout);
        expect(screen.getByRole('dialog', { name: 'Audio' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Done' })).toBeInTheDocument();
    });

    it('slides up from the bottom on mobile and in from the right on TV', () => {
        const { unmount } = renderUi(sheet(), 'mobile');
        expect(document.querySelector('.MuiDrawer-paperAnchorBottom')).not.toBeNull();
        unmount();
        renderUi(sheet(), 'tv');
        expect(document.querySelector('.MuiDrawer-paperAnchorRight')).not.toBeNull();
    });

    it('closes from its close button on desktop and mobile', async () => {
        const user = userEvent.setup();
        const onClose = vi.fn();
        renderUi(sheet(onClose), 'mobile');
        await user.click(screen.getByRole('button', { name: 'ButtonClose' }));
        expect(onClose).toHaveBeenCalled();
    });

    it.each([
        [ 'webOS', { keyCode: 461 } ],
        [ 'Tizen', { keyCode: 10009 } ],
        [ 'browser', { key: 'GoBack' } ]
    ])('closes with the %s remote Back button on TV', (_, key) => {
        const onClose = vi.fn();
        renderUi(sheet(onClose), 'tv');
        const handled = !fireEvent.keyDown(screen.getByRole('button', { name: 'English' }), key);
        expect(handled).toBe(true);
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('focuses the first control when it opens on TV', async () => {
        renderUi(sheet(), 'tv');
        await waitFor(() => expect(screen.getByRole('button', { name: 'English' })).toHaveFocus());
    });

    it.each([ 'desktop', 'mobile', 'tv' ] as const)('has no accessibility violations (%s)', async (layout) => {
        renderUi(sheet(), layout);
        await expectNoAxeViolations(screen.getByRole('dialog'));
    });
});
