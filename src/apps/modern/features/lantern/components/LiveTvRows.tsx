import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useId } from 'react';

import { appRouter } from 'components/router/appRouter';
import { FOCUS_ITEM_ATTR, useLayoutMode, useRovingFocus } from 'components/ui';
import { scrollItemIntoView } from 'components/ui/focus/scrollIntoView';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import { TV } from 'themes/lantern/tokens';

import { useActiveRecordingsRow, useOnNowRow } from '../hooks/useHomeQueries';
import { PAGE_GUTTER } from './Billboard';
import ItemRow from './ItemRow';

interface RowProps {
    onChanged: () => void;
}

/** The parts of Live TV, as on the legacy home screen. `recordedtv` is a route of its own. */
const LINKS = [
    { section: 'programs', label: 'Programs' },
    { section: 'guide', label: 'Guide' },
    { section: 'channels', label: 'Channels' },
    { section: 'recordedtv', label: 'Recordings' },
    { section: 'dvrschedule', label: 'Schedule' },
    { section: 'seriesrecording', label: 'Series' }
] as const;

/** Shortcuts into Live TV: the guide, channels, recordings and so on. Left and Right move along them. */
const LiveTvLinks: FC = () => {
    const { serverId } = useApi();
    const layout = useLayoutMode();
    const titleId = useId();
    const isTv = layout === 'tv';
    const gutter = PAGE_GUTTER[layout];

    const onItemFocus = useCallback((item: HTMLElement) => {
        scrollItemIntoView(item);
    }, []);
    const { containerProps } = useRovingFocus<HTMLUListElement>({ onItemFocus });

    return (
        <Box component='section' aria-labelledby={titleId} sx={{ py: isTv ? '16px' : '8px' }}>
            <Typography
                id={titleId}
                variant={({ desktop: 'h3', mobile: 'h4', tv: 'h2' } as const)[layout]}
                component='h2'
                sx={{ px: gutter, mb: isTv ? '16px' : '8px', fontWeight: 700 }}
            >
                {globalize.translate('LiveTV')}
            </Typography>
            <Box
                component='ul'
                {...containerProps}
                sx={{
                    display: 'flex',
                    m: 0,
                    // Room for the focus ring, which the scroller would otherwise clip
                    py: '8px',
                    px: gutter,
                    scrollPaddingLeft: gutter,
                    scrollPaddingRight: gutter,
                    listStyle: 'none',
                    overflowX: 'auto',
                    scrollbarWidth: 'none',
                    '&::-webkit-scrollbar': { display: 'none' },
                    '& > li': { flexShrink: 0 },
                    '& > li + li': { marginLeft: isTv ? '20px' : '10px' }
                }}
            >
                {LINKS.map(({ section, label }) => (
                    <li key={section}>
                        <Button
                            {...{ [FOCUS_ITEM_ATTR]: '' }}
                            variant='outlined'
                            color='inherit'
                            href={section === 'recordedtv' ?
                                appRouter.getRouteUrl(section, { serverId }) :
                                appRouter.getRouteUrl('livetv', { serverId, section })}
                            sx={{ borderColor: 'divider', minHeight: isTv ? TV.minTarget : undefined }}
                        >
                            {globalize.translate(label)}
                        </Button>
                    </li>
                ))}
            </Box>
        </Box>
    );
};

/** Live TV: shortcuts, then what's on now. Only shown when something is on, as on the legacy home screen. */
export const LiveTvRow: FC<RowProps> = ({ onChanged }) => {
    const { serverId } = useApi();
    // Reading `dataUpdatedAt` redraws the row on every refetch, so the bars keep up with the clock
    const { data, dataUpdatedAt } = useOnNowRow();
    if (!data?.Items?.length) return null;

    return (
        <>
            <LiveTvLinks />
            <ItemRow
                title={globalize.translate('HeaderOnNow')}
                items={data.Items}
                shape='landscape'
                seeAllHref={appRouter.getRouteUrl('livetv', { serverId, section: 'onnow' })}
                updatedAt={dataUpdatedAt}
                onChanged={onChanged}
            />
        </>
    );
};

/** What's being recorded now. */
export const ActiveRecordingsRow: FC<RowProps> = ({ onChanged }) => {
    const { data, dataUpdatedAt } = useActiveRecordingsRow();
    return (
        <ItemRow
            title={globalize.translate('HeaderActiveRecordings')}
            items={data?.Items}
            shape='landscape'
            isRecording
            updatedAt={dataUpdatedAt}
            onChanged={onChanged}
        />
    );
};
