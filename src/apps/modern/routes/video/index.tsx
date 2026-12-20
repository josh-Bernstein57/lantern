import Box from '@mui/material/Box/Box';
import Fade from '@mui/material/Fade/Fade';
import React, { lazy, Suspense, useRef, type FC, useEffect, useState } from 'react';

import RemotePlayButton from 'apps/modern/components/AppToolbar/RemotePlayButton';
import SyncPlayButton from 'apps/modern/components/AppToolbar/SyncPlayButton';
import AppToolbar from 'components/toolbar/AppToolbar';
import ViewManagerPage from 'components/viewManager/ViewManagerPage';
import { EventType } from 'constants/eventType';
import Events, { type Event } from 'utils/events';
import Typography from '@mui/material/Typography';

import { usePlayerSelector } from 'apps/modern/features/lantern/player/playerStore';
import { usesLanternVideoOsd } from 'apps/modern/features/lantern/player/video/videoOsd';
import layoutManager from 'components/layoutManager';

const LanternVideoPage = lazy(() => import('apps/modern/features/lantern/player/video/VideoOsdPage')
    .then(({ LanternVideoPage: Component }) => ({ default: Component })));

/**
 * Video player page component that renders mui controls for the top controls and the legacy view for everything else.
 */
const LegacyVideoPage: FC = () => {
    const documentRef = useRef<Document>(document);
    const [ isVisible, setIsVisible ] = useState(true);
    const [ videoTitle, setVideoTitle ] = useState<string>('');

    const onShowVideoOsd = (_e: Event, isShowing: boolean) => {
        setIsVisible(isShowing);
    };

    const onTitleChange = (_e: Event, title: string) => {
        setVideoTitle(title);
    };

    useEffect(() => {
        const doc = documentRef.current;

        if (doc) {
            Events.on(doc, EventType.SHOW_VIDEO_OSD, onShowVideoOsd);
            Events.on(doc, EventType.VIDEO_TITLE_CHANGE, onTitleChange);
        }

        return () => {
            if (doc) {
                Events.off(doc, EventType.SHOW_VIDEO_OSD, onShowVideoOsd);
                Events.off(doc, EventType.VIDEO_TITLE_CHANGE, onTitleChange);
            }
        };
    }, []);

    return (
        <>
            <Fade
                in={isVisible}
                easing='fade-out'
            >
                <Box
                    className='skinHeader skinHeader-withBackground skinHeader-blurred osdHeader'
                    sx={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        color: 'white',
                        pointerEvents: 'unset !important'
                    }}
                >
                    <AppToolbar
                        isDrawerAvailable={false}
                        isDrawerOpen={false}
                        isBackButtonAvailable
                        isUserMenuAvailable={false}
                        buttons={
                            <>
                                <SyncPlayButton />
                                <RemotePlayButton />
                            </>
                        }
                        className='videoOsd-appBar'
                    >
                        <Typography>{videoTitle}</Typography>
                    </AppToolbar>
                </Box>
            </Fade>

            <ViewManagerPage
                controller='playback/video/index'
                view='playback/video/index.html'
                type='video-osd'
                isFullscreen
                isNowPlayingBarEnabled={false}
                isThemeMediaSupported
            />
        </>
    );
};

/**
 * The video player: Lantern's controls with the Lantern interface on (the existing page with it off, and for live TV,
 * whose programme-time controls only that page has).
 */
const VideoPage: FC = () => {
    const isLanternItem = usePlayerSelector(state => usesLanternVideoOsd(state.item));

    if (!layoutManager.lantern || !isLanternItem) return <LegacyVideoPage />;
    return (
        <Suspense fallback={null}>
            <LanternVideoPage />
        </Suspense>
    );
};

export default VideoPage;
