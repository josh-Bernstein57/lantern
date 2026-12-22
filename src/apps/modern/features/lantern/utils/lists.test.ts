import { describe, expect, it, vi } from 'vitest';

vi.mock('lib/jellyfin-apiclient', () => ({ ServerConnections: {} }));

import { mergeProfiles } from '../session/profiles';
import { groupCollection, withBorrowedBackdrop } from './collection';
import { getItemsParams, parseListRequest } from './listRequest';
import { getNextStart, joinPages } from './pages';
import { fromProgram, groupSchedule } from './schedule';

const parse = (query: string) => parseListRequest(new URLSearchParams(query));

describe('parseListRequest', () => {
    it('reads the existing links', () => {
        expect(parse('type=nextup')).toMatchObject({ source: 'nextup' });
        expect(parse('type=Recordings')).toEqual({ source: 'recordings' });
        expect(parse('type=Programs&IsMovie=true&IsAiring=true')).toMatchObject({ source: 'airing' });
        expect(parse('type=tag&tag=space')).toMatchObject({ source: 'items', tag: 'space' });
        expect(parse('type=Person&IsFavorite=true')).toMatchObject({ source: 'people', isFavorite: true });
        expect(parse('genreId=g&parentId=p')).toMatchObject({ source: 'items', subjectId: 'g', parentId: 'p' });
    });
});

describe('getItemsParams', () => {
    it('shows what is directly in a folder, and everything of a genre', () => {
        expect(getItemsParams(parse('parentId=f'), { Id: 'f', Type: 'Folder' })).toMatchObject({ parentId: 'f', recursive: false });
        expect(getItemsParams(parse('genreId=g&parentId=p'), { Id: 'g', Type: 'Genre' })).toMatchObject({ genreIds: [ 'g' ], parentId: 'p', recursive: true });
    });
});

describe('pages', () => {
    const first = { Items: [ { Id: 'a' }, { Id: 'b' } ], TotalRecordCount: 4 };
    it('join without repeating anything, and end', () => {
        expect(joinPages([ first, { Items: [ { Id: 'b' }, { Id: 'c' } ] } ]).map(item => item.Id)).toEqual([ 'a', 'b', 'c' ]);
        expect(getNextStart(first, [ first ])).toBe(2);
        expect(getNextStart({ Items: [], TotalRecordCount: 4 }, [ first ])).toBeUndefined();
    });
});

describe('collections', () => {
    const items = [ { Id: 's', Type: 'Series' as const }, { Id: 'm', Type: 'Movie' as const, BackdropImageTags: [ 't' ] }, { Id: 'x', Type: 'Photo' as const } ];
    it('are grouped by kind, films first, with nothing left out', () => {
        expect(groupCollection(items).map(group => group.items[0].Id)).toEqual([ 'm', 's', 'x' ]);
    });
    it('borrow a backdrop when they have none', () => {
        expect(withBorrowedBackdrop({ Id: 'c' }, items).ParentBackdropItemId).toBe('m');
        expect(withBorrowedBackdrop({ Id: 'c', BackdropImageTags: [ 'own' ] }, items).ParentBackdropItemId).toBeUndefined();
    });
});

describe('groupSchedule', () => {
    it('sorts by time and splits by day', () => {
        const program = (Id: string, date: Date) => fromProgram({ Id, StartDate: date.toISOString() });
        const days = groupSchedule([
            program('c', new Date(2026, 2, 5, 1)), program('b', new Date(2026, 2, 4, 23)), program('a', new Date(2026, 2, 4, 9))
        ]);
        expect(days.map(day => day.entries.map(entry => entry.id))).toEqual([ [ 'a', 'b' ], [ 'c' ] ]);
    });
});

describe('mergeProfiles', () => {
    it('adds the people saved here that the server hides', () => {
        const saved = [ { id: 'a', name: 'A', token: '1' }, { id: 'z', name: 'Z', token: '2' } ];
        expect(mergeProfiles([ { Id: 'a', Name: 'A' } ], saved).map(user => user.Name)).toEqual([ 'A', 'Z' ]);
    });
});
