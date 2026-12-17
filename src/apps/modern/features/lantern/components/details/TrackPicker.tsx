import ArrowDropDownRounded from '@mui/icons-material/ArrowDropDownRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import React, { type FC, type MouseEvent, useCallback } from 'react';

import { show as showActionSheet } from 'components/actionSheet/actionSheet';

export interface TrackOption {
    id: string;
    name: string;
}

interface TrackPickerProps {
    label: string;
    options: TrackOption[];
    value: string;
    onChange: (id: string) => void;
}

/**
 * One playback choice (version, audio or subtitles): a button showing what's picked that opens the app's own menu,
 * which a remote can work, to change it.
 */
const TrackPicker: FC<TrackPickerProps> = ({ label, options, value, onChange }) => {
    const selected = options.find(option => option.id === value) ?? options[0];

    const onClick = useCallback((event: MouseEvent<HTMLElement>) => {
        showActionSheet({
            title: label,
            positionTo: event.currentTarget,
            items: options.map(option => ({ id: option.id, name: option.name, selected: option.id === value }))
        })
            .then(id => {
                if (id != null && id !== value) onChange(String(id));
            })
            // Rejects when dismissed
            .catch(() => { /* no-op */ });
    }, [ label, onChange, options, value ]);

    return (
        <Button
            color='inherit'
            onClick={onClick}
            endIcon={<ArrowDropDownRounded />}
            aria-label={`${label}: ${selected?.name ?? ''}`}
            sx={{ textTransform: 'none', justifyContent: 'flex-start', maxWidth: '100%', px: '10px', minWidth: 0 }}
        >
            <Box component='span' sx={{ display: 'flex', alignItems: 'baseline', minWidth: 0 }}>
                <Typography component='span' variant='body2' sx={{ color: 'text.secondary', mr: '6px', flexShrink: 0 }}>
                    {label}
                </Typography>
                <Typography component='span' variant='body2' noWrap sx={{ fontWeight: 600 }}>
                    {selected?.name}
                </Typography>
            </Box>
        </Button>
    );
};

export default TrackPicker;
