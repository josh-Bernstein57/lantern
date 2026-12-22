import { describe, expect, it } from 'vitest';

import { getLanternSections } from './homeSections';

const saved = (sections: Record<number, string>) => (slot: number) => sections[slot];

describe('getLanternSections', () => {
    it('uses the server defaults when nothing is saved, with My List after Next up', () => {
        expect(getLanternSections(() => undefined)).toEqual([
            'libraries', 'resume', 'resumeaudio', 'resumebook', 'livetv', 'nextup', 'mylist', 'latest'
        ]);
    });

    it('keeps the user\'s order and drops slots set to none', () => {
        const sections = getLanternSections(saved({
            0: 'nextup', 1: 'latestmedia', 2: 'resume', 3: 'none', 4: 'none', 5: 'none', 6: 'none',
            7: 'none', 8: 'none', 9: 'none'
        }));
        expect(sections).toEqual([ 'nextup', 'latest', 'resume', 'mylist' ]);
    });

    it('joins the pick-up rows where the first of them was', () => {
        expect(getLanternSections(saved({
            0: 'latestmedia', 1: 'nextup', 2: 'livetv', 3: 'resume', 4: 'none', 5: 'none', 6: 'none', 7: 'none', 8: 'none', 9: 'none'
        }), true)).toEqual([ 'latest', 'watch', 'mylist', 'livetv' ]);
        expect(getLanternSections(saved({
            0: 'resume', 1: 'latestmedia', 2: 'none', 3: 'none', 4: 'none', 5: 'none', 6: 'none', 7: 'none', 8: 'none', 9: 'none'
        }), true)).toEqual([ 'resume', 'mylist', 'latest' ]);
    });

    it('puts My List first when there are no pick-up rows', () => {
        const allNone = Object.fromEntries(Array.from({ length: 10 }, (_, slot) => [ slot, 'none' ]));
        expect(getLanternSections(saved({ ...allNone, 0: 'latestmedia' }))).toEqual([ 'mylist', 'latest' ]);
    });

    it('treats both library section types (and the old "folders") as one Libraries row', () => {
        const sections = getLanternSections(saved({
            0: 'folders', 1: 'librarybuttons', 2: 'smalllibrarytiles', 3: 'none', 4: 'none', 5: 'none',
            6: 'none', 7: 'none', 8: 'none', 9: 'none'
        }));
        expect(sections).toEqual([ 'mylist', 'libraries' ]);
    });
});
