import FavoriteRounded from '@mui/icons-material/FavoriteRounded';
import HomeRounded from '@mui/icons-material/HomeRounded';
import MovieRounded from '@mui/icons-material/MovieRounded';
import SearchRounded from '@mui/icons-material/SearchRounded';
import SettingsRounded from '@mui/icons-material/SettingsRounded';
import TvRounded from '@mui/icons-material/TvRounded';
import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations, renderUi } from '../testUtils';
import AppShell, { type NavItem } from './AppShell';

vi.mock('lib/globalize', () => ({
    default: {
        translate: (key: string) => key
    }
}));

const items: NavItem[] = [
    { id: 'home', label: 'Home', icon: <HomeRounded />, href: '#/home' },
    { id: 'search', label: 'Search', icon: <SearchRounded />, href: '#/search' },
    { id: 'movies', label: 'Movies', icon: <MovieRounded />, href: '#/movies' },
    { id: 'shows', label: 'Shows', icon: <TvRounded />, href: '#/tv' },
    { id: 'favorites', label: 'Favorites', icon: <FavoriteRounded />, href: '#/favorites' },
    { id: 'music', label: 'Music', icon: <MovieRounded />, href: '#/music' }
];
const settings: NavItem[] = [ { id: 'settings', label: 'Settings', icon: <SettingsRounded />, href: '#/mypreferencesmenu' } ];

const shell = () => (
    <AppShell items={items} secondaryItems={settings} selectedId='movies' topBar={<button>Profile</button>}>
        <button>First card</button>
    </AppShell>
);

const nav = () => screen.getByRole('navigation', { name: 'HeaderNavigation' });
const navLink = (name: string) => within(nav()).getByRole('link', { name });

describe('AppShell', () => {
    it('marks the current page in the top bar on desktop', () => {
        renderUi(shell());
        expect(navLink('Movies')).toHaveAttribute('aria-current', 'page');
        expect(navLink('Home')).not.toHaveAttribute('aria-current');
        expect(screen.getByRole('main')).toHaveTextContent('First card');
        expect(screen.getByRole('button', { name: 'Profile' })).toBeInTheDocument();
    });

    it('puts secondary items beside the top bar actions on desktop', () => {
        renderUi(shell());
        expect(within(nav()).queryByRole('link', { name: 'Settings' })).not.toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute('href', '#/mypreferencesmenu');
    });

    it('moves between the top bar links with the arrow keys', () => {
        renderUi(shell());
        navLink('Movies').focus();
        fireEvent.keyDown(navLink('Movies'), { key: 'ArrowRight' });
        expect(navLink('Shows')).toHaveFocus();
        expect(navLink('Movies')).toHaveAttribute('tabindex', '-1');
    });

    it('folds the links into a Browse menu on narrower desktop windows', async () => {
        const user = userEvent.setup();
        vi.stubGlobal('matchMedia', (query: string) => ({
            matches: query.includes('max-width'),
            media: query,
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            addListener: vi.fn(),
            removeListener: vi.fn(),
            onchange: null,
            dispatchEvent: vi.fn()
        }));
        renderUi(shell());
        // The menu button shows the current page
        const browse = within(nav()).getByRole('button', { name: 'Movies' });
        await user.click(browse);
        const menuItem = screen.getByRole('menuitem', { name: 'Shows' });
        expect(menuItem).toHaveAttribute('href', '#/tv');
        expect(screen.getByRole('menuitem', { name: 'Movies' })).toHaveAttribute('aria-current', 'page');
        vi.unstubAllGlobals();
    });

    it('uses bottom navigation with at most five items on mobile', () => {
        renderUi(shell(), 'mobile');
        const links = within(nav()).getAllByRole('link');
        expect(links.map(l => l.textContent)).toEqual([ 'Home', 'Search', 'Movies', 'Shows', 'Favorites' ]);
        expect(navLink('Movies')).toHaveAttribute('aria-current', 'page');
        expect(within(nav()).queryByRole('link', { name: 'Settings' })).not.toBeInTheDocument();
    });

    it('has a focus-expanding rail and no top bar on TV', () => {
        renderUi(shell(), 'tv');
        expect(screen.queryByRole('button', { name: 'Profile' })).not.toBeInTheDocument();
        // Labels stay available to screen readers while the rail is collapsed
        expect(navLink('Home')).toBeInTheDocument();
    });

    it('always enters the TV rail at the current page (Left from the page)', () => {
        renderUi(shell(), 'tv');
        screen.getByRole('button', { name: 'First card' }).focus();
        // The app's spatial navigation focuses the nearest rail item...
        navLink('Home').focus();
        // ...and the rail moves focus to the current page
        expect(navLink('Movies')).toHaveFocus();
        fireEvent.keyDown(navLink('Movies'), { key: 'ArrowUp' });
        expect(navLink('Search')).toHaveFocus();
        // Right goes back to the card you came from
        expect(fireEvent.keyDown(navLink('Search'), { key: 'ArrowRight' })).toBe(false);
        expect(screen.getByRole('button', { name: 'First card' })).toHaveFocus();
    });

    it.each([ 'desktop', 'mobile', 'tv' ] as const)('has no accessibility violations (%s)', async (layout) => {
        const { container } = renderUi(shell(), layout);
        await expectNoAxeViolations(container);
    });
});
