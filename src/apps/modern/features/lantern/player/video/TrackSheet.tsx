import type { MediaStream } from '@jellyfin/sdk/lib/generated-client/models/media-stream';
import CheckRounded from '@mui/icons-material/CheckRounded';
import CloseRounded from '@mui/icons-material/CloseRounded';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import React, { type FC, useEffect, useRef } from 'react';

import focusManager from 'components/focusManager';
import { playbackManager } from 'components/playback/playbackmanager';
import globalize from 'lib/globalize';
import { FOCUS_RING_WIDTH, TV } from 'themes/lantern/tokens';

import type { VideoPlayerInfo } from './useVideoPlayer';

interface Choice {
    index: number;
    label: string;
}

const OFF: Choice = { index: -1, label: globalize.translate('Off') };

const toChoices = (streams: MediaStream[]): Choice[] => streams.map(stream => ({
    index: stream.Index ?? -1,
    label: stream.DisplayTitle || stream.Title || stream.Language || String(stream.Index)
}));

const Section: FC<{
    title: string;
    choices: Choice[];
    selected?: number;
    onSelect: (index: number) => void;
    isTv: boolean;
}> = ({ title, choices, selected, onSelect, isTv }) => (
    <Box component='section' sx={{ mb: 3 }}>
        <Typography component='h3' sx={{ fontSize: isTv ? '1.1rem' : '0.85rem', fontWeight: 700, opacity: 0.7, textTransform: 'uppercase', letterSpacing: '0.06em', mb: 1 }}>
            {title}
        </Typography>
        <Box component='ul' sx={{ listStyle: 'none', m: 0, p: 0 }}>
            {choices.map(choice => {
                const isSelected = choice.index === selected;
                return (
                    <li key={choice.index}>
                        <ButtonBase
                            data-selected={isSelected || undefined}
                            aria-pressed={isSelected}
                            onClick={() => onSelect(choice.index)}
                            sx={{
                                width: '100%',
                                justifyContent: 'flex-start',
                                gap: 1.5,
                                px: 1.5,
                                py: isTv ? 1.25 : 1,
                                borderRadius: '6px',
                                textAlign: 'left',
                                fontSize: isTv ? '1.15rem' : '0.95rem',
                                fontWeight: isSelected ? 700 : 400,
                                color: isSelected ? 'text.primary' : 'text.secondary',
                                '&:hover': { bgcolor: 'rgba(255, 255, 255, 0.08)' },
                                '&.Mui-focusVisible, &:focus-visible': {
                                    bgcolor: 'rgba(255, 255, 255, 0.12)',
                                    outline: `${isTv ? TV.focusRingWidth : FOCUS_RING_WIDTH}px solid`,
                                    outlineColor: 'secondary.main'
                                }
                            }}
                        >
                            <CheckRounded sx={{ visibility: isSelected ? 'visible' : 'hidden', fontSize: '1.2em' }} />
                            {choice.label}
                        </ButtonBase>
                    </li>
                );
            })}
        </Box>
    </Box>
);

interface TrackSheetProps {
    info: VideoPlayerInfo;
    onClose: () => void;
    isTv: boolean;
}

/**
 * Audio and subtitles, picked from a panel at the side of the picture. D-pad stays inside while it's open
 * (focuscontainer); the page closes it on Back.
 */
const TrackSheet: FC<TrackSheetProps> = ({ info, onClose, isTv }) => {
    const ref = useRef<HTMLDivElement>(null);
    const { player } = info;

    useEffect(() => {
        const selected = ref.current?.querySelector<HTMLElement>('[data-selected]') ?? ref.current?.querySelector<HTMLElement>('button');
        if (selected) focusManager.focus(selected);
    }, []);

    const subtitleChoices = [ OFF, ...toChoices(info.subtitleTracks) ];

    return (
        <Box
            ref={ref}
            role='dialog'
            aria-label={`${globalize.translate('Audio')} / ${globalize.translate('Subtitles')}`}
            className='focuscontainer'
            onClick={event => event.stopPropagation()}
            sx={{
                position: 'absolute',
                top: 0,
                right: 0,
                bottom: 0,
                width: isTv ? '34vw' : 'min(380px, 100vw)',
                p: isTv ? `${TV.safeAreaY} 3vw` : 3,
                bgcolor: 'rgba(10, 10, 10, 0.92)',
                color: 'text.primary',
                overflowY: 'auto',
                boxShadow: 12,
                display: 'flex',
                flexDirection: 'column'
            }}
        >
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                <Typography component='h2' sx={{ flexGrow: 1, fontSize: isTv ? '1.6rem' : '1.25rem', fontWeight: 700 }}>
                    {globalize.translate('Audio')} / {globalize.translate('Subtitles')}
                </Typography>
                {!isTv && (
                    <IconButton aria-label={globalize.translate('ButtonClose')} onClick={onClose} color='inherit'>
                        <CloseRounded />
                    </IconButton>
                )}
            </Box>

            {info.audioTracks.length > 0 && (
                <Section
                    title={globalize.translate('Audio')}
                    choices={toChoices(info.audioTracks)}
                    selected={info.audioIndex}
                    onSelect={index => {
                        if (index !== info.audioIndex) playbackManager.setAudioStreamIndex(index, player);
                    }}
                    isTv={isTv}
                />
            )}
            <Section
                title={globalize.translate('Subtitles')}
                choices={subtitleChoices}
                selected={info.subtitleIndex}
                onSelect={index => {
                    if (index !== info.subtitleIndex) playbackManager.setSubtitleStreamIndex(index, player);
                }}
                isTv={isTv}
            />
            {info.canUseSecondarySubtitles && (
                <Section
                    title={globalize.translate('SecondarySubtitles')}
                    choices={[ OFF, ...toChoices(info.secondarySubtitleTracks) ]}
                    selected={info.secondarySubtitleIndex}
                    onSelect={index => {
                        if (index !== info.secondarySubtitleIndex) playbackManager.setSecondarySubtitleStreamIndex(index, player);
                    }}
                    isTv={isTv}
                />
            )}

        </Box>
    );
};

export default TrackSheet;
