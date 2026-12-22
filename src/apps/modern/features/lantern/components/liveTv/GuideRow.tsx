import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import FiberManualRecordRounded from '@mui/icons-material/FiberManualRecordRounded';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import React, { type FC, memo } from 'react';

import { appRouter } from 'components/router/appRouter';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import { getDisplayTime } from 'scripts/datetime';

import { getProgramMark, type GuideCell, type GuideRowData, type GuideSpan } from '../../utils/guide';
import { getCardImage } from '../../utils/itemImage';

/** The sizes of the guide, in pixels. */
export interface GuideSizes {
    row: number;
    channel: number;
    halfHour: number;
    header: number;
}

/** Marks a cell for the arrow keys: its row, and its place in it (-1 is the channel). */
export const cellId = (row: number, cell: number) => `${row}:${cell}`;

/** Narrower columns than this only have room for the channel's logo or name. */
const NUMBER_FROM = 150;

const ChannelCell: FC<{ channel: BaseItemDto; row: number; width: number; isTabStop: boolean }> = ({ channel, row, width, isTabStop }) => {
    const { api } = useApi();
    const logo = getCardImage(api, channel, 'square', 160);
    return (
        <ButtonBase
            href={appRouter.getRouteUrl(channel)}
            data-guide-cell={cellId(row, -1)}
            tabIndex={isTabStop ? 0 : -1}
            aria-label={[ channel.Number, channel.Name ].filter(Boolean).join(' ')}
            sx={{
                // Stays at the left as the hours scroll under it
                position: 'sticky',
                left: 0,
                zIndex: 2,
                flexShrink: 0,
                width,
                height: '100%',
                bgcolor: 'background.default',
                borderRight: '1px solid',
                borderColor: 'divider',
                justifyContent: 'flex-start',
                px: '10px',
                '&:hover': { color: 'primary.main' },
                '&.Mui-focusVisible': { outlineOffset: '-3px' }
            }}
        >
            {width > NUMBER_FROM && <Box component='span' sx={{ color: 'text.secondary', fontSize: '0.8em', width: '2.2em', flexShrink: 0, textAlign: 'left' }}>{channel.Number}</Box>}
            {logo ?
                <Box component='img' src={logo.url} alt='' loading='lazy' sx={{ maxWidth: `${width - (width > NUMBER_FROM ? 70 : 24)}px`, maxHeight: '70%', objectFit: 'contain' }} /> :
                <Box component='span' sx={{ fontWeight: 700, overflow: 'hidden', maxHeight: '2.6em', lineHeight: 1.3, textAlign: 'left' }}>{channel.Name}</Box>}
        </ButtonBase>
    );
};

interface ProgramCellProps {
    cell: GuideCell;
    id: string;
    left: number;
    width: number;
    isOn: boolean;
    isDimmed: boolean;
    isTabStop: boolean;
    channelWidth: number;
}

const ProgramCell: FC<ProgramCellProps> = ({ cell, id, left, width, isOn, isDimmed, isTabStop, channelWidth }) => {
    const { program } = cell;
    const time = `${getDisplayTime(new Date(program.StartDate!))} – ${getDisplayTime(new Date(program.EndDate!))}`;
    const mark = getProgramMark(program);
    const isRecorded = Boolean(program.TimerId) && program.Status !== 'Cancelled';
    return (
        <ButtonBase
            href={appRouter.getRouteUrl(program)}
            data-guide-cell={id}
            tabIndex={isTabStop ? 0 : -1}
            aria-label={[
                program.Name, program.EpisodeTitle, time, mark && globalize.translate(mark), isRecorded && globalize.translate('LanternWillRecord')
            ].filter(Boolean).join(', ')}
            style={{ left, width: width - 2 }}
            sx={{
                position: 'absolute',
                top: '1px',
                bottom: '1px',
                display: 'block',
                textAlign: 'left',
                // Clips the title, but lets it stick: overflow hidden would make this the scroller it sticks to
                overflow: 'hidden',
                '@supports (overflow: clip)': { overflow: 'clip' },
                borderRadius: '4px',
                px: '10px',
                py: '6px',
                opacity: isDimmed ? 0.35 : 1,
                bgcolor: isOn ? 'action.selected' : 'action.hover',
                '&:hover': { bgcolor: 'action.focus' },
                '&.Mui-focusVisible': { bgcolor: 'action.focus', outlineOffset: '-3px', opacity: 1 }
            }}
        >
            {/* The title of a programme that began earlier stays in sight */}
            <Box sx={{ position: 'sticky', left: channelWidth + 10, display: 'inline-block', maxWidth: '100%' }}>
                <Box sx={{ fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {isRecorded && <FiberManualRecordRounded aria-hidden sx={{ color: 'error.main', fontSize: '0.9em', verticalAlign: '-0.1em', mr: '4px' }} />}
                    {program.Name}
                    {mark && (
                        <Box component='span' sx={{ ml: '8px', px: '5px', borderRadius: '3px', border: '1px solid', borderColor: 'text.secondary', color: 'text.secondary', fontSize: '0.65em', fontWeight: 700 }}>
                            {globalize.translate(mark)}
                        </Box>
                    )}
                </Box>
                <Box sx={{ color: 'text.secondary', fontSize: '0.8em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {[ time, program.EpisodeTitle ].filter(Boolean).join(' · ')}
                </Box>
            </Box>
        </ButtonBase>
    );
};

interface GuideRowProps {
    data: GuideRowData;
    row: number;
    top: number;
    sizes: GuideSizes;
    span: GuideSpan;
    now: number;
    /** The programme Tab goes to in this row, when it's the row Tab goes to. */
    tabStop?: number;
    toX: (time: number) => number;
    matches: (program: BaseItemDto) => boolean;
}

/** A channel and what's on it. */
const GuideRow: FC<GuideRowProps> = ({ data: { channel, cells }, row, top, sizes, span, now, tabStop, toX, matches }) => (
    <Box
        component='li'
        style={{ top, height: sizes.row, width: sizes.channel + toX(span.end) }}
        sx={{ position: 'absolute', left: 0, display: 'flex' }}
    >
        <ChannelCell channel={channel} row={row} width={sizes.channel} isTabStop={tabStop === -1} />
        <Box sx={{ position: 'relative', flexGrow: 1 }}>
            {cells.map((cell, index) => (
                <ProgramCell
                    key={cell.program.Id}
                    cell={cell}
                    id={cellId(row, index)}
                    left={toX(cell.start)}
                    width={toX(cell.end) - toX(cell.start)}
                    isOn={cell.start <= now && now < cell.end}
                    isDimmed={!matches(cell.program)}
                    isTabStop={tabStop === index}
                    channelWidth={sizes.channel}
                />
            ))}
        </Box>
    </Box>
);

export default memo(GuideRow);
