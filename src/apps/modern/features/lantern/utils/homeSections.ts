import { DEFAULT_SECTIONS, HomeSectionType } from 'constants/homeSectionType';

/** The rows Lantern's Home can show, in the user's order. */
export type LanternSection =
    | 'libraries'
    | 'resume'
    | 'resumeaudio'
    | 'resumebook'
    | 'nextup'
    | 'mylist'
    | 'latest'
    | 'livetv'
    | 'activerecordings';

/** Same as the legacy home screen: ten slots, set in Settings → Home. */
const SECTION_SLOTS = 10;

const toLanternSection = (section: string): LanternSection | undefined => {
    switch (section) {
        case HomeSectionType.SmallLibraryTiles:
        case HomeSectionType.LibraryButtons:
        case 'folders':
            return 'libraries';
        case HomeSectionType.Resume:
            return 'resume';
        case HomeSectionType.ResumeAudio:
            return 'resumeaudio';
        case HomeSectionType.ResumeBook:
            return 'resumebook';
        case HomeSectionType.NextUp:
            return 'nextup';
        case HomeSectionType.LatestMedia:
            return 'latest';
        case HomeSectionType.LiveTv:
            return 'livetv';
        case HomeSectionType.ActiveRecordings:
            return 'activerecordings';
        default:
            return undefined;
    }
};

/**
 * Turns the user's saved home sections (`homesection0`–`homesection9`) into Lantern rows, keeping their order and
 * dropping empty slots and repeats. "My List" (favourites) isn't one of the server's section types, so it goes
 * straight after the rows people pick up from (Continue watching, Next up), where streaming apps keep it.
 */
export function getLanternSections(getSaved: (slot: number) => string | null | undefined): LanternSection[] {
    const sections: LanternSection[] = [];

    for (let slot = 0; slot < SECTION_SLOTS; slot++) {
        const section = toLanternSection(getSaved(slot) || DEFAULT_SECTIONS[slot] || '');
        if (section && !sections.includes(section)) sections.push(section);
    }

    const pickUpRows: LanternSection[] = [ 'resume', 'nextup' ];
    let insertAt = 0;
    sections.forEach((section, index) => {
        if (pickUpRows.includes(section)) insertAt = index + 1;
    });
    sections.splice(insertAt, 0, 'mylist');

    return sections;
}
