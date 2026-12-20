import { render, screen } from '@testing-library/react';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ lantern: true, type: undefined as string | undefined }));

vi.mock('components/layoutManager', () => ({
    default: { get lantern() { return state.lantern; } }
}));
vi.mock('components/viewManager/ViewManagerPage', () => ({ default: () => <p>existing page</p> }));
vi.mock('components/toolbar/AppToolbar', () => ({ default: () => null }));
vi.mock('apps/modern/components/AppToolbar/RemotePlayButton', () => ({ default: () => null }));
vi.mock('apps/modern/components/AppToolbar/SyncPlayButton', () => ({ default: () => null }));
vi.mock('apps/modern/features/lantern/player/video/VideoOsdPage', () => ({ LanternVideoPage: () => <p>lantern controls</p> }));
vi.mock('apps/modern/features/lantern/player/playerStore', () => ({
    usePlayerSelector: (selector: (s: object) => unknown) => selector({ item: state.type ? { Type: state.type } : undefined })
}));

// The route sits in the app's routes folder, which is bundled whole, so its test lives here
import VideoPage from 'apps/modern/routes/video';

describe('video route', () => {
    beforeEach(() => {
        state.lantern = true;
        state.type = 'Movie';
    });

    it("is Lantern's controls with the interface on", async () => {
        render(<VideoPage />);
        expect(await screen.findByText('lantern controls')).toBeTruthy();
    });

    it('is the existing page with the interface off', () => {
        state.lantern = false;
        render(<VideoPage />);
        expect(screen.getByText('existing page')).toBeTruthy();
    });

    it('is the existing page for live TV', () => {
        state.type = 'TvChannel';
        render(<VideoPage />);
        expect(screen.getByText('existing page')).toBeTruthy();
    });
});
