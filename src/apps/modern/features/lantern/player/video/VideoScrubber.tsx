import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import type { TrickplayInfoDto } from '@jellyfin/sdk/lib/generated-client/models/trickplay-info-dto';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import React, { type FC, type KeyboardEvent, type PointerEvent, type Ref, useCallback, useRef, useState } from 'react';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import { getDisplayRunningTime } from 'scripts/datetime';
import { FOCUS_RING_WIDTH, TV } from 'themes/lantern/tokens';

import { clampTicks, getChapterIndex, getTrickplayFrame } from './videoOsd';

interface VideoScrubberProps {
    item: BaseItemDto;
    mediaSourceId?: string;
    trickplay?: TrickplayInfoDto;
    positionTicks: number;
    runtimeTicks: number;
    canSeek: boolean;
    /** Where a seek in progress (keys held, or the pointer) would land; shown with its preview. */
    previewTicks: number | null;
    onPreview: (ticks: number | null) => void;
    onSeek: (ticks: number) => void;
    onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
    isTv: boolean;
    scrubberRef?: Ref<HTMLDivElement>;
}

const percentOf = (ticks: number, runtimeTicks: number) => (runtimeTicks ? clampTicks(ticks, runtimeTicks) / runtimeTicks * 100 : 0);

/** The frame (or chapter picture), time and chapter for a position, above the bar. */
const Preview: FC<{
    item: BaseItemDto;
    mediaSourceId?: string;
    trickplay?: TrickplayInfoDto;
    ticks: number;
    percent: number;
    isTv: boolean;
}> = ({ item, mediaSourceId, trickplay, ticks, percent, isTv }) => {
    const { api } = useApi();
    const chapters = item.Chapters ?? [];
    const chapterIndex = getChapterIndex(chapters, ticks);
    const chapter = chapterIndex >= 0 ? chapters[chapterIndex] : undefined;
    const displayWidth = isTv ? 320 : 240;

    let picture: React.ReactNode = null;
    if (api && trickplay?.Width && trickplay.Height && mediaSourceId) {
        const scale = Math.min(1, displayWidth / trickplay.Width);
        const frame = getTrickplayFrame(trickplay, ticks);
        const url = api.getUri(`/Videos/${item.Id}/Trickplay/${trickplay.Width}/${frame.sheet}.jpg`, {
            MediaSourceId: mediaSourceId,
            ApiKey: api.accessToken
        });
        picture = (
            <Box
                sx={{
                    width: trickplay.Width * scale,
                    height: trickplay.Height * scale,
                    backgroundImage: `url('${url}')`,
                    backgroundSize: `${(trickplay.TileWidth || 1) * trickplay.Width * scale}px auto`,
                    backgroundPosition: `${frame.x * scale}px ${frame.y * scale}px`,
                    backgroundColor: '#000'
                }}
            />
        );
    } else if (api && chapter?.ImageTag) {
        const url = api.getUri(`/Items/${mediaSourceId || item.Id}/Images/Chapter/${chapterIndex}`, {
            tag: chapter.ImageTag,
            maxWidth: displayWidth * 2
        });
        picture = <Box component='img' src={url} alt='' sx={{ display: 'block', width: displayWidth, aspectRatio: '16 / 9', objectFit: 'cover' }} />;
    }

    return (
        <Box
            aria-hidden
            sx={{
                position: 'absolute',
                bottom: '100%',
                mb: 1.5,
                left: `${percent}%`,
                // Kept over the bar near the ends
                transform: `translateX(-${Math.min(Math.max(percent, 12), 88)}%)`,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                pointerEvents: 'none'
            }}
        >
            {picture && (
                <Box sx={{ borderRadius: '6px', overflow: 'hidden', border: '2px solid rgba(255, 255, 255, 0.9)', boxShadow: 6 }}>
                    {picture}
                </Box>
            )}
            {chapter?.Name && (
                <Typography sx={{ mt: 0.75, fontSize: isTv ? '1rem' : '0.85rem', opacity: 0.8, maxWidth: displayWidth, textAlign: 'center' }} noWrap>
                    {chapter.Name}
                </Typography>
            )}
            <Typography sx={{ fontSize: isTv ? '1.3rem' : '1.05rem', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                {getDisplayRunningTime(ticks)}
            </Typography>
        </Box>
    );
};

/**
 * The video's position bar: chapter marks, a preview of where a seek lands (trickplay frame, chapter and time), click
 * or drag to seek. Left and Right are left to the page, which speeds them up when held.
 */
const VideoScrubber: FC<VideoScrubberProps> = ({
    item, mediaSourceId, trickplay, positionTicks, runtimeTicks, canSeek, previewTicks, onPreview, onSeek, onKeyDown, isTv,
    scrubberRef
}) => {
    const trackRef = useRef<HTMLDivElement>(null);
    const [ isDragging, setIsDragging ] = useState(false);
    const isEnabled = canSeek && runtimeTicks > 0;
    const chapters = (item.Chapters ?? []).filter(chapter => (chapter.StartPositionTicks ?? 0) > 0);

    const ticksAt = useCallback((clientX: number) => {
        const rect = trackRef.current?.getBoundingClientRect();
        if (!rect?.width) return 0;
        return clampTicks((clientX - rect.left) / rect.width * runtimeTicks, runtimeTicks);
    }, [ runtimeTicks ]);

    const onPointerDown = useCallback((event: PointerEvent<HTMLDivElement>) => {
        if (!isEnabled || event.button) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        setIsDragging(true);
        onPreview(ticksAt(event.clientX));
    }, [ isEnabled, onPreview, ticksAt ]);

    const onPointerMove = useCallback((event: PointerEvent<HTMLDivElement>) => {
        if (!isEnabled || (event.pointerType !== 'mouse' && !isDragging)) return;
        onPreview(ticksAt(event.clientX));
    }, [ isDragging, isEnabled, onPreview, ticksAt ]);

    const onPointerUp = useCallback((event: PointerEvent<HTMLDivElement>) => {
        if (!isDragging) return;
        setIsDragging(false);
        onSeek(ticksAt(event.clientX));
        onPreview(null);
    }, [ isDragging, onPreview, onSeek, ticksAt ]);

    const onPointerLeave = useCallback(() => {
        if (!isDragging) onPreview(null);
    }, [ isDragging, onPreview ]);

    const position = percentOf(positionTicks, runtimeTicks);
    const preview = previewTicks == null ? null : percentOf(previewTicks, runtimeTicks);
    const thumb = preview ?? position;
    const trackHeight = isTv ? 6 : 4;

    return (
        <Box
            ref={scrubberRef}
            className='focusable'
            tabIndex={0}
            role='slider'
            aria-label={globalize.translate('LanternPosition')}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(position)}
            aria-valuetext={getDisplayRunningTime(positionTicks)}
            aria-disabled={!isEnabled}
            onKeyDown={onKeyDown}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onPointerLeave={onPointerLeave}
            sx={{
                position: 'relative',
                flexGrow: 1,
                py: isTv ? '14px' : '10px',
                cursor: isEnabled ? 'pointer' : 'default',
                borderRadius: '8px',
                outline: 'none',
                touchAction: 'none',
                '&:hover .lanternScrubTrack, &:focus .lanternScrubTrack': { transform: 'scaleY(1.6)' },
                '&:hover .lanternScrubThumb, &:focus .lanternScrubThumb': { transform: 'translate(-50%, -50%) scale(1)' },
                '&:focus-visible': {
                    outline: `${isTv ? TV.focusRingWidth : FOCUS_RING_WIDTH}px solid`,
                    outlineColor: 'secondary.main',
                    outlineOffset: FOCUS_RING_WIDTH
                }
            }}
        >
            <Box ref={trackRef} sx={{ position: 'relative', height: trackHeight }}>
                <Box
                    className='lanternScrubTrack'
                    sx={{
                        position: 'absolute',
                        inset: 0,
                        borderRadius: trackHeight,
                        bgcolor: 'rgba(255, 255, 255, 0.3)',
                        overflow: 'hidden',
                        transition: 'transform 120ms'
                    }}
                >
                    {preview != null && (
                        <Box sx={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${preview}%`, bgcolor: 'rgba(255, 255, 255, 0.45)' }} />
                    )}
                    <Box sx={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${position}%`, bgcolor: 'primary.main' }} />
                    {chapters.map(chapter => (
                        <Box
                            key={chapter.StartPositionTicks}
                            sx={{
                                position: 'absolute',
                                top: 0,
                                bottom: 0,
                                left: `${percentOf(chapter.StartPositionTicks ?? 0, runtimeTicks)}%`,
                                width: 3,
                                bgcolor: 'rgba(0, 0, 0, 0.7)'
                            }}
                        />
                    ))}
                </Box>
                <Box
                    className='lanternScrubThumb'
                    sx={{
                        position: 'absolute',
                        top: '50%',
                        left: `${thumb}%`,
                        width: isTv ? 22 : 16,
                        height: isTv ? 22 : 16,
                        borderRadius: '50%',
                        bgcolor: 'primary.main',
                        transform: `translate(-50%, -50%) scale(${preview == null ? 0 : 1})`,
                        transition: 'transform 120ms'
                    }}
                />
                {preview != null && previewTicks != null && (
                    <Preview
                        item={item}
                        mediaSourceId={mediaSourceId}
                        trickplay={trickplay}
                        ticks={clampTicks(previewTicks, runtimeTicks)}
                        percent={preview}
                        isTv={isTv}
                    />
                )}
            </Box>
        </Box>
    );
};

export default VideoScrubber;
