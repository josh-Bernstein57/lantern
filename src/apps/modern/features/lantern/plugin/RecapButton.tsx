import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import HistoryRounded from '@mui/icons-material/HistoryRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import type { SxProps, Theme } from '@mui/material/styles';
import { useQuery } from '@tanstack/react-query';
import React, { type FC, useCallback, useState } from 'react';

import { Sheet } from 'components/ui';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { getStatus, writeRecap } from './api';
import { usePlugin } from './usePlugin';

/** Three minutes: before that there's nothing to recall. */
const MIN_TICKS = 3 * 60 * 1e7;

/** Whether something came before this point: the start of the film, or earlier episodes. */
export const hasPast = ({ Type, UserData, IndexNumber, ParentIndexNumber }: BaseItemDto) => (
    (Type === 'Movie' || Type === 'Episode') && (UserData?.PlaybackPositionTicks ?? 0) >= MIN_TICKS
) || (Type === 'Episode' && Boolean(ParentIndexNumber) && ((IndexNumber ?? 1) > 1 || ParentIndexNumber! > 1));

function getMessage(status?: number) {
    if (status === 409) return 'LanternRecapBusy';
    return status === undefined || status >= 500 ? 'LanternRecapFailed' : 'LanternRecapNothing';
}

const Recap: FC<{ item: BaseItemDto }> = ({ item }) => {
    const { api, user } = useApi();
    const { data, isPending, error } = useQuery({
        queryKey: [ 'User', user?.Id, 'LanternRecap', item.Id, item.UserData?.PlaybackPositionTicks ],
        queryFn: async ({ signal }) => await writeRecap(api!, item.Id!, globalize.getCurrentLocale() ?? 'en', signal) ?? null,
        enabled: !!api && !!user,
        retry: false,
        staleTime: Infinity
    });

    if (isPending) {
        return (
            <Box role='status' sx={{ display: 'flex', alignItems: 'center' }}>
                <CircularProgress size={24} aria-hidden sx={{ mr: 2, flexShrink: 0 }} />
                <Typography>{globalize.translate('LanternRecapWriting')}</Typography>
            </Box>
        );
    }
    if (error || !data) return <Typography role='status'>{globalize.translate(error ? getMessage(getStatus(error)) : 'LanternRecapNothing')}</Typography>;
    return (
        <>
            <Typography role='status' sx={{ whiteSpace: 'pre-line', fontSize: '1.1rem', lineHeight: 1.6 }}>{data}</Typography>
            <Typography sx={{ mt: 2, color: 'text.secondary', fontSize: '0.875rem' }}>{globalize.translate('LanternRecapNote')}</Typography>
        </>
    );
};

/** "Where was I?": a reminder of what happened up to where someone stopped, written by the household's own AI server. */
const RecapButton: FC<{ item: BaseItemDto; sx?: SxProps<Theme> }> = ({ item, sx }) => {
    const plugin = usePlugin();
    const [ isOpen, setIsOpen ] = useState(false);
    const onOpen = useCallback(() => setIsOpen(true), []);
    const onClose = useCallback(() => setIsOpen(false), []);
    if (!plugin.Recaps || !hasPast(item)) return null;

    const title = globalize.translate('LanternRecap');
    return (
        <>
            <Button variant='contained' size='large' startIcon={<HistoryRounded />} onClick={onOpen} sx={sx}>{title}</Button>
            <Sheet open={isOpen} onClose={onClose} title={title} actions={<Button onClick={onClose}>{globalize.translate('ButtonClose')}</Button>}>
                <Recap item={item} />
            </Sheet>
        </>
    );
};

export default RecapButton;
