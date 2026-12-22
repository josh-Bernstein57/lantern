import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import type { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import type { SeriesTimerInfoDto } from '@jellyfin/sdk/lib/generated-client/models/series-timer-info-dto';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useMemo } from 'react';

import { appRouter } from 'components/router/appRouter';
import recordingHelper from 'components/recordingcreator/recordinghelper';
import { useLayoutMode } from 'components/ui';
import globalize from 'lib/globalize';
import { getDisplayTime } from 'scripts/datetime';

import { useRefreshDetails } from '../../hooks/useDetailsQueries';
import { useSeriesTimer, useSeriesTimerSchedule, useUpdateSeriesTimer } from '../../hooks/useLiveTvQueries';
import { fromTimer } from '../../utils/schedule';
import { PAGE_GUTTER } from '../Billboard';
import CoverHero from './CoverHero';
import DetailsPage from './DetailsPage';
import Schedule from './Schedule';
import TrackPicker, { type TrackOption } from './TrackPicker';

const MINUTE = 60;
const KEEP_CHOICES = [ 0, 1, 2, 3, 5, 10, 20, 50 ];
const PADDING_CHOICES = [ 0, 1, 2, 5, 10, 15, 30, 60 ];

/** The usual numbers, with the current one if it isn't among them. */
const withCurrent = (choices: number[], current: number) => (
    choices.includes(current) ? choices : [ ...choices, current ].sort((a, b) => a - b)
);

const getKeepName = (count: number) => {
    if (count === 0) return globalize.translate('AsManyAsPossible');
    return count === 1 ? globalize.translate('ValueOneEpisode') : globalize.translate('ValueEpisodeCount', count);
};

const Option: FC<{ label: string; options: TrackOption[]; value: string; onChange: (id: string) => void }> = props => (
    <Box component='li' sx={{ py: '2px' }}><TrackPicker {...props} /></Box>
);

/** How the series is recorded. Every choice is saved at once. */
const Options: FC<{ timer: SeriesTimerInfoDto }> = ({ timer }) => {
    const layout = useLayoutMode();
    const { mutate } = useUpdateSeriesTimer(timer);
    const keep = timer.KeepUpTo ?? 0;
    const before = Math.round((timer.PrePaddingSeconds ?? 0) / MINUTE);
    const after = Math.round((timer.PostPaddingSeconds ?? 0) / MINUTE);
    const channel = timer.ChannelName;
    const minutes = (current: number) => withCurrent(PADDING_CHOICES, current)
        .map(count => ({ id: String(count), name: globalize.translate('ValueMinutes', count) }));

    return (
        <Box component='section' aria-label={globalize.translate('HeaderSeriesOptions')} sx={{ px: PAGE_GUTTER[layout], py: '16px' }}>
            <Typography variant='h4' component='h2' sx={{ fontWeight: 700, mb: '8px', px: '10px' }}>{globalize.translate('HeaderSeriesOptions')}</Typography>
            <Box component='ul' sx={{ listStyle: 'none', m: 0, p: 0 }}>
                <Option
                    label={globalize.translate('LabelRecord')}
                    value={timer.RecordNewOnly ? 'new' : 'all'}
                    options={[ { id: 'new', name: globalize.translate('NewEpisodesOnly') }, { id: 'all', name: globalize.translate('AllEpisodes') } ]}
                    onChange={id => mutate({ RecordNewOnly: id === 'new' })}
                />
                <Option
                    label={globalize.translate('LanternAlreadyInLibrary')}
                    value={timer.SkipEpisodesInLibrary ? 'skip' : 'record'}
                    options={[ { id: 'skip', name: globalize.translate('DoNotRecord') }, { id: 'record', name: globalize.translate('Record') } ]}
                    onChange={id => mutate({ SkipEpisodesInLibrary: id === 'skip' })}
                />
                <Option
                    label={globalize.translate('LabelChannels')}
                    value={timer.RecordAnyChannel ? 'all' : 'one'}
                    options={[
                        { id: 'one', name: channel ? globalize.translate('ChannelNameOnly', channel) : globalize.translate('OneChannel') },
                        { id: 'all', name: globalize.translate('AllChannels') }
                    ]}
                    onChange={id => mutate({ RecordAnyChannel: id === 'all' })}
                />
                <Option
                    label={globalize.translate('LabelAirTime')}
                    value={timer.RecordAnyTime ? 'any' : 'original'}
                    options={[
                        { id: 'original', name: globalize.translate('AroundTime', timer.StartDate ? getDisplayTime(new Date(timer.StartDate)) : '') },
                        { id: 'any', name: globalize.translate('Anytime') }
                    ]}
                    onChange={id => mutate({ RecordAnyTime: id === 'any' })}
                />
                <Option
                    label={globalize.translate('LabelKeepUpTo')}
                    value={String(keep)}
                    options={withCurrent(KEEP_CHOICES, keep).map(count => ({ id: String(count), name: getKeepName(count) }))}
                    onChange={id => mutate({ KeepUpTo: Number(id) })}
                />
                <Option
                    label={globalize.translate('LanternStartEarly')}
                    value={String(before)}
                    options={minutes(before)}
                    onChange={id => mutate({ PrePaddingSeconds: Number(id) * MINUTE })}
                />
                <Option
                    label={globalize.translate('LanternStopLate')}
                    value={String(after)}
                    options={minutes(after)}
                    onChange={id => mutate({ PostPaddingSeconds: Number(id) * MINUTE })}
                />
            </Box>
        </Box>
    );
};

/** Lantern's page for a series being recorded: how it's recorded, and which episodes will be. */
const SeriesTimerDetails: FC<{ id: string; serverId?: string | null }> = ({ id, serverId }) => {
    const { data: timer } = useSeriesTimer(id);
    const { data: planned } = useSeriesTimerSchedule(id);
    useRefreshDetails();
    const entries = useMemo(() => (planned ?? []).map(fromTimer), [ planned ]);

    const onCancel = useCallback(() => {
        recordingHelper.cancelSeriesTimerWithConfirmation(id, timer?.ServerId ?? serverId)
            .then(() => appRouter.back())
            // Rejects when the answer is no
            .catch(() => { /* no-op */ });
    }, [ id, serverId, timer ]);

    // The hero takes any item: a series timer has the same name and artwork fields
    const item = useMemo(() => timer && ({
        Id: timer.ParentPrimaryImageItemId ?? undefined,
        Name: timer.Name,
        Type: 'SeriesTimer' as BaseItemKind,
        ImageTags: timer.ParentPrimaryImageTag ? { Primary: timer.ParentPrimaryImageTag } : undefined,
        ParentBackdropItemId: timer.ParentBackdropItemId,
        ParentBackdropImageTags: timer.ParentBackdropImageTags
    } as BaseItemDto), [ timer ]);

    if (!timer || !item) return <DetailsPage><div /></DetailsPage>;
    return (
        <DetailsPage title={timer.Name}>
            <CoverHero item={item} extraFacts={timer.ChannelName ? [ timer.ChannelName ] : []}>
                <Button variant='contained' color='error' startIcon={<DeleteOutlineRounded />} onClick={onCancel}>
                    {globalize.translate('CancelSeries')}
                </Button>
            </CoverHero>
            <Options timer={timer} />
            <Schedule title={globalize.translate('Schedule')} entries={entries} showChannel />
        </DetailsPage>
    );
};

export default SeriesTimerDetails;
