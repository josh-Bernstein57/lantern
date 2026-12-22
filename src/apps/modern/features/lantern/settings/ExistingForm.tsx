import Box from '@mui/material/Box';
import React, { type FC, useEffect, useRef } from 'react';

import HomeScreenSettings from 'components/homeScreenSettings/homeScreenSettings';
import Page from 'components/Page';
import PlaybackSettings from 'components/playbackSettings/playbackSettings';
import SubtitleSettings from 'components/subtitlesettings/subtitlesettings';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import { ServerConnections } from 'lib/jellyfin-apiclient';
import * as userSettings from 'scripts/settings/userSettings';

import 'components/listview/listview.scss';

import { startAutoSave } from './autoSave';

const FORMS = {
    home: { Form: HomeScreenSettings, id: 'homeScreenPreferencesPage', titleKey: 'Home' },
    playback: { Form: PlaybackSettings, id: 'languagePreferencesPage', titleKey: 'TitlePlayback' },
    subtitles: { Form: SubtitleSettings, id: 'subtitlePreferencesPage', titleKey: 'Subtitles' }
} as const;

interface ExistingFormProps {
    name: keyof typeof FORMS;
    userId: string;
}

/** One of the existing settings forms, with every option they have, saving by itself instead of with a button. */
const ExistingForm: FC<ExistingFormProps> = ({ name, userId }) => {
    const elementRef = useRef<HTMLDivElement>(null);
    const { user } = useApi();
    const { Form, id, titleKey } = FORMS[name];
    const isOwn = userId === user?.Id;

    useEffect(() => {
        const element = elementRef.current;
        const apiClient = ServerConnections.currentApiClient();
        if (!element || !apiClient) return;
        const form = new Form({
            serverId: apiClient.serverId(),
            userId,
            element,
            userSettings: isOwn ? userSettings : new userSettings.UserSettings(),
            enableSaveButton: false,
            enableSaveConfirmation: true,
            autoFocus: false
        });
        const stop = startAutoSave(element, () => form.submit());
        // Not destroyed: that drops its options, which a save started by `stop` still needs
        return stop;
    }, [ Form, isOwn, userId ]);

    return (
        <Page id={id} className='libraryPage userPreferencesPage' title={globalize.translate(titleKey)}>
            {/* Home and Subtitles open with their own name again */}
            <Box ref={elementRef} sx={name === 'playback' ? undefined : { '& form > .verticalSection:first-of-type > .sectionTitle:first-of-type': { display: 'none' } }} />
        </Page>
    );
};

export default ExistingForm;
