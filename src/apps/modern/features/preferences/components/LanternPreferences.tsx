import Checkbox from '@mui/material/Checkbox';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React from 'react';

import globalize from 'lib/globalize';

import type { DisplaySettingsValues } from '../types/displaySettingsValues';

interface LanternPreferencesProps {
    onChange: (event: React.SyntheticEvent) => void;
    values: DisplaySettingsValues;
}

const OPTIONS = [
    { name: 'joinWatchRows', label: 'LanternJoinWatchRows' },
    { name: 'spoilerGuard', label: 'LanternSpoilerGuard' }
] as const;

/** What only the Lantern interface has. */
export function LanternPreferences({ onChange, values }: Readonly<LanternPreferencesProps>) {
    return (
        <Stack spacing={3}>
            <Typography variant='h2'>{globalize.translate('LanternWatching')}</Typography>
            {OPTIONS.map(({ name, label }) => (
                <FormControl key={name} fullWidth>
                    <FormControlLabel
                        aria-describedby={`display-settings-${name}-description`}
                        control={<Checkbox checked={values[name]} onChange={onChange} />}
                        label={globalize.translate(label)}
                        name={name}
                    />
                    <FormHelperText id={`display-settings-${name}-description`}>{globalize.translate(`${label}Help`)}</FormHelperText>
                </FormControl>
            ))}
        </Stack>
    );
}
