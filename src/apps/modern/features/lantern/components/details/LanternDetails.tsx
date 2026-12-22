import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import type { UserItemDataDto } from '@jellyfin/sdk/lib/generated-client/models/user-item-data-dto';
import Box from '@mui/material/Box';
import React, { type FC, useCallback, useEffect, useMemo, useState } from 'react';

import { clearBackdrop } from 'components/backdrop/backdrop';
import itemHelper from 'components/itemHelper';
import Page from 'components/Page';
import { playbackManager } from 'components/playback/playbackmanager';
import { useLayoutMode } from 'components/ui';
import globalize from 'lib/globalize';

import { useExtras, useRefreshDetails, useSeasonEpisodes, useSimilarItems } from '../../hooks/useDetailsQueries';
import { getCredits, getDefaultChoice, getMediaBadges, getTracks, type TrackChoice } from '../../utils/details';
import { guardSpoilers } from '../../utils/spoilers';
import ItemRow from '../ItemRow';
import DetailsActions from './DetailsActions';
import DetailsHero from './DetailsHero';
import DetailsInfo from './DetailsInfo';
import PeopleRow from './PeopleRow';
import RecordButtons from './RecordButtons';
import TrackPicker, { type TrackOption } from './TrackPicker';

/** Version, audio and subtitle choices under the buttons, for videos that offer them. */
const TrackPickers: FC<{
    item: BaseItemDto;
    choice: TrackChoice;
    onChange: (choice: TrackChoice) => void;
}> = ({ item, choice, onChange }) => {
    const sources = useMemo(() => item.MediaSources ?? [], [ item ]);
    const source = sources.find(entry => entry.Id === choice.mediaSourceId) ?? sources[0];
    const audio = getTracks(source, 'Audio');
    const subtitles = getTracks(source, 'Subtitle');

    const versions: TrackOption[] = sources.map(entry => ({ id: entry.Id ?? '', name: entry.Name ?? '' }));
    const audioOptions: TrackOption[] = audio.map(track => ({ id: String(track.Index), name: track.DisplayTitle ?? '' }));
    const subtitleOptions: TrackOption[] = [
        { id: '-1', name: globalize.translate('Off') },
        ...subtitles.map(track => ({ id: String(track.Index), name: track.DisplayTitle ?? '' }))
    ];

    const onVersion = useCallback((id: string) => {
        // Each version has its own tracks: start from its defaults
        onChange(getDefaultChoice(sources.find(entry => entry.Id === id)));
    }, [ onChange, sources ]);
    const onAudio = useCallback((id: string) => onChange({ ...choice, audioStreamIndex: Number(id) }), [ choice, onChange ]);
    const onSubtitles = useCallback((id: string) => onChange({ ...choice, subtitleStreamIndex: Number(id) }), [ choice, onChange ]);

    if (versions.length < 2 && audio.length < 2 && !subtitles.length) return null;

    return (
        <Box
            role='group'
            aria-label={globalize.translate('TitlePlayback')}
            // No negative margin to line the text up: on TV, Left from Play would then land here, not in the side menu
            sx={{ display: 'flex', flexWrap: 'wrap', mt: '12px', '&& > *': { mr: '8px' } }}
        >
            {versions.length > 1 && (
                <TrackPicker label={globalize.translate('LabelVersion')} options={versions} value={choice.mediaSourceId ?? ''} onChange={onVersion} />
            )}
            {audio.length > 1 && (
                <TrackPicker label={globalize.translate('Audio')} options={audioOptions} value={String(choice.audioStreamIndex)} onChange={onAudio} />
            )}
            {subtitles.length > 0 && (
                <TrackPicker
                    label={globalize.translate('Subtitles')}
                    options={subtitleOptions}
                    value={String(choice.subtitleStreamIndex ?? -1)}
                    onChange={onSubtitles}
                />
            )}
        </Box>
    );
};

/**
 * Lantern's page for a film, episode or other video: the artwork and buttons, the synopsis and credits, then the
 * season's other episodes, the cast, extras and more like it. Always dark, like a cinema, whatever the app's scheme.
 */
const LanternDetails: FC<{ item: BaseItemDto }> = ({ item: loadedItem }) => {
    const layout = useLayoutMode();
    const refresh = useRefreshDetails();

    // A change made with the buttons shows at once, until the item has been refetched
    const [ changed, setChanged ] = useState<{ item: BaseItemDto; userData: UserItemDataDto }>();
    const item = useMemo(() => (
        guardSpoilers(changed?.item === loadedItem ? { ...loadedItem, UserData: changed.userData } : loadedItem)
    ), [ changed, loadedItem ]);
    const onUserDataChange = useCallback((userData: UserItemDataDto | undefined) => {
        setChanged(userData ? { item: loadedItem, userData } : undefined);
    }, [ loadedItem ]);

    const sources = item.MediaSources ?? [];
    const canChoose = sources.length > 0
        && itemHelper.supportsMediaSourceSelection(item)
        && playbackManager.getSupportedCommands().includes('PlayMediaSource')
        && playbackManager.canPlay(item);
    const [ choice, setChoice ] = useState<TrackChoice>(() => getDefaultChoice(sources[0]));
    const source = sources.find(entry => entry.Id === choice.mediaSourceId) ?? sources[0];
    const badges = useMemo(() => getMediaBadges(source, choice.audioStreamIndex), [ choice, source ]);

    const { data: episodes } = useSeasonEpisodes(item);
    const { data: similar } = useSimilarItems(item);
    const { data: extras } = useExtras(item);
    const credits = getCredits(item);
    const context = item.Type === 'Episode' ? 'tvshows' : 'movies';

    useEffect(() => {
        clearBackdrop(true);
        window.scrollTo(0, 0);
    }, []);

    return (
        <Page id='lanternDetailsPage' className='lanternDetailsPage' title={item.Name ?? undefined}>
            <Box
                data-theme='dark'
                // Up and Down stay on the page (the remote would otherwise jump to the side menu across the gap
                // above the synopsis); Left still reaches the menu
                className='focuscontainer-y'
                sx={{ bgcolor: 'background.default', color: 'text.primary', minHeight: '100vh', pb: '48px' }}
            >
                <DetailsHero item={item} badges={badges}>
                    <DetailsActions
                        item={item}
                        choice={canChoose ? choice : undefined}
                        onUserDataChange={onUserDataChange}
                        onChanged={refresh}
                    >
                        {/* A recording in progress can be stopped */}
                        {item.TimerId && item.Status === 'InProgress' && <RecordButtons item={item} onChanged={refresh} />}
                    </DetailsActions>
                    {canChoose && <TrackPickers item={item} choice={choice} onChange={setChoice} />}
                </DetailsHero>

                <DetailsInfo item={item} />

                {item.Type === 'Episode' && (
                    <ItemRow
                        title={item.SeasonName ? globalize.translate('MoreFromValue', item.SeasonName) : globalize.translate('Episodes')}
                        items={episodes}
                        shape='landscape'
                        preferEpisodeImage
                        isInShow
                        context={context}
                        onChanged={refresh}
                    />
                )}
                <PeopleRow title={globalize.translate('LanternCast')} people={credits.cast} item={item} />
                <PeopleRow title={globalize.translate('HeaderGuestCast')} people={credits.guestStars} item={item} />
                <ItemRow title={globalize.translate('Extras')} items={extras} shape='landscape' context={context} onChanged={refresh} />
                <ItemRow title={globalize.translate('HeaderMoreLikeThis')} items={similar} shape='portrait' context={context} onChanged={refresh} />
                {layout === 'tv' && <Box sx={{ height: '10vh' }} />}
            </Box>
        </Page>
    );
};

export default LanternDetails;
