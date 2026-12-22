import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import LyricsRounded from '@mui/icons-material/LyricsRounded';
import OpenInFullRounded from '@mui/icons-material/OpenInFullRounded';
import PauseRounded from '@mui/icons-material/PauseRounded';
import PlayArrowRounded from '@mui/icons-material/PlayArrowRounded';
import SkipNextRounded from '@mui/icons-material/SkipNextRounded';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import LinearProgress from '@mui/material/LinearProgress';
import Slide from '@mui/material/Slide';
import Typography from '@mui/material/Typography';
import React, { type FC, Fragment, useRef } from 'react';

import { appRouter } from 'components/router/appRouter';
import { BOTTOM_NAV_HEIGHT, useLayoutMode } from 'components/ui';
import globalize from 'lib/globalize';

import { hasLyrics } from './lyrics';
import { getNowPlayingText } from './nowPlayingText';
import {
    Artwork, MoreButton, MyListButton, NextButton, PlayerButton, PlayPauseButton, PreviousButton, RepeatButton, SeekBar,
    ShuffleButton, TextLinkOrSpan, VolumeControl
} from './PlayerControls';
import { type PlayerSnapshot, playerActions, shouldShowMiniPlayer, usePlayerState } from './playerStore';

/** Height of the bar on desktop, in px. */
export const MINI_PLAYER_HEIGHT = 80;
/** Height of the bar on phones, where it floats above the tabs, in px. */
export const MOBILE_MINI_PLAYER_HEIGHT = 56;

/** The name and, under it, the artists or show; links on desktop, plain text where the whole bar is a button. */
const NowPlayingLines: FC<{ item: BaseItemDto; isLinked: boolean }> = ({ item, isLinked }) => {
    const { title, subtitle } = getNowPlayingText(item);
    return (
        <Box sx={{ minWidth: 0, ml: 1.5, textAlign: 'left' }}>
            <Typography noWrap sx={{ fontWeight: 700, fontSize: '0.95rem' }}>
                <TextLinkOrSpan {...title} isLinked={isLinked} />
            </Typography>
            {subtitle.length > 0 && (
                <Typography noWrap sx={{ color: 'text.secondary', fontSize: '0.8rem' }}>
                    {subtitle.map((part, index) => (
                        <Fragment key={`${part.text}-${part.link?.Id ?? ''}`}>
                            {index > 0 && ', '}
                            <TextLinkOrSpan {...part} isLinked={isLinked} />
                        </Fragment>
                    ))}
                </Typography>
            )}
        </Box>
    );
};

const openNowPlaying = () => {
    void appRouter.showNowPlaying();
};

/** Now playing, opened on its lyrics. */
const openLyrics = () => {
    void appRouter.show('queue?panel=lyrics');
};

const DesktopBar: FC<{ state: PlayerSnapshot; item: BaseItemDto }> = ({ state, item }) => (
    <>
        <Box sx={{ display: 'flex', alignItems: 'center', minWidth: 0, pr: 2 }}>
            <Artwork item={item} size={56} />
            <NowPlayingLines item={item} isLinked />
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: 0 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', '&& > * + *': { marginLeft: '8px' } }}>
                <ShuffleButton state={state} />
                <PreviousButton />
                <PlayPauseButton isPaused={state.isPaused} size={40} />
                <NextButton />
                <RepeatButton state={state} />
            </Box>
            <Box sx={{ width: '100%', maxWidth: 600 }}>
                <SeekBar state={state} />
            </Box>
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', minWidth: 0, pl: 2 }}>
            {hasLyrics(item) && (
                <PlayerButton label={globalize.translate('Lyrics')} onClick={openLyrics}>
                    <LyricsRounded />
                </PlayerButton>
            )}
            <VolumeControl state={state} />
            <MyListButton item={item} />
            <MoreButton item={item} />
            <PlayerButton label={globalize.translate('LanternNowPlaying')} onClick={openNowPlaying}>
                <OpenInFullRounded />
            </PlayerButton>
        </Box>
    </>
);

const MobileBar: FC<{ state: PlayerSnapshot; item: BaseItemDto }> = ({ state, item }) => {
    const { title } = getNowPlayingText(item);
    const progress = state.runtimeTicks ? Math.min(100, (state.positionTicks / state.runtimeTicks) * 100) : 0;

    return (
        <>
            <ButtonBase
                onClick={openNowPlaying}
                aria-label={`${globalize.translate('LanternNowPlaying')}: ${title.text}`}
                sx={{ flexGrow: 1, minWidth: 0, height: '100%', justifyContent: 'flex-start', pl: 1, borderRadius: '8px' }}
            >
                <Artwork item={item} size={40} />
                <NowPlayingLines item={item} isLinked={false} />
            </ButtonBase>
            <Box sx={{ display: 'flex', alignItems: 'center', flexShrink: 0, pr: 0.5 }}>
                <PlayerButton label={globalize.translate(state.isPaused ? 'Play' : 'ButtonPause')} onClick={playerActions.playPause}>
                    {state.isPaused ? <PlayArrowRounded /> : <PauseRounded />}
                </PlayerButton>
                <PlayerButton label={globalize.translate('ButtonNextTrack')} onClick={playerActions.next}>
                    <SkipNextRounded />
                </PlayerButton>
            </Box>
            <LinearProgress
                variant='determinate'
                value={progress}
                aria-hidden
                sx={{ position: 'absolute', left: 8, right: 8, bottom: 0, height: 2, bgcolor: 'action.hover' }}
            />
        </>
    );
};

/**
 * The mini-player: what's playing and its controls, along the bottom of every page that allows it. A full-width bar
 * on desktop; on phones a card floating above the tabs, opening Now playing when tapped. Not shown on TV.
 */
const NowPlayingBar: FC = () => {
    const layout = useLayoutMode();
    const state = usePlayerState();
    const isShown = shouldShowMiniPlayer(state, layout);
    // Keep the last item on screen while the bar slides away
    const lastShown = useRef<{ state: PlayerSnapshot; item: BaseItemDto }>();
    if (isShown && state.item) lastShown.current = { state, item: state.item };
    const shown = lastShown.current;
    const isMobile = layout === 'mobile';

    return (
        <Slide direction='up' in={isShown && Boolean(shown)} mountOnEnter unmountOnExit appear={false}>
            <Box
                component='section'
                aria-label={globalize.translate('LanternNowPlaying')}
                className='lanternMiniPlayer'
                sx={isMobile ? {
                    position: 'fixed',
                    left: 8,
                    right: 8,
                    bottom: `calc(${BOTTOM_NAV_HEIGHT + 8}px + env(safe-area-inset-bottom))`,
                    zIndex: 'appBar',
                    height: MOBILE_MINI_PLAYER_HEIGHT,
                    display: 'flex',
                    alignItems: 'center',
                    borderRadius: '8px',
                    bgcolor: 'background.paper',
                    backgroundImage: 'linear-gradient(rgba(255, 255, 255, 0.08), rgba(255, 255, 255, 0.08))',
                    boxShadow: 6
                } : {
                    position: 'fixed',
                    left: 0,
                    right: 0,
                    bottom: 0,
                    zIndex: 'appBar',
                    height: MINI_PLAYER_HEIGHT,
                    px: 2,
                    display: 'grid',
                    gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.6fr) minmax(0, 1fr)',
                    alignItems: 'center',
                    bgcolor: 'background.paper',
                    borderTop: '1px solid',
                    borderColor: 'divider',
                    paddingBottom: 'env(safe-area-inset-bottom)'
                }}
            >
                {shown && (isMobile ?
                    <MobileBar state={shown.state} item={shown.item} /> :
                    <DesktopBar state={shown.state} item={shown.item} />)}
            </Box>
        </Slide>
    );
};

export default NowPlayingBar;
