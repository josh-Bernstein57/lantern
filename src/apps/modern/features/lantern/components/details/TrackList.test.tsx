import { fireEvent, screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations, renderUi } from 'components/ui/testUtils';

const mocks = vi.hoisted(() => ({ play: vi.fn(() => Promise.resolve()), menu: vi.fn(() => Promise.resolve({})) }));

vi.mock('lib/globalize', () => ({ default: { translate: (key: string, value?: unknown) => (value === undefined ? key : `${key} ${value}`) } }));
vi.mock('hooks/useApi', () => ({ useApi: () => ({ user: { Id: 'u' } }) }));
vi.mock('components/router/appRouter', () => ({ appRouter: { getRouteUrl: () => '#/album' } }));
vi.mock('components/itemContextMenu', () => ({ default: { show: mocks.menu } }));
vi.mock('components/playback/playbackmanager', () => ({ playbackManager: { play: mocks.play } }));
vi.mock('scripts/datetime', () => ({ getDisplayRunningTime: () => '3:05' }));
vi.mock('../Billboard', () => ({ ['PAGE_GUTTER']: { desktop: '48px', mobile: '16px', tv: '64px' } }));

import TrackList from './TrackList';

const album = { Id: 'a', Name: 'Album', AlbumArtist: 'Band' };
const tracks = [
    { Id: 't1', Name: 'Opener', IndexNumber: 1, ParentIndexNumber: 1, RunTimeTicks: 1 },
    { Id: 't2', Name: 'Duet', IndexNumber: 2, ParentIndexNumber: 1, Artists: [ 'Band', 'Guest' ] },
    { Id: 't3', Name: 'Closer', IndexNumber: 1, ParentIndexNumber: 2 }
];

describe('TrackList', () => {
    it('plays the album from the track picked', () => {
        renderUi(<TrackList album={album} tracks={tracks} onChanged={vi.fn()} />);
        fireEvent.click(screen.getByRole('button', { name: 'Play, Closer' }));
        expect(mocks.play).toHaveBeenCalledWith({ items: tracks, startIndex: 2 });
    });

    it('heads each disc of a multi-disc album, and names a track’s guests', async () => {
        const { container } = renderUi(<TrackList album={album} tracks={tracks} onChanged={vi.fn()} />);
        expect(screen.getAllByRole('heading').map(heading => heading.textContent)).toEqual([ 'ValueDiscNumber 1', 'ValueDiscNumber 2' ]);
        expect(screen.getByRole('button', { name: 'Play, Duet, Band, Guest' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Play, Opener' })).toHaveTextContent('3:05');
        await expectNoAxeViolations(container);
    });

    it('opens a track’s menu, and refreshes after a change', async () => {
        mocks.menu.mockResolvedValueOnce({ updated: true });
        const onChanged = vi.fn();
        renderUi(<TrackList album={album} tracks={tracks} onChanged={onChanged} />);
        fireEvent.click(screen.getByRole('button', { name: 'ButtonMore: Opener' }));
        expect(mocks.menu).toHaveBeenCalledWith(expect.objectContaining({ item: tracks[0], user: { Id: 'u' } }));
        await vi.waitFor(() => expect(onChanged).toHaveBeenCalled());
    });
});
