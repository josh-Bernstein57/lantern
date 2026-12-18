import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';

const parse = (value?: string | null) => {
    if (!value) return undefined;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? undefined : date;
};

/** Whole years from one date to another, as a birthday counts them. */
export function yearsBetween(from: Date, to: Date) {
    let years = to.getUTCFullYear() - from.getUTCFullYear();
    const beforeBirthday = to.getUTCMonth() < from.getUTCMonth()
        || (to.getUTCMonth() === from.getUTCMonth() && to.getUTCDate() < from.getUTCDate());
    if (beforeBirthday) years -= 1;
    return years;
}

export interface PersonFacts {
    born?: Date;
    died?: Date;
    /** Their age now, or when they died. */
    age?: number;
    birthPlace?: string;
}

/** When and where a person was born, when they died, and how old they are or were. Dates are kept in UTC. */
export function getPersonFacts(person: BaseItemDto, now = new Date()): PersonFacts {
    const born = parse(person.PremiereDate);
    const died = parse(person.EndDate);
    return {
        born,
        died,
        age: born ? yearsBetween(born, died ?? now) : undefined,
        birthPlace: person.ProductionLocations?.[0] ?? undefined
    };
}

/** Guest appearances: episodes, less those of shows already listed. */
export function withoutListedShows(episodes: BaseItemDto[] | undefined, shows: BaseItemDto[] | undefined) {
    // Someone in a show's credits is in each of its episodes too: list only episodes of shows not already listed
    const showIds = new Set((shows ?? []).map(show => show.Id));
    return episodes?.filter(episode => !episode.SeriesId || !showIds.has(episode.SeriesId));
}
