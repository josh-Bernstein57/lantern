import AlbumRounded from '@mui/icons-material/AlbumRounded';
import FavoriteRounded from '@mui/icons-material/FavoriteRounded';
import HomeRounded from '@mui/icons-material/HomeRounded';
import MovieRounded from '@mui/icons-material/MovieRounded';
import SearchRounded from '@mui/icons-material/SearchRounded';
import SettingsRounded from '@mui/icons-material/SettingsRounded';
import TvRounded from '@mui/icons-material/TvRounded';
import React from 'react';

import type { NavItem } from 'components/ui/AppShell/AppShell';
import type { CardShape } from 'components/ui/MediaCard/cardSizes';

/** Made-up titles for stories. */
export const TITLES = [
    'Northern Lights', 'Paper Harbour', 'The Quiet Orchard', 'Glass Mountain', 'Last Train to Arden', 'Saltwater',
    'Ember & Ash', 'Little Comet', 'The Long Field', 'Copper Sky', 'Night Ferry', 'Winter Garden'
];

const SIZE: Record<CardShape, [number, number]> = {
    portrait: [ 300, 450 ],
    landscape: [ 480, 270 ],
    square: [ 300, 300 ],
    circle: [ 300, 300 ]
};

/** Placeholder artwork: a gradient with the title, as an inline SVG, so stories work offline. */
export function art(index: number, shape: CardShape = 'portrait', hueShift = 0): string {
    const [ width, height ] = SIZE[shape];
    const hue = (index * 47 + hueShift) % 360;
    const title = TITLES[index % TITLES.length].replace('&', '&amp;');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">`
        + '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">'
        + `<stop offset="0" stop-color="hsl(${hue},55%,42%)"/><stop offset="1" stop-color="hsl(${(hue + 60) % 360},60%,16%)"/>`
        + '</linearGradient></defs>'
        + `<rect width="${width}" height="${height}" fill="url(#g)"/>`
        + `<text x="50%" y="82%" text-anchor="middle" font-family="Noto Sans, sans-serif" font-size="${width / 12}" `
        + `font-weight="700" fill="rgba(255,255,255,0.9)">${title}</text></svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** A real blurhash, so the placeholder can be seen while artwork "loads". */
export const BLURHASH = 'LEHV6nWB2yk8pyo0adR*.7kCMdnj';

export const NAV_ITEMS: NavItem[] = [
    { id: 'home', label: 'Home', icon: <HomeRounded />, href: '#home' },
    { id: 'search', label: 'Search', icon: <SearchRounded />, href: '#search' },
    { id: 'movies', label: 'Movies', icon: <MovieRounded />, href: '#movies' },
    { id: 'shows', label: 'Shows', icon: <TvRounded />, href: '#shows' },
    { id: 'music', label: 'Music', icon: <AlbumRounded />, href: '#music' },
    { id: 'favorites', label: 'Favourites', icon: <FavoriteRounded />, href: '#favorites' }
];

export const SECONDARY_NAV_ITEMS: NavItem[] = [
    { id: 'settings', label: 'Settings', icon: <SettingsRounded />, href: '#settings' }
];

export const MOBILE_NAV_ITEMS = NAV_ITEMS.filter(item => [ 'home', 'search', 'movies', 'shows', 'favorites' ].includes(item.id));

/** Story globals for each layout: the layout class and a matching viewport. */
export const LAYOUT_GLOBALS = {
    desktop: { layout: 'desktop', viewport: { value: 'responsive' } },
    mobile: { layout: 'mobile', viewport: { value: 'mobile' } },
    tv: { layout: 'tv', viewport: { value: 'tv' } }
} as const;
