import { DEFAULT_SECTIONS, HomeSectionType } from 'constants/homeSectionType';

/** The rows Lantern's Home can show, in the user's order. */
export type LanternSection =
    | 'libraries'
    | 'watch'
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
 * dropping empty slots and repeats. With `isJoined`, Continue watching and Next up become one row, where the first of
 * them was. "My List" isn't one of the server's section types, so it goes
 * straight after the rows people pick up from (Continue watching, Next up), where streaming apps keep it.
 */
export function getLanternSections(getSaved: (slot: number) => string | null | undefined, isJoined = false): LanternSection[] {
    let sections: LanternSection[] = [];

    for (let slot = 0; slot < SECTION_SLOTS; slot++) {
        const section = toLanternSection(getSaved(slot) || DEFAULT_SECTIONS[slot] || '');
        if (section && !sections.includes(section)) sections.push(section);
    }

    if (isJoined && sections.includes('resume') && sections.includes('nextup')) {
        const first = sections.find(section => section === 'resume' || section === 'nextup');
        sections = sections
            .filter(section => section === first || (section !== 'resume' && section !== 'nextup'))
            .map(section => (section === first ? 'watch' : section));
    }

    const pickUpRows: LanternSection[] = [ 'watch', 'resume', 'nextup' ];
    let insertAt = 0;
    sections.forEach((section, index) => {
        if (pickUpRows.includes(section)) insertAt = index + 1;
    });
    sections.splice(insertAt, 0, 'mylist');

    return sections;
}
