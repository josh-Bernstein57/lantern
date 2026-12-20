import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import React, { type FC } from 'react';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import { getDisplayRunningTime } from 'scripts/datetime';

import { panelRowSx, SidePanel } from './TrackSheet';
import { getChapterIndex } from './videoOsd';

interface ChapterSheetProps {
    item: BaseItemDto;
    mediaSourceId?: string;
    positionTicks: number;
    onSelect: (ticks: number) => void;
    onClose: () => void;
    isTv: boolean;
}

/**
 * The video's chapters in a panel at the side: picture (where the server made chapter images), name and start time.
 * Picking one plays from there; the one playing is marked and has focus on opening.
 */
const ChapterSheet: FC<ChapterSheetProps> = ({ item, mediaSourceId, positionTicks, onSelect, onClose, isTv }) => {
    const { api } = useApi();
    const chapters = item.Chapters ?? [];
    const current = getChapterIndex(chapters, positionTicks);
    const imageWidth = isTv ? 192 : 128;

    return (
        <SidePanel title={globalize.translate('HeaderScenes')} onClose={onClose} isTv={isTv}>
            <Box component='ul' sx={{ listStyle: 'none', m: 0, p: 0 }}>
                {chapters.map((chapter, index) => {
                    const start = chapter.StartPositionTicks ?? 0;
                    const isCurrent = index === current;
                    const image = api && chapter.ImageTag ?
                        api.getUri(`/Items/${mediaSourceId || item.Id}/Images/Chapter/${index}`, { tag: chapter.ImageTag, maxWidth: imageWidth * 2 }) :
                        undefined;
                    return (
                        // Chapters have no id; their order is fixed
                        // eslint-disable-next-line react/no-array-index-key
                        <li key={index}>
                            <ButtonBase
                                data-selected={isCurrent || undefined}
                                aria-current={isCurrent || undefined}
                                onClick={() => onSelect(start)}
                                sx={{ ...panelRowSx(isTv), color: isCurrent ? 'text.primary' : 'text.secondary' }}
                            >
                                {image && (
                                    <Box
                                        component='img'
                                        src={image}
                                        alt=''
                                        loading='lazy'
                                        sx={{ width: imageWidth, aspectRatio: '16 / 9', objectFit: 'cover', borderRadius: '4px', flexShrink: 0, bgcolor: '#000' }}
                                    />
                                )}
                                <Box sx={{ minWidth: 0 }}>
                                    <Typography sx={{ font: 'inherit', fontWeight: isCurrent ? 700 : 400, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                        {chapter.Name || getDisplayRunningTime(start)}
                                    </Typography>
                                    {chapter.Name && <Typography sx={{ fontSize: '0.85em', opacity: 0.7 }}>{getDisplayRunningTime(start)}</Typography>}
                                </Box>
                            </ButtonBase>
                        </li>
                    );
                })}
            </Box>
        </SidePanel>
    );
};

export default ChapterSheet;
