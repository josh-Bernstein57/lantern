import FiberManualRecordRounded from '@mui/icons-material/FiberManualRecordRounded';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import React, { type FC, useMemo, useState, useCallback } from 'react';

import { appRouter } from 'components/router/appRouter';
import { useLayoutMode } from 'components/ui';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import { getDisplayTime } from 'scripts/datetime';

import { formatDay } from '../../utils/days';
import { groupSchedule, type ScheduleEntry } from '../../utils/schedule';
import { PAGE_GUTTER } from '../Billboard';
import LoadMore from '../LoadMore';

const Line: FC<{ entry: ScheduleEntry; showChannel: boolean }> = ({ entry, showChannel }) => {
    const layout = useLayoutMode();
    const { serverId } = useApi();
    const isTv = layout === 'tv';
    const detail = [ entry.detail, showChannel ? entry.channel : undefined ].filter(Boolean).join(' · ');
    const href = entry.programId ? appRouter.getRouteUrl({ Id: entry.programId, Type: 'Program', ServerId: serverId }) : undefined;

    return (
        <li>
            <ButtonBase
                {...(href ? { href } : { disabled: true })}
                sx={{
                    width: '100%',
                    justifyContent: 'flex-start',
                    alignItems: 'baseline',
                    textAlign: 'left',
                    px: '12px',
                    py: isTv ? '14px' : '10px',
                    borderRadius: '6px',
                    fontSize: isTv ? '1.15rem' : '1rem',
                    '&:hover, &.Mui-focusVisible': { bgcolor: 'rgba(255, 255, 255, 0.08)' }
                }}
            >
                <Box component='span' sx={{ flexShrink: 0, width: '5.5em', color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}>
                    {getDisplayTime(entry.start)}
                </Box>
                <Box component='span' sx={{ minWidth: 0, flexGrow: 1 }}>
                    <Box component='span' sx={{ display: 'block', fontWeight: 600 }}>{entry.title}</Box>
                    {detail && <Box component='span' sx={{ display: 'block', color: 'text.secondary', fontSize: '0.875em' }}>{detail}</Box>}
                </Box>
                {entry.isRecorded && (
                    <FiberManualRecordRounded titleAccess={globalize.translate('LanternWillRecord')} sx={{ color: 'error.main', fontSize: '1em', alignSelf: 'center' }} />
                )}
            </ButtonBase>
        </li>
    );
};

const DAY_STEP = 3;

/** Programmes or planned recordings, by day: when, what, and a red dot on those being recorded. */
const Schedule: FC<{ title: string; entries: ScheduleEntry[]; showChannel?: boolean }> = ({ title, entries, showChannel = false }) => {
    const layout = useLayoutMode();
    const days = useMemo(() => groupSchedule(entries), [ entries ]);
    const [ shown, setShown ] = useState(DAY_STEP);
    const showMore = useCallback(() => setShown(count => count + DAY_STEP), []);
    if (!days.length) return null;

    return (
        <Box component='section' aria-label={title} sx={{ px: PAGE_GUTTER[layout], py: '16px', maxWidth: 1000 }}>
            <Typography variant={layout === 'mobile' ? 'h4' : 'h3'} component='h2' sx={{ fontWeight: 700, mb: '8px', px: '12px' }}>{title}</Typography>
            {days.slice(0, shown).map(({ day, entries: lines }) => (
                <Box key={day.getTime()} sx={{ mb: '16px' }}>
                    <Typography variant='h6' component='h3' sx={{ px: '12px', mt: '8px', color: 'text.secondary' }}>{formatDay(day)}</Typography>
                    <Box component='ul' sx={{ listStyle: 'none', m: 0, p: 0 }}>
                        {lines.map(entry => <Line key={entry.id} entry={entry} showChannel={showChannel} />)}
                    </Box>
                </Box>
            ))}
            <LoadMore hasMore={shown < days.length} isLoading={false} onLoadMore={showMore} />
        </Box>
    );
};

export default Schedule;
