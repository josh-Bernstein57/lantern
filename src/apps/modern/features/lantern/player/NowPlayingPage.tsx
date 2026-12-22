import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import LyricsRounded from '@mui/icons-material/LyricsRounded';
import MovieRounded from '@mui/icons-material/MovieRounded';
import MusicNoteRounded from '@mui/icons-material/MusicNoteRounded';
import QueueMusicRounded from '@mui/icons-material/QueueMusicRounded';
import SubtitlesRounded from '@mui/icons-material/SubtitlesRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import GlobalStyles from '@mui/material/GlobalStyles';
import IconButton from '@mui/material/IconButton';
import type { Theme } from '@mui/material/styles';
import Typography from '@mui/material/Typography';
import React, { type FC, Fragment, type ReactNode, type RefObject, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { clearBackdrop } from 'components/backdrop/backdrop';
import focusManager from 'components/focusManager';
import { playbackManager } from 'components/playback/playbackmanager';
import Page from 'components/Page';
import { appRouter } from 'components/router/appRouter';
import { type UiLayout, useLayoutMode } from 'components/ui';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import { TV } from 'themes/lantern/tokens';

import { getBlurredImage, getCardImage } from '../utils/itemImage';
import { hasLyrics } from './lyrics';
import LyricsPanel from './LyricsPanel';
import { getNowPlayingText, type TextPart } from './nowPlayingText';
import { getActivePanel, getInitialPanel, type NowPlayingPanel } from './panels';
import {
    MoreButton, MyListButton, NextButton, PlayerButton, PlayPauseButton, PreviousButton, RepeatButton, SeekBar,
    ShuffleButton, TextLinkOrSpan, TvSeekBar, VolumeControl
} from './PlayerControls';
import { type PlayerSnapshot, playerActions, usePlayerState } from './playerStore';
import { usePlayQueue } from './playQueue';
import QueueList from './QueueList';
import { TrackLists } from './video/TrackSheet';
import { useVideoPlayer } from './video/useVideoPlayer';

const fill = { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' } as const;

const isVideoItem = (item: BaseItemDto) => item.MediaType === 'Video';

/** The artwork, blurred by the server and stretched over the page, darkened so the controls read. */
const Background: FC<{ item: BaseItemDto; isFixed: boolean }> = ({ item, isFixed }) => {
    const { api } = useApi();
    const url = useMemo(() => getBlurredImage(api, item), [ api, item ]);
    return (
        <Box aria-hidden sx={{ ...fill, position: isFixed ? 'fixed' : 'absolute', overflow: 'hidden', bgcolor: '#000', zIndex: 0 }}>
            {url && (
                <Box component='img' src={url} alt='' sx={{ ...fill, objectFit: 'cover', transform: 'scale(1.15)', opacity: 0.75 }} />
            )}
            <Box sx={{ ...fill, backgroundImage: 'linear-gradient(rgba(0, 0, 0, 0.35), rgba(0, 0, 0, 0.8))' }} />
        </Box>
    );
};

/** The artwork, large: square for music, wide for a video; a note or a film when there's none. */
const BigArtwork: FC<{ item: BaseItemDto; size: string }> = ({ item, size }) => {
    const { api } = useApi();
    const isVideo = isVideoItem(item);
    const image = useMemo(() => getCardImage(api, item, isVideo ? 'landscape' : 'square', 800), [ api, isVideo, item ]);
    return (
        <Box
            sx={{
                position: 'relative',
                width: size,
                height: isVideo ? `calc(${size} * 9 / 16)` : size,
                flexShrink: 0,
                borderRadius: '8px',
                overflow: 'hidden',
                bgcolor: 'rgba(255, 255, 255, 0.08)',
                boxShadow: '0 16px 64px rgba(0, 0, 0, 0.6)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'rgba(255, 255, 255, 0.5)'
            }}
        >
            {image && <Box component='img' src={image.url} alt='' sx={{ ...fill, objectFit: 'cover' }} />}
            {!image && isVideo && <MovieRounded sx={{ fontSize: `calc(${size} * 0.25)` }} />}
            {!image && !isVideo && <MusicNoteRounded sx={{ fontSize: `calc(${size} * 0.4)` }} />}
        </Box>
    );
};

const Links: FC<{ parts: TextPart[] }> = ({ parts }) => (
    <>
        {parts.map((part, index) => (
            <Fragment key={`${part.text}-${part.link?.Id ?? ''}`}>
                {index > 0 && ', '}
                <TextLinkOrSpan {...part} isLinked />
            </Fragment>
        ))}
    </>
);

/** The song, its artists and its album, each leading to its page; for a video, its show or name over the rest. */
const TrackInfo: FC<{ item: BaseItemDto; layout: UiLayout; action?: ReactNode }> = ({ item, layout, action }) => {
    const { title, subtitle } = getNowPlayingText(item);
    const album: TextPart | undefined = item.Type === 'Audio' && item.Album ? {
        text: item.Album,
        link: item.AlbumId ? { Id: item.AlbumId, Name: item.Album, Type: 'MusicAlbum', ServerId: item.ServerId } : undefined
    } : undefined;
    const isTv = layout === 'tv';

    return (
        <Box sx={{ display: 'flex', alignItems: 'flex-end', width: '100%', minWidth: 0 }}>
            <Box sx={{ minWidth: 0, flexGrow: 1 }}>
                <Typography
                    component='h1'
                    sx={{
                        fontWeight: 800,
                        overflow: 'hidden',
                        fontSize: { tv: '1.9rem', desktop: '2rem', mobile: '1.5rem' }[layout],
                        lineHeight: 1.2,
                        // Two lines for long names, then an ellipsis
                        whiteSpace: 'normal',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical'
                    }}
                >
                    {isVideoItem(item) ? title.text : item.Name}
                </Typography>
                {subtitle.length > 0 && (
                    <Typography noWrap sx={{ fontSize: isTv ? '1.2rem' : '1.05rem', color: 'rgba(255, 255, 255, 0.85)' }}>
                        <Links parts={subtitle} />
                    </Typography>
                )}
                {album && (
                    <Typography noWrap sx={{ fontSize: isTv ? '1rem' : '0.9rem', color: 'text.secondary' }}>
                        <Links parts={[ album ]} />
                    </Typography>
                )}
            </Box>
            {action}
        </Box>
    );
};

/** Shuffle, previous, play or pause, next, repeat. */
const MainControls: FC<{ state: PlayerSnapshot; layout: UiLayout; playRef?: RefObject<HTMLButtonElement> }> = ({ state, layout, playRef }) => {
    const size = layout === 'mobile' ? 'medium' : 'large';
    return (
        <Box
            role='group'
            aria-label={globalize.translate('HeaderPlayback')}
            sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: layout === 'tv' ? '2.5rem' : '2rem',
                '&& > * + *': { marginLeft: layout === 'mobile' ? '12px' : '20px' }
            }}
        >
            <ShuffleButton state={state} size={size} />
            <PreviousButton size={size} />
            <PlayPauseButton isPaused={state.isPaused} size={{ tv: 88, desktop: 72, mobile: 64 }[layout]} buttonRef={playRef} />
            <NextButton size={size} />
            <RepeatButton state={state} size={size} />
        </Box>
    );
};

interface PanelTabsProps {
    panel?: NowPlayingPanel;
    isLyricsAvailable: boolean;
    isVideo: boolean;
    isTv: boolean;
    onChange: (panel: NowPlayingPanel) => void;
}

/** Up next and Lyrics, above the panel on desktop and TV. */
const PanelTabs: FC<PanelTabsProps> = ({ panel, isLyricsAvailable, isVideo, isTv, onChange }) => {
    const tab = (id: NowPlayingPanel, label: string) => (
        <Button
            color='inherit'
            size={isTv ? 'large' : 'medium'}
            aria-pressed={panel === id}
            onClick={() => onChange(id)}
            sx={{
                fontWeight: 700,
                fontSize: isTv ? '1.35rem' : '1rem',
                opacity: panel === id ? 1 : 0.6,
                borderBottom: '2px solid',
                borderColor: panel === id ? 'primary.main' : 'transparent',
                borderRadius: '4px 4px 0 0'
            }}
        >
            {label}
        </Button>
    );
    return (
        <Box sx={{ display: 'flex', mb: 2, '&& > * + *': { marginLeft: '8px' } }}>
            {tab('queue', globalize.translate('LanternUpNext'))}
            {isLyricsAvailable && tab('lyrics', globalize.translate('Lyrics'))}
            {isVideo && tab('tracks', globalize.translate('LanternAudioAndSubtitles'))}
        </Box>
    );
};

/** Back to where Now playing was opened from. */
const onClose = () => {
    void appRouter.back();
};

const CloseButton: FC = () => (
    <IconButton aria-label={globalize.translate('ButtonBack')} title={globalize.translate('ButtonBack')} onClick={onClose} sx={{ color: 'inherit' }}>
        <ExpandMoreRounded sx={{ fontSize: '2rem' }} />
    </IconButton>
);

/** Leaves the page when playback ends, as the existing page does. */
function useLeaveWhenStopped(item: BaseItemDto | undefined) {
    const hadItem = useRef(false);
    useEffect(() => {
        if (item) {
            hadItem.current = true;
        } else if (hadItem.current) {
            hadItem.current = false;
            void appRouter.back();
        }
    }, [ item ]);
}

/** Space plays and pauses, unless a button or field has it. */
function useSpaceToPlayPause() {
    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            const target = event.target as HTMLElement | null;
            if (event.key !== ' ' || event.defaultPrevented || target?.closest('button, input, textarea, select, a, [role=slider]')) return;
            event.preventDefault();
            playerActions.playPause();
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, []);
}

/** "Now playing", or the device it plays on when that's another one. */
function getHeading(state: PlayerSnapshot) {
    const deviceName = state.isLocalPlayer ? undefined : playbackManager.getPlayerInfo()?.deviceName;
    return deviceName ? globalize.translate('LanternRemoteVideo', deviceName) : globalize.translate('LanternNowPlaying');
}

/** Audio and subtitles of a video, chosen on the device that plays it. */
const TracksPanel: FC<{ isTv: boolean }> = ({ isTv }) => {
    const info = useVideoPlayer();
    return <TrackLists info={info} isTv={isTv} />;
};

interface LayoutProps {
    item: BaseItemDto;
    state: PlayerSnapshot;
    isVideo: boolean;
    panel?: NowPlayingPanel;
    isLyricsAvailable: boolean;
    setPanel: (panel: NowPlayingPanel | undefined) => void;
    panelContent: ReactNode;
}

const overlaySx = {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    // Over the shell's bars, under menus and dialogs
    zIndex: (theme: Theme) => theme.zIndex.appBar + 1,
    color: 'text.primary',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden'
} as const;

/** The existing pages' room for the old now-playing bar (`.page`, `!important`), taken away here. */
const NO_PAGE_PADDING = '#lanternNowPlayingPage.page { padding-bottom: 0 !important; }';

const scrollerSx = { flexGrow: 1, minHeight: 0, overflowY: 'auto', position: 'relative' } as const;

const DesktopLayout: FC<LayoutProps> = ({ item, state, isVideo, panel, isLyricsAvailable, setPanel, panelContent }) => (
    <Box data-theme='dark' sx={overlaySx}>
        <Background item={item} isFixed={false} />
        <Box sx={{ position: 'relative', display: 'flex', alignItems: 'center', px: '24px', pt: '16px' }}>
            <CloseButton />
            <Typography variant='overline' component='p' sx={{ ml: 1, fontWeight: 700, letterSpacing: '0.12em' }}>
                {getHeading(state)}
            </Typography>
        </Box>
        <Box sx={{ position: 'relative', display: 'flex', flexGrow: 1, minHeight: 0, px: '48px', pb: '32px' }}>
            <Box sx={{ flex: '1 1 0', minWidth: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Box sx={{ width: 'min(52vh, 36vw)', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                    <BigArtwork item={item} size='min(52vh, 36vw)' />
                    <Box sx={{ width: '100%', mt: '28px' }}>
                        <TrackInfo item={item} layout='desktop' action={<MyListButton item={item} />} />
                    </Box>
                    <Box sx={{ width: '100%', mt: '12px' }}>
                        <SeekBar state={state} timesBelow />
                    </Box>
                    <Box sx={{ mt: '4px' }}>
                        <MainControls state={state} layout='desktop' />
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', mt: '12px' }}>
                        <VolumeControl state={state} isSliderAlwaysShown />
                        <MoreButton item={item} />
                    </Box>
                </Box>
            </Box>
            <Box sx={{ flex: '0 0 clamp(340px, 34vw, 560px)', minWidth: 0, display: 'flex', flexDirection: 'column', ml: '48px' }}>
                <PanelTabs panel={panel} isLyricsAvailable={isLyricsAvailable} isVideo={isVideo} isTv={false} onChange={setPanel} />
                <Box data-queue-scroller sx={{ ...scrollerSx, pr: '8px' }}>
                    {panelContent}
                </Box>
            </Box>
        </Box>
    </Box>
);

const MobileLayout: FC<LayoutProps> = ({ item, state, isVideo, panel, isLyricsAvailable, setPanel, panelContent }) => {
    const toggle = (target: NowPlayingPanel) => setPanel(panel === target ? undefined : target);
    return (
        <Box data-theme='dark' sx={{ ...overlaySx, px: '16px', pt: 'env(safe-area-inset-top)', pb: 'calc(16px + env(safe-area-inset-bottom))' }}>
            <Background item={item} isFixed={false} />
            <Box sx={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 56, flexShrink: 0 }}>
                <CloseButton />
                <Typography variant='overline' component='p' sx={{ fontWeight: 700, letterSpacing: '0.12em' }}>
                    {getHeading(state)}
                </Typography>
                <MoreButton item={item} />
            </Box>
            <Box sx={{ position: 'relative', flexGrow: 1, minHeight: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', my: '12px' }}>
                {panel ? (
                    <Box data-queue-scroller sx={scrollerSx}>{panelContent}</Box>
                ) : (
                    <Box sx={{ display: 'flex', justifyContent: 'center' }}>
                        <BigArtwork item={item} size='min(84vw, 42vh)' />
                    </Box>
                )}
            </Box>
            <Box sx={{ position: 'relative', flexShrink: 0 }}>
                <TrackInfo item={item} layout='mobile' action={<MyListButton item={item} />} />
                <Box sx={{ mt: '8px' }}>
                    <SeekBar state={state} timesBelow />
                </Box>
                <MainControls state={state} layout='mobile' />
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: '12px' }}>
                    {isVideo && (
                        <PlayerButton label={globalize.translate('LanternAudioAndSubtitles')} isActive={panel === 'tracks'} onClick={() => toggle('tracks')}>
                            <SubtitlesRounded />
                        </PlayerButton>
                    )}
                    {isLyricsAvailable && (
                        <PlayerButton label={globalize.translate('Lyrics')} isActive={panel === 'lyrics'} onClick={() => toggle('lyrics')}>
                            <LyricsRounded />
                        </PlayerButton>
                    )}
                    {!isVideo && !isLyricsAvailable && <Box sx={{ width: 40 }} />}
                    <VolumeControl state={state} isSliderAlwaysShown />
                    <PlayerButton label={globalize.translate('LanternUpNext')} isActive={panel === 'queue'} onClick={() => toggle('queue')}>
                        <QueueMusicRounded />
                    </PlayerButton>
                </Box>
            </Box>
        </Box>
    );
};

const TvLayout: FC<LayoutProps & { playRef: RefObject<HTMLButtonElement> }> = ({ item, state, isVideo, panel, isLyricsAvailable, setPanel, panelContent, playRef }) => (
    <Box
        data-theme='dark'
        // Up and Down stay on the page; Left from the controls still reaches the menu
        className='focuscontainer-y'
        // Exactly one screen: TV focus scrolls the window to centre a button whenever the page can scroll
        sx={{ position: 'relative', color: 'text.primary', height: '100vh', mt: `-${TV.safeAreaY}`, mb: `-${TV.safeAreaY}` }}
    >
        <Background item={item} isFixed />
        <Box
            sx={{
                position: 'relative',
                display: 'flex',
                height: '100vh',
                boxSizing: 'border-box',
                py: TV.safeAreaY,
                pr: TV.safeAreaX,
                pl: '3vw'
            }}
        >
            <Box sx={{ flex: '1 1 0', minWidth: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Box sx={{ width: '34vh', minWidth: '40%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                    <BigArtwork item={item} size='34vh' />
                    <Box sx={{ width: '100%', mt: '2vh' }}>
                        <TrackInfo item={item} layout='tv' />
                    </Box>
                    <Box sx={{ width: '100%', mt: '2vh' }}>
                        <TvSeekBar state={state} />
                    </Box>
                    <Box sx={{ mt: '1vh' }}>
                        <MainControls state={state} layout='tv' playRef={playRef} />
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', mt: '1vh' }}>
                        <MyListButton item={item} />
                        <MoreButton item={item} />
                    </Box>
                </Box>
            </Box>
            <Box sx={{ flex: '0 0 46vw', minWidth: 0, display: 'flex', flexDirection: 'column', ml: '3vw' }}>
                <PanelTabs panel={panel} isLyricsAvailable={isLyricsAvailable} isVideo={isVideo} isTv onChange={setPanel} />
                <Box data-queue-scroller sx={{ ...scrollerSx, px: '8px', py: '4px' }}>
                    {panelContent}
                </Box>
            </Box>
        </Box>
    </Box>
);

/** Opened with nothing playing (a link, or after a reload): a way back. On TV, Back takes focus. */
const NothingPlaying: FC<{ isTv: boolean }> = ({ isTv }) => {
    const backRef = useRef<HTMLButtonElement>(null);
    useEffect(() => {
        if (isTv && backRef.current) focusManager.focus(backRef.current);
    }, [ isTv ]);
    return (
        <Box
            data-theme='dark'
            sx={{ minHeight: '60vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'text.primary' }}
        >
            <Typography variant='h5' component='p' sx={{ mb: 2 }}>{globalize.translate('LanternNothingPlaying')}</Typography>
            <Button ref={backRef} variant='contained' onClick={onClose}>{globalize.translate('ButtonBack')}</Button>
        </Box>
    );
};

/**
 * Now playing, full screen: the artwork large over a blurred copy of it, the song, its artists and album, the seek
 * bar and controls, and the queue or the lyrics beside them (on phones, in place of the artwork). On TV it is the
 * playback screen, inside the rail, with Play/Pause focused on arrival.
 */
const NowPlayingPage: FC = () => {
    const layout = useLayoutMode();
    const state = usePlayerState();
    const queue = usePlayQueue();
    const [ searchParams ] = useSearchParams();
    const [ panel, setPanel ] = useState(() => getInitialPanel(searchParams.get('panel'), layout));
    const playRef = useRef<HTMLButtonElement>(null);
    const { item } = state;
    const isTv = layout === 'tv';
    const isLyricsAvailable = hasLyrics(item);
    const isVideo = Boolean(item && isVideoItem(item));
    const activePanel = getActivePanel(panel, isLyricsAvailable, layout, isVideo);

    useLeaveWhenStopped(item);
    useSpaceToPlayPause();
    useEffect(() => {
        clearBackdrop(true);
    }, []);

    // On TV the remote starts on Play/Pause
    const hasItem = Boolean(item);
    const hasFocused = useRef(false);
    useEffect(() => {
        if (!isTv || !hasItem || hasFocused.current || !playRef.current) return;
        hasFocused.current = true;
        focusManager.focus(playRef.current);
    }, [ hasItem, isTv ]);

    let content;
    if (!item) {
        content = <NothingPlaying isTv={isTv} />;
    } else {
        let panelContent;
        if (activePanel === 'lyrics') panelContent = <LyricsPanel item={item} positionTicks={state.positionTicks} isTv={isTv} />;
        else if (activePanel === 'tracks') panelContent = <TracksPanel isTv={isTv} />;
        else panelContent = <QueueList queue={queue} isTv={isTv} />;
        const props: LayoutProps = { item, state, isVideo, panel: activePanel, isLyricsAvailable, setPanel, panelContent };
        if (isTv) content = <TvLayout {...props} playRef={playRef} />;
        else if (layout === 'mobile') content = <MobileLayout {...props} />;
        else content = <DesktopLayout {...props} />;
    }

    return (
        <Page
            id='lanternNowPlayingPage'
            className='lanternNowPlayingPage'
            title={globalize.translate('LanternNowPlaying')}
            isNowPlayingBarEnabled={false}
            isThemeMediaSupported
        >
            <GlobalStyles styles={NO_PAGE_PADDING} />
            {content}
        </Page>
    );
};

export default NowPlayingPage;
