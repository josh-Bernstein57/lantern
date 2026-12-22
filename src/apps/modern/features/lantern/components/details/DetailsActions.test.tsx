import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderUi } from 'components/ui/testUtils';

const mocks = vi.hoisted(() => ({
    play: vi.fn(() => Promise.resolve()),
    playTrailers: vi.fn(() => Promise.resolve()),
    shuffle: vi.fn(),
    focus: vi.fn(),
    toggleFavorite: vi.fn(() => Promise.resolve()),
    toggleWatchlist: vi.fn(() => Promise.resolve()),
    togglePlayed: vi.fn(() => Promise.resolve())
}));

vi.mock('lib/globalize', () => ({ default: { translate: (key: string) => key } }));
vi.mock('hooks/useApi', () => ({ useApi: () => ({ api: {}, user: { Id: 'u' } }) }));
vi.mock('hooks/useItem', () => ({ getItemQuery: vi.fn() }));
vi.mock('scripts/settings/userSettings', () => ({ get: () => undefined, set: vi.fn() }));
vi.mock('../../hooks/useToggleWatchlist', () => ({
    useToggleWatchlist: () => ({ mutateAsync: mocks.toggleWatchlist, isPending: false })
}));
vi.mock('components/focusManager', () => ({ default: { focus: mocks.focus } }));
vi.mock('components/itemContextMenu', () => ({ default: { show: vi.fn() } }));
vi.mock('components/itemHelper', () => ({ default: { canRate: () => true, canMarkPlayed: () => true } }));
vi.mock('components/router/appRouter', () => ({ appRouter: { showItem: vi.fn(), goHome: vi.fn() } }));
vi.mock('components/playback/playbackmanager', () => ({
    playbackManager: {
        canPlay: (item: { Type?: string }) => item.Type !== 'Person',
        getSupportedCommands: () => [ 'PlayTrailers' ],
        play: mocks.play,
        playTrailers: mocks.playTrailers,
        shuffle: mocks.shuffle
    }
}));
vi.mock('apps/modern/features/libraries/hooks/api/useToggleFavorite', () => ({
    useToggleFavoriteMutation: () => ({ mutateAsync: mocks.toggleFavorite, isPending: false })
}));
vi.mock('apps/modern/features/libraries/hooks/api/useTogglePlayed', () => ({
    useTogglePlayedMutation: () => ({ mutateAsync: mocks.togglePlayed, isPending: false })
}));

import DetailsActions from './DetailsActions';

const film = { Id: 'f', Name: 'Film', Type: 'Movie', UserData: { IsFavorite: false, Played: false, Key: 'k' } };
const partWatched = { ...film, UserData: { ...film.UserData, PlaybackPositionTicks: 500 } };
const choice = { mediaSourceId: 's2', audioStreamIndex: 3, subtitleStreamIndex: -1 };

function show(item: object, layout: 'desktop' | 'tv' = 'desktop', extra: object = {}) {
    const onUserDataChange = vi.fn();
    const onChanged = vi.fn();
    renderUi(
        <QueryClientProvider client={new QueryClient()}>
            <DetailsActions item={item} choice={choice} onUserDataChange={onUserDataChange} onChanged={onChanged} {...extra} />
        </QueryClientProvider>,
        layout
    );
    return { onUserDataChange, onChanged };
}

describe('DetailsActions', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('resumes from where the user left off, with the version and tracks picked', () => {
        show(partWatched);
        fireEvent.click(screen.getByRole('button', { name: 'ButtonResume' }));
        expect(mocks.play).toHaveBeenCalledWith({
            items: [ partWatched ],
            startPositionTicks: 500,
            mediaSourceId: 's2',
            audioStreamIndex: 3,
            subtitleStreamIndex: -1
        });
    });

    it('starts over from the beginning', () => {
        show(partWatched);
        fireEvent.click(screen.getByRole('button', { name: 'LanternStartOver' }));
        expect(mocks.play).toHaveBeenCalledWith(expect.objectContaining({ startPositionTicks: 0 }));
    });

    it('offers Play, and no Start over, for something not started', () => {
        show(film);
        expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'LanternStartOver' })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'ButtonTrailer' })).not.toBeInTheDocument();
    });

    it('plays the trailer when there is one', () => {
        show({ ...film, LocalTrailerCount: 1 });
        fireEvent.click(screen.getByRole('button', { name: 'ButtonTrailer' }));
        expect(mocks.playTrailers).toHaveBeenCalled();
    });

    it('adds to My List at once, then refetches once the server has it', async () => {
        const { onUserDataChange, onChanged } = show(film);
        fireEvent.click(screen.getByRole('button', { name: 'LanternAddToMyList' }));
        expect(onUserDataChange).toHaveBeenCalledWith(expect.objectContaining({ Likes: true }));
        expect(mocks.toggleWatchlist).toHaveBeenCalledWith(film);
        await waitFor(() => expect(onChanged).toHaveBeenCalled());
    });

    it('keeps favourites apart from My List', () => {
        const { onUserDataChange } = show(film);
        fireEvent.click(screen.getByRole('button', { name: 'AddToFavorites' }));
        expect(onUserDataChange).toHaveBeenCalledWith(expect.objectContaining({ IsFavorite: true }));
        expect(mocks.toggleFavorite).toHaveBeenCalledWith({ itemId: 'f', isFavorite: false });
        expect(mocks.toggleWatchlist).not.toHaveBeenCalled();
    });

    it('puts the change back when the server refuses it', async () => {
        mocks.togglePlayed.mockRejectedValueOnce(new Error('offline'));
        vi.spyOn(console, 'error').mockImplementation(() => { /* expected */ });
        const { onUserDataChange, onChanged } = show(film);
        fireEvent.click(screen.getByRole('button', { name: 'MarkPlayed' }));
        expect(onUserDataChange).toHaveBeenLastCalledWith(expect.objectContaining({ Played: true }));
        await waitFor(() => expect(onUserDataChange).toHaveBeenLastCalledWith(undefined));
        expect(onChanged).not.toHaveBeenCalled();
    });

    it('puts focus on Play when the page opens on TV, so OK starts watching', () => {
        show(film, 'tv');
        expect(mocks.focus).toHaveBeenCalledWith(screen.getByRole('button', { name: 'Play' }));
    });

    it('plays a show from its next episode, without the film-only track choice, and offers Shuffle', () => {
        const show_ = { Id: 'sh', Name: 'Show', Type: 'Series', IsFolder: true, UserData: { Key: 's' } };
        const next = { Id: 'e3', Type: 'Episode', ParentIndexNumber: 1, IndexNumber: 3, UserData: { PlaybackPositionTicks: 900, Key: 'e' } };
        show(show_, 'desktop', { playTarget: next, canShuffle: true });
        fireEvent.click(screen.getByRole('button', { name: 'ButtonResume S1 · E3' }));
        expect(mocks.play).toHaveBeenCalledWith({ items: [ next ], startPositionTicks: 900 });
        fireEvent.click(screen.getByRole('button', { name: 'Shuffle' }));
        expect(mocks.shuffle).toHaveBeenCalledWith(show_);
    });

    it('puts focus on the first button on TV when there is nothing to play (a person)', () => {
        show({ Id: 'p', Name: 'Someone', Type: 'Person', UserData: { IsFavorite: false, Key: 'p' } }, 'tv');
        expect(screen.queryByRole('button', { name: 'Play' })).not.toBeInTheDocument();
        expect(mocks.focus).toHaveBeenCalledWith(screen.getByRole('button', { name: 'AddToFavorites' }));
    });
});
