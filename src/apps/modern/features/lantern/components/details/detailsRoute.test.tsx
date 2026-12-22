import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
    lantern: true,
    query: { data: undefined as object | undefined, isPending: false, isError: false },
    requestedId: undefined as string | undefined
}));

vi.mock('components/layoutManager', () => ({
    default: { get lantern() { return state.lantern; } }
}));
vi.mock('hooks/useApi', () => ({ useApi: () => ({ user: { ServerId: 'here' } }) }));
vi.mock('hooks/useItem', () => ({
    useItem: (id?: string) => {
        state.requestedId = id;
        return state.query;
    }
}));
vi.mock('components/viewManager/ViewManagerPage', () => ({ default: () => <p>existing page</p> }));
vi.mock('components/Page', () => ({ default: () => <p>loading</p> }));
vi.mock('./BookDetails', () => ({ default: () => <p>BookDetails</p> }));
vi.mock('./CollectionDetails', () => ({ default: () => <p>CollectionDetails</p> }));
vi.mock('./PhotoDetails', () => ({ default: () => <p>PhotoDetails</p> }));
vi.mock('./PlaylistDetails', () => ({ default: () => <p>PlaylistDetails</p> }));
vi.mock('./SeriesTimerDetails', () => ({ default: () => <p>SeriesTimerDetails</p> }));
vi.mock('./LiveTvDetails', () => ({ ['ChannelDetails']: () => <p>ChannelDetails</p>, ['ProgramDetails']: () => <p>ProgramDetails</p> }));
vi.mock('./PersonDetails', () => ({
    default: ({ item }: { item: { Name: string } }) => <p>lantern person page: {item.Name}</p>
}));
vi.mock('./MusicDetails', () => ({
    default: ({ item }: { item: { Name: string } }) => <p>lantern music page: {item.Name}</p>
}));
vi.mock('./ShowDetails', () => ({
    default: ({ item }: { item: { Name: string } }) => <p>lantern show page: {item.Name}</p>
}));
vi.mock('./LanternDetails', () => ({
    default: ({ item }: { item: { Name: string } }) => <p>lantern page: {item.Name}</p>
}));

// The route sits in the app's routes folder, which is bundled whole, so its test lives here
import Details from 'apps/modern/routes/details';

const open = (search: string) => render(
    <MemoryRouter initialEntries={[ `/details${search}` ]}><Details /></MemoryRouter>
);

describe('details route', () => {
    beforeEach(() => {
        state.lantern = true;
        state.query = { data: undefined, isPending: false, isError: false };
        state.requestedId = undefined;
    });

    it('keeps the existing page when the Lantern interface is off, without fetching', () => {
        state.lantern = false;
        open('?id=1');
        expect(screen.getByText('existing page')).toBeInTheDocument();
        expect(state.requestedId).toBeUndefined();
    });

    it('shows Lantern’s page for a film', () => {
        state.query.data = { Id: '1', Name: 'Dracula', Type: 'Movie' };
        open('?id=1');
        expect(screen.getByText('lantern page: Dracula')).toBeInTheDocument();
        expect(state.requestedId).toBe('1');
    });

    it('shows Lantern’s show page for shows and seasons', () => {
        state.query.data = { Id: '2', Name: 'A show', Type: 'Series' };
        open('?id=2');
        expect(screen.getByText('lantern show page: A show')).toBeInTheDocument();
    });

    it('shows Lantern’s music page for albums and artists', () => {
        state.query.data = { Id: '3', Name: 'An album', Type: 'MusicAlbum' };
        open('?id=3');
        expect(screen.getByText('lantern music page: An album')).toBeInTheDocument();
    });

    it('shows Lantern’s person page for people', () => {
        state.query.data = { Id: '4', Name: 'Someone', Type: 'Person' };
        open('?id=4');
        expect(screen.getByText('lantern person page: Someone')).toBeInTheDocument();
    });

    it.each([
        [ 'BoxSet', 'CollectionDetails' ], [ 'Playlist', 'PlaylistDetails' ], [ 'Book', 'BookDetails' ], [ 'Photo', 'PhotoDetails' ],
        [ 'Program', 'ProgramDetails' ], [ 'TvChannel', 'ChannelDetails' ]
    ])('has a page for a %s', (Type, page) => {
        state.query.data = { Id: '6', Name: 'Something', Type };
        open('?id=6');
        expect(screen.getByText(page)).toBeInTheDocument();
    });

    it('opens a series recording by its own address', () => {
        open('?seriesTimerId=7');
        expect(screen.getByText('SeriesTimerDetails')).toBeInTheDocument();
    });

    it('keeps the existing page for kinds Lantern has no page for yet', () => {
        state.query.data = { Id: '5', Name: 'A genre', Type: 'MusicGenre' };
        open('?id=5');
        expect(screen.getByText('existing page')).toBeInTheDocument();
    });

    it('keeps the existing page for items on another server, and when the item fails to load', () => {
        open('?id=1&serverId=elsewhere');
        expect(screen.getByText('existing page')).toBeInTheDocument();
        expect(state.requestedId).toBeUndefined();

        state.query.isError = true;
        open('?id=1&serverId=here');
        expect(screen.getAllByText('existing page')).toHaveLength(2);
    });

    it('holds an empty page while the item loads', () => {
        state.query.isPending = true;
        open('?id=1');
        expect(screen.getByText('loading')).toBeInTheDocument();
    });
});
