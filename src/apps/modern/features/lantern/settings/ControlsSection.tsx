import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import Stack from '@mui/material/Stack';
import React, { type FC, useState } from 'react';

import Page from 'components/Page';
import { useLayoutMode } from 'components/ui';
import globalize from 'lib/globalize';
import appSettings from 'scripts/settings/appSettings';
import keyboardNavigation from 'scripts/keyboardNavigation';

/** Gamepad and scrolling, kept on this device. */
const ControlsSection: FC = () => {
    const isTv = useLayoutMode() === 'tv';
    const [ isGamepad, setIsGamepad ] = useState(() => Boolean(appSettings.enableGamepad(undefined)));
    const [ isSmoothScroll, setIsSmoothScroll ] = useState(() => Boolean(appSettings.enableSmoothScroll(undefined)));

    return (
        <Page id='controlsPreferencesPage' className='libraryPage userPreferencesPage' title={globalize.translate('Controls')}>
            <Stack spacing={3}>
                {keyboardNavigation.canEnableGamepad() && (
                    <div>
                        <FormControlLabel
                            control={<Checkbox
                                checked={isGamepad}
                                onChange={event => {
                                    setIsGamepad(event.target.checked);
                                    appSettings.enableGamepad(event.target.checked);
                                }}
                            />}
                            label={globalize.translate('LabelEnableGamepad')}
                        />
                        <FormHelperText>{globalize.translate('EnableGamepadHelp')} {globalize.translate('LabelPleaseRestart')}</FormHelperText>
                    </div>
                )}
                {isTv && (
                    <FormControlLabel
                        control={<Checkbox
                            checked={isSmoothScroll}
                            onChange={event => {
                                setIsSmoothScroll(event.target.checked);
                                appSettings.enableSmoothScroll(event.target.checked);
                            }}
                        />}
                        label={globalize.translate('EnableSmoothScroll')}
                    />
                )}
            </Stack>
        </Page>
    );
};

export default ControlsSection;
