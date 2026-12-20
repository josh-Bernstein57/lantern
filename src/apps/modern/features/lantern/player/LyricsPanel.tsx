import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import React, { type FC, useEffect, useRef } from 'react';

import globalize from 'lib/globalize';

import { getCurrentLine, isSynced, useLyrics } from './lyrics';
import { playerActions } from './playerStore';

interface LyricsPanelProps {
    item: BaseItemDto;
    positionTicks: number;
    isTv: boolean;
}

/**
 * The song's lyrics. Synced lyrics follow the song, the current line bright and kept in view, and picking a line
 * plays from there; plain lyrics are just text.
 */
const LyricsPanel: FC<LyricsPanelProps> = ({ item, positionTicks, isTv }) => {
    const { data: lines, isPending, isError } = useLyrics(item);
    const listRef = useRef<HTMLDivElement>(null);
    const synced = Boolean(lines && isSynced(lines));
    const current = lines && synced ? getCurrentLine(lines, positionTicks) : -1;
    const fontSize = isTv ? '2rem' : { xs: '1.35rem', md: '1.6rem' };

    // Follow the song, unless the lines are being browsed
    useEffect(() => {
        const list = listRef.current;
        if (!list || current < 0 || list.contains(document.activeElement)) return;
        const line = list.children[current] as HTMLElement | undefined;
        const scroller = list.closest<HTMLElement>('[data-queue-scroller]');
        if (!line || !scroller) return;
        const top = line.offsetTop - list.offsetTop - (scroller.clientHeight / 3);
        if (typeof scroller.scrollTo === 'function') scroller.scrollTo({ top, behavior: 'smooth' });
        else scroller.scrollTop = top;
    }, [ current ]);

    if (isPending) {
        return <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress color='inherit' /></Box>;
    }
    if (isError || !lines?.length) {
        return <Typography sx={{ py: 4, textAlign: 'center', color: 'text.secondary' }}>{globalize.translate('HeaderNoLyrics')}</Typography>;
    }

    return (
        <Box ref={listRef} sx={{ pb: '33vh' }}>
            {lines.map((line, index) => {
                const lineSx = {
                    display: 'block',
                    width: '100%',
                    textAlign: 'left',
                    py: '6px',
                    fontSize,
                    fontWeight: 700,
                    lineHeight: 1.35,
                    borderRadius: '6px',
                    color: !synced || index === current ? 'text.primary' : 'rgba(255, 255, 255, 0.45)',
                    transition: 'color 200ms',
                    minHeight: '1em'
                };
                const key = `${index}-${line.Start ?? ''}`;
                if (synced && typeof line.Start === 'number') {
                    const start = line.Start;
                    return (
                        <ButtonBase
                            key={key}
                            aria-current={index === current || undefined}
                            onClick={() => playerActions.seekTo(start)}
                            sx={{ ...lineSx, '&:hover': { color: 'text.primary' } }}
                        >
                            {line.Text || '♪'}
                        </ButtonBase>
                    );
                }
                return <Typography key={key} component='p' sx={{ ...lineSx, m: 0 }}>{line.Text || ' '}</Typography>;
            })}
        </Box>
    );
};

export default LyricsPanel;
