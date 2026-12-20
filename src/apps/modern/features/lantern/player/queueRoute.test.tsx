import { render, screen } from '@testing-library/react';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ lantern: true, type: undefined as string | undefined }));

vi.mock('components/layoutManager', () => ({
    default: { get lantern() { return state.lantern; } }
}));
vi.mock('components/viewManager/ViewManagerPage', () => ({ default: () => <p>existing page</p> }));
vi.mock('apps/modern/features/lantern/player/NowPlayingPage', () => ({ default: () => <p>lantern now playing</p> }));
vi.mock('apps/modern/features/lantern/player/playerStore', () => ({
    usePlayerSelector: (selector: (s: object) => unknown) => selector({ item: state.type ? { Type: state.type } : undefined })
}));

// The route sits in the app's routes folder, which is bundled whole, so its test lives here
import Queue from 'apps/modern/routes/queue';

describe('queue route', () => {
    beforeEach(() => {
        state.lantern = true;
        state.type = 'Audio';
    });

    it("is Lantern's Now playing with the interface on", () => {
        render(<Queue />);
        expect(screen.getByText('lantern now playing')).toBeTruthy();
    });

    it('is the existing page with the interface off', () => {
        state.lantern = false;
        render(<Queue />);
        expect(screen.getByText('existing page')).toBeTruthy();
    });

    it("is Lantern's remote control for a video on another device", () => {
        state.type = 'Movie';
        render(<Queue />);
        expect(screen.getByText('lantern now playing')).toBeTruthy();
    });

    it('is the existing page for live TV on another device', () => {
        state.type = 'TvChannel';
        render(<Queue />);
        expect(screen.getByText('existing page')).toBeTruthy();
    });
});
