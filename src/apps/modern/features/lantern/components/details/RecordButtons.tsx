import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import FiberManualRecordRounded from '@mui/icons-material/FiberManualRecordRounded';
import StopRounded from '@mui/icons-material/StopRounded';
import TuneRounded from '@mui/icons-material/TuneRounded';
import Button from '@mui/material/Button';
import React, { type FC, type ReactNode, useCallback, useState } from 'react';

import { appRouter } from 'components/router/appRouter';
import recordingHelper from 'components/recordingcreator/recordinghelper';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import { ServerConnections } from 'lib/jellyfin-apiclient';

const sx = {
    bgcolor: 'rgba(109, 109, 110, 0.7)',
    color: '#fff',
    fontWeight: 700,
    '&:hover': { bgcolor: 'rgba(109, 109, 110, 0.5)' }
};

const RecordButton: FC<{ label: string; icon: ReactNode; isBusy: boolean; onClick: () => void }> = ({ label, icon, isBusy, onClick }) => (
    <Button variant='contained' size='large' startIcon={icon} disabled={isBusy} onClick={onClick} sx={sx}>{label}</Button>
);

const dot = <FiberManualRecordRounded sx={{ color: '#ff5a5a' }} />;

/** The wording for a programme that's set to record: stopping one that has begun isn't the same as calling it off. */
const getStopKey = (status?: string | null) => (status === 'InProgress' ? 'StopRecording' : 'DoNotRecord');

interface RecordButtonsProps {
    /** A programme, or a recording in progress. */
    item: BaseItemDto;
    onChanged: () => void;
}

/** Record this showing, or the whole series, for those allowed to. */
const RecordButtons: FC<RecordButtonsProps> = ({ item, onChanged }) => {
    const { user } = useApi();
    const [ isBusy, setIsBusy ] = useState(false);
    const isProgram = item.Type === 'Program';
    const isSet = Boolean(item.TimerId) && item.Status !== 'Cancelled';

    const run = useCallback((action: (apiClient: ReturnType<typeof ServerConnections.getApiClient>) => Promise<unknown>) => {
        setIsBusy(true);
        action(ServerConnections.getApiClient(item.ServerId!))
            .catch((err: unknown) => {
                console.error('[RecordButtons] failed to change the recording', err);
            })
            .finally(() => {
                setIsBusy(false);
                onChanged();
            });
    }, [ item.ServerId, onChanged ]);

    const onToggle = useCallback(() => {
        run(apiClient => (
            isSet ? recordingHelper.cancelTimer(apiClient, item.TimerId, true) : recordingHelper.createRecording(apiClient, item.Id, false)
        ));
    }, [ isSet, item, run ]);
    const onRecordSeries = useCallback(() => {
        run(apiClient => (
            isSet ?
                recordingHelper.changeRecordingToSeries(apiClient, item.TimerId, item.Id, false) :
                recordingHelper.createRecording(apiClient, item.Id, true)
        ));
    }, [ isSet, item, run ]);
    const onSeriesOptions = useCallback(() => {
        void appRouter.show(appRouter.getRouteUrl({ Id: item.SeriesTimerId, Type: 'SeriesTimer', ServerId: item.ServerId }));
    }, [ item ]);

    if (!user?.Policy?.EnableLiveTvManagement || (!isProgram && !isSet)) return null;
    return (
        <>
            <RecordButton
                label={globalize.translate(isSet ? getStopKey(item.Status) : 'Record')}
                icon={isSet ? <StopRounded /> : dot}
                isBusy={isBusy}
                onClick={onToggle}
            />
            {isProgram && item.IsSeries && !item.SeriesTimerId && (
                <RecordButton label={globalize.translate('RecordSeries')} icon={dot} isBusy={isBusy} onClick={onRecordSeries} />
            )}
            {item.SeriesTimerId && (
                <RecordButton label={globalize.translate('HeaderSeriesOptions')} icon={<TuneRounded />} isBusy={isBusy} onClick={onSeriesOptions} />
            )}
        </>
    );
};

export default RecordButtons;
