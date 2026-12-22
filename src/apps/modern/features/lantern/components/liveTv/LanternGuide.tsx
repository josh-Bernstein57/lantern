import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import React, { type FC, type FocusEvent, type KeyboardEvent, type MouseEvent, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { playbackManager } from 'components/playback/playbackmanager';
import { useLayoutMode } from 'components/ui';
import globalize from 'lib/globalize';
import { getDisplayTime } from 'scripts/datetime';
import * as userSettings from 'scripts/settings/userSettings';

import { useGuide, useGuideDays } from '../../hooks/useGuide';
import { formatDay } from '../../utils/days';
import {
    getGuideSpan, getTimes, GUIDE_KINDS, type GuideKind, type GuidePosition, type GuideRowData, HALF_HOUR, moveInGuide
} from '../../utils/guide';
import { PAGE_GUTTER } from '../Billboard';
import TrackPicker from '../details/TrackPicker';
import PillTabs from '../PillTabs';
import GuideRow, { cellId, type GuideSizes } from './GuideRow';

const SIZES: Record<'desktop' | 'mobile' | 'tv', GuideSizes> = {
    desktop: { row: 64, channel: 190, halfHour: 170, header: 36 },
    mobile: { row: 60, channel: 108, halfHour: 130, header: 32 },
    tv: { row: 92, channel: 280, halfHour: 280, header: 52 }
};

/** Rows drawn beyond the ones in sight, each way. */
const OVERSCAN = 4;
/** Fetch more channels when this few are left below. */
const FETCH_AHEAD = 15;
const MINUTE = 60 * 1000;

// The settings of the existing guide, so a choice made there still counts
const ORDER_KEY = 'livetv-channelorder';
const FAVORITES_KEY = 'livetv-favoritechannelsattop';

/** The time, moving on every minute. */
function useNow() {
    const [ now, setNow ] = useState(() => Date.now());
    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), MINUTE);
        return () => clearInterval(timer);
    }, []);
    return now;
}

/** How the channels are ordered, kept with the user's settings. */
function useChannelOrder() {
    const [ order, setOrder ] = useState(() => ({
        isRecentFirst: userSettings.get(ORDER_KEY) === 'DatePlayed',
        isFavoritesFirst: userSettings.get(FAVORITES_KEY) !== 'false'
    }));
    const onOrder = useCallback((id: string) => {
        const isRecentFirst = id === 'recent';
        const isFavoritesFirst = id === 'favorites';
        userSettings.set(ORDER_KEY, isRecentFirst ? 'DatePlayed' : 'Number');
        userSettings.set(FAVORITES_KEY, String(isFavoritesFirst));
        setOrder({ isRecentFirst, isFavoritesFirst });
    }, []);
    let id = 'number';
    if (order.isRecentFirst) id = 'recent';
    else if (order.isFavoritesFirst) id = 'favorites';
    return { order, id, onOrder };
}

interface GridProps {
    rows: GuideRowData[];
    span: { start: number; end: number };
    kind: GuideKind;
    now: number;
    onEndNear: () => void;
}

const parseCell = (target: EventTarget): GuidePosition | undefined => {
    const id = (target as HTMLElement).closest<HTMLElement>('[data-guide-cell]')?.dataset.guideCell;
    if (!id) return undefined;
    const [ row, cell ] = id.split(':').map(Number);
    return { row, cell };
};

/**
 * Channels down the side, time along the top. It scrolls both ways inside its own frame, drawing only the channels
 * in sight. The arrow keys go from programme to programme, and up and down at the same time of day.
 */
const Grid: FC<GridProps> = ({ rows, span, kind, now, onEndNear }) => {
    const layout = useLayoutMode();
    const sizes = SIZES[layout];
    const frameRef = useRef<HTMLDivElement>(null);
    const [ view, setView ] = useState({ top: 0, height: 800 });
    const toX = useCallback((time: number) => (time - span.start) / HALF_HOUR * sizes.halfHour, [ sizes, span ]);

    // Where Tab enters, and where the arrow keys are
    const [ position, setPosition ] = useState<GuidePosition>({ row: 0, cell: 0 });
    const timeRef = useRef(Math.max(now, span.start));
    const pendingFocus = useRef(false);

    const firstRow = Math.max(0, Math.floor(view.top / sizes.row) - OVERSCAN);
    const lastRow = Math.min(rows.length, Math.ceil((view.top + view.height) / sizes.row) + OVERSCAN);

    // Tab always finds a way in, even after scrolling away from where the arrow keys were
    const tabRow = Math.min(Math.max(position.row, firstRow), lastRow - 1);

    const measure = useCallback(() => {
        const frame = frameRef.current;
        if (frame) setView({ top: frame.scrollTop, height: frame.clientHeight });
    }, []);
    useEffect(() => {
        measure();
        window.addEventListener('resize', measure);
        return () => window.removeEventListener('resize', measure);
    }, [ measure ]);
    useEffect(() => {
        if (lastRow > rows.length - FETCH_AHEAD) onEndNear();
    }, [ lastRow, onEndNear, rows.length ]);

    // Another day opens at the time of day it is now
    useLayoutEffect(() => {
        const frame = frameRef.current;
        if (!frame) return;
        const time = new Date();
        const isToday = Date.now() < span.start + HALF_HOUR;
        const halfHours = isToday ? 0 : Math.floor((time.getHours() * 60 + time.getMinutes()) / 30);
        frame.scrollLeft = halfHours * sizes.halfHour;
        timeRef.current = isToday ? Date.now() : span.start + halfHours * HALF_HOUR;
        setPosition(current => ({ row: 0, cell: current.cell < 0 ? -1 : 0 }));
    }, [ sizes, span ]);

    /** Brings a cell into the frame, clear of the channel names and the times. */
    const reveal = useCallback(({ row, cell }: GuidePosition) => {
        const frame = frameRef.current;
        if (!frame) return;
        const top = row * sizes.row;
        const roomDown = frame.clientHeight - sizes.header - sizes.row;
        if (top < frame.scrollTop + sizes.row) frame.scrollTop = Math.max(0, top - sizes.row);
        else if (top > frame.scrollTop + roomDown - sizes.row) frame.scrollTop = top - roomDown + sizes.row;
        const data = rows[row]?.cells[cell];
        if (!data) return;
        const left = toX(data.start);
        const roomRight = frame.clientWidth - sizes.channel;
        const right = Math.min(toX(data.end), left + roomRight);
        if (left < frame.scrollLeft) frame.scrollLeft = Math.max(0, toX(Math.max(data.start, Math.min(timeRef.current, data.end - 1))) - sizes.halfHour / 2);
        else if (right > frame.scrollLeft + roomRight) frame.scrollLeft = right - roomRight;
    }, [ rows, sizes, toX ]);

    const onKeyDown = useCallback((event: KeyboardEvent<HTMLElement>) => {
        const current = parseCell(event.target);
        if (!current || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        const next = moveInGuide(rows, current, event.key, timeRef.current);
        if (!next) return;
        event.preventDefault();
        event.stopPropagation();
        const cell = rows[next.row].cells[next.cell];
        if (cell && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) timeRef.current = Math.max(cell.start, Math.min(timeRef.current, cell.end - 1));
        reveal(next);
        pendingFocus.current = true;
        setPosition(next);
        measure();
    }, [ measure, reveal, rows ]);

    // The row a key leads to is drawn first, then its cell gets the focus
    useLayoutEffect(() => {
        if (!pendingFocus.current) return;
        const target = frameRef.current?.querySelector<HTMLElement>(`[data-guide-cell="${cellId(position.row, position.cell)}"]`);
        if (!target) return;
        pendingFocus.current = false;
        target.focus({ preventScroll: true });
    });

    const onFocus = useCallback((event: FocusEvent<HTMLElement>) => {
        const current = parseCell(event.target);
        if (!current) return;
        setPosition(previous => (previous.row === current.row && previous.cell === current.cell ? previous : current));
    }, []);

    // With a remote, OK on what's on now starts it, as on the existing guide
    const onClick = useCallback((event: MouseEvent<HTMLElement>) => {
        const current = parseCell(event.target);
        const data = current && rows[current.row];
        const cell = data?.cells[current?.cell ?? -1];
        if (layout !== 'tv' || !cell || cell.start > Date.now() || cell.end <= Date.now()) return;
        event.preventDefault();
        playbackManager.play({ ids: [ data.channel.Id ], serverId: data.channel.ServerId }).catch((err: unknown) => {
            console.error('[LanternGuide] failed to play', err);
        });
    }, [ layout, rows ]);

    const width = sizes.channel + toX(span.end);
    const nowX = toX(now);
    const { matches } = GUIDE_KINDS[kind];

    return (
        <Box
            ref={frameRef}
            onScroll={measure}
            // The guide scrolls itself; the app would centre whatever has the focus
            data-scroll-mode-x='custom'
            data-scroll-mode-y='custom'
            onKeyDown={onKeyDown}
            onFocus={onFocus}
            onClick={onClick}
            sx={{
                position: 'relative',
                overflow: 'auto',
                overscrollBehavior: 'contain',
                height: { desktop: 'calc(100vh - 240px)', mobile: 'calc(100vh - 290px)', tv: 'calc(100vh - 330px)' }[layout],
                minHeight: 260,
                fontSize: { desktop: '0.95rem', mobile: '0.875rem', tv: '1.3rem' }[layout]
            }}
        >
            <Box
                aria-hidden
                sx={{ position: 'sticky', top: 0, zIndex: 3, height: sizes.header, width, bgcolor: 'background.default', borderBottom: '1px solid', borderColor: 'divider' }}
            >
                {/* Covers the times as they scroll past the channel names */}
                <Box sx={{ position: 'sticky', left: 0, zIndex: 1, width: sizes.channel, height: '100%', bgcolor: 'background.default' }} />
                {getTimes(span).map(time => (
                    <Box
                        key={time}
                        component='span'
                        sx={{ position: 'absolute', top: 0, left: sizes.channel + toX(time), pl: '10px', lineHeight: `${sizes.header}px`, color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}
                    >
                        {getDisplayTime(new Date(time))}
                    </Box>
                ))}
            </Box>
            <Box component='ul' aria-label={globalize.translate('Guide')} sx={{ position: 'relative', listStyle: 'none', m: 0, p: 0, width, height: rows.length * sizes.row }}>
                {rows.slice(firstRow, lastRow).map((data, offset) => {
                    const row = firstRow + offset;
                    return (
                        <GuideRow
                            key={data.channel.Id}
                            data={data}
                            row={row}
                            top={row * sizes.row}
                            sizes={sizes}
                            span={span}
                            now={now}
                            tabStop={tabRow === row ? Math.min(position.cell, data.cells.length - 1) : undefined}
                            toX={toX}
                            matches={matches}
                        />
                    );
                })}
                {nowX >= 0 && now < span.end && (
                    <Box
                        component='li'
                        aria-hidden
                        sx={{ position: 'absolute', top: 0, bottom: 0, left: sizes.channel + nowX, width: '2px', bgcolor: 'error.main', pointerEvents: 'none', zIndex: 1 }}
                    />
                )}
            </Box>
        </Box>
    );
};

/** The TV guide: a day at a time, with the kinds of programme that aren't wanted dimmed. */
const LanternGuide: FC = () => {
    const layout = useLayoutMode();
    const gutter = PAGE_GUTTER[layout];
    const now = useNow();
    const days = useGuideDays();
    const [ dayTime, setDayTime ] = useState<number>();
    const day = days.find(date => date.getTime() === dayTime) ?? days[0];
    const [ kind, setKind ] = useState<GuideKind>('all');
    const { order, id: orderId, onOrder } = useChannelOrder();

    // Today's guide moves on every half hour
    const { start, end } = getGuideSpan(day, new Date(now));
    const span = useMemo(() => ({ start, end }), [ end, start ]);
    const { rows, isError, loadMore } = useGuide(span, order);

    const dayTabs = useMemo(() => days.map(date => ({ id: String(date.getTime()), name: formatDay(date) })), [ days ]);
    const onDay = useCallback((id: string) => setDayTime(Number(id)), []);
    const onKind = useCallback((id: string) => setKind(id as GuideKind), []);
    const kinds = useMemo(() => Object.entries(GUIDE_KINDS).map(([ id, { name } ]) => ({ id, name: globalize.translate(name) })), []);
    const orders = useMemo(() => [
        { id: 'favorites', name: globalize.translate('LanternFavoritesFirst') },
        { id: 'number', name: globalize.translate('LanternByNumber') },
        { id: 'recent', name: globalize.translate('LanternRecentlyWatched') }
    ], []);

    return (
        <Box className='focuscontainer-y' sx={{ pb: '16px' }}>
            <PillTabs label={globalize.translate('Guide')} tabs={dayTabs} selectedId={String(day.getTime())} onSelect={onDay} />
            <Box sx={{ display: 'flex', flexWrap: 'wrap', px: gutter, mb: '4px', '&& > * + *': { ml: '8px' } }}>
                <TrackPicker label={globalize.translate('LanternShow')} options={kinds} value={kind} onChange={onKind} />
                <TrackPicker label={globalize.translate('Channels')} options={orders} value={orderId} onChange={onOrder} />
            </Box>
            {!rows && !isError && (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: '48px' }}>
                    <CircularProgress aria-label={globalize.translate('Loading')} />
                </Box>
            )}
            {(isError || rows?.length === 0) && (
                <Typography role='status' sx={{ px: gutter, py: '32px', color: 'text.secondary' }}>
                    {globalize.translate(isError ? 'LanternListFailed' : 'LanternNoChannels')}
                </Typography>
            )}
            {rows && rows.length > 0 && (
                <Box sx={{ pl: gutter, pr: layout === 'mobile' ? 0 : gutter }}>
                    <Grid rows={rows} span={span} kind={kind} now={now} onEndNear={loadMore} />
                </Box>
            )}
        </Box>
    );
};

export default LanternGuide;
