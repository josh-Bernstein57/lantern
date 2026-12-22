import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import CircularProgress from '@mui/material/CircularProgress';
import FormControlLabel from '@mui/material/FormControlLabel';
import Typography from '@mui/material/Typography';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { type FC, useCallback, useEffect, useState } from 'react';

import { Sheet } from 'components/ui';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { getSeasons, getStatus, requestTitle, type RequestSeason, type RequestTitle } from './api';
import { STATE_KEYS } from './RequestCard';
import { REQUESTS_KEY } from './usePlugin';

/** Seerr says why it refuses (over the limit, already requested), in its own words. */
function getMessage(error: unknown) {
    const { Message: message } = (error as { response?: { data?: { Message?: string } } }).response?.data ?? {};
    if (message) return message;
    return globalize.translate(getStatus(error) === 403 ? 'LanternRequestNoAccount' : 'LanternRequestFailed');
}

const canPick = (season: RequestSeason) => season.State === 'None';

interface SeasonPickerProps {
    seasons: RequestSeason[];
    picked: number[];
    onChange: (picked: number[]) => void;
}

const SeasonPicker: FC<SeasonPickerProps> = ({ seasons, picked, onChange }) => (
    <Box role='group' aria-label={globalize.translate('Seasons')} sx={{ display: 'flex', flexDirection: 'column', mt: 2 }}>
        {seasons.map(season => (
            <FormControlLabel
                key={season.Number}
                control={(
                    <Checkbox
                        checked={picked.includes(season.Number)}
                        disabled={!canPick(season)}
                        onChange={event => onChange(event.target.checked ?
                            [ ...picked, season.Number ] :
                            picked.filter(number => number !== season.Number))}
                    />
                )}
                label={[ season.Name, canPick(season) ? '' : globalize.translate(STATE_KEYS[season.State]) ].filter(Boolean).join(' · ')}
            />
        ))}
    </Box>
);

/** About a title that isn't in the library, with a button to request it; for a show, which seasons. */
const RequestSheet: FC<{ title: RequestTitle; onClose: () => void }> = ({ title, onClose }) => {
    const { api, user } = useApi();
    const queryClient = useQueryClient();
    const isShow = title.Type === 'tv';
    const { data: seasons, isLoading, isError } = useQuery({
        queryKey: [ 'User', user?.Id, REQUESTS_KEY, 'seasons', title.Id ],
        queryFn: ({ signal }) => getSeasons(api!, title.Id, signal),
        enabled: isShow && !!api,
        retry: false
    });
    const [ picked, setPicked ] = useState<number[]>([]);
    useEffect(() => {
        setPicked((seasons ?? []).filter(canPick).map(season => season.Number));
    }, [ seasons ]);

    const { mutate, isPending, isSuccess, error } = useMutation({
        mutationFn: () => requestTitle(api!, title, isShow ? picked : undefined),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: [ 'User', user?.Id, REQUESTS_KEY ] })
    });
    const onRequest = useCallback(() => mutate(), [ mutate ]);

    const isWanted = isShow ? Boolean(seasons?.some(canPick)) : title.State === 'None' || title.State === 'Declined';
    const canRequest = isWanted && !isSuccess;

    let status = '';
    if (isSuccess) status = globalize.translate('LanternRequestSent');
    else if (error) status = getMessage(error);
    else if (isError) status = globalize.translate('LanternRequestFailed');

    return (
        <Sheet
            open
            onClose={onClose}
            title={[ title.Name, title.Year ? `(${title.Year})` : '' ].filter(Boolean).join(' ')}
            actions={canRequest ? (
                <Button variant='contained' onClick={onRequest} disabled={isPending || (isShow && !picked.length)}>
                    {globalize.translate('LanternRequest')}
                </Button>
            ) : <Button onClick={onClose}>{globalize.translate('ButtonClose')}</Button>}
        >
            {title.State !== 'None' && !isSuccess && (
                <Typography sx={{ fontWeight: 600, mb: 1 }}>{globalize.translate(STATE_KEYS[title.State])}</Typography>
            )}
            <Typography sx={{ color: 'text.secondary' }}>{title.Overview}</Typography>
            {isLoading && <CircularProgress aria-label={globalize.translate('Loading')} sx={{ mt: 2 }} />}
            {seasons && !isSuccess && <SeasonPicker seasons={seasons} picked={picked} onChange={setPicked} />}
            <Typography role='status' sx={{ mt: 2, fontWeight: 600 }}>{status}</Typography>
        </Sheet>
    );
};

export default RequestSheet;
