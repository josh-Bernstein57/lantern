import { describe, expect, it } from 'vitest';

import { getPersonFacts, withoutListedShows, yearsBetween } from './person';

describe('yearsBetween', () => {
    it('counts a year only once the birthday has passed', () => {
        expect(yearsBetween(new Date('1882-10-17T00:00:00Z'), new Date('1956-08-16T00:00:00Z'))).toBe(73);
        expect(yearsBetween(new Date('1882-10-17T00:00:00Z'), new Date('1956-10-17T00:00:00Z'))).toBe(74);
    });
});

describe('getPersonFacts', () => {
    it('gives the age at death for someone who has died', () => {
        const facts = getPersonFacts({
            PremiereDate: '1882-10-17T00:00:00.0000000Z',
            EndDate: '1956-08-16T00:00:00.0000000Z',
            ProductionLocations: [ 'Lugos, Hungary' ]
        });
        expect(facts.age).toBe(73);
        expect(facts.birthPlace).toBe('Lugos, Hungary');
        expect(facts.died?.toISOString()).toBe('1956-08-16T00:00:00.000Z');
    });

    it('gives the age now for someone living, and nothing without a birth date', () => {
        expect(getPersonFacts({ PremiereDate: '1990-06-01T00:00:00Z' }, new Date('2026-12-18T00:00:00Z')).age).toBe(36);
        expect(getPersonFacts({ PremiereDate: 'not a date' })).toEqual({ born: undefined, died: undefined, age: undefined, birthPlace: undefined });
    });
});

describe('withoutListedShows', () => {
    it('drops episodes of shows already listed, keeping guest spots elsewhere', () => {
        const episodes = [ { Id: 'e1', SeriesId: 'show' }, { Id: 'e2', SeriesId: 'other' }, { Id: 'e3' } ];
        expect(withoutListedShows(episodes, [ { Id: 'show' } ])?.map(episode => episode.Id)).toEqual([ 'e2', 'e3' ]);
        expect(withoutListedShows(undefined, [])).toBeUndefined();
    });
});
