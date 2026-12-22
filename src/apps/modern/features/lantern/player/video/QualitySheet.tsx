import type { MediaSourceInfo } from '@jellyfin/sdk/lib/generated-client/models/media-source-info';
import { getSessionApi } from '@jellyfin/sdk/lib/utils/api/session-api';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import React, { type FC, useCallback, useMemo } from 'react';

import { playbackManager } from 'components/playback/playbackmanager';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { describeConversion, explainQuality, type QualityFinding, type QualityFix } from './quality';
import { SidePanel } from './TrackSheet';
import type { VideoPlayerInfo } from './useVideoPlayer';

/** The top of the existing quality menu: more than any file needs. */
const NO_LIMIT = 200000000;
const REFRESH_MS = 3000;

/** What the server is doing for this device now. */
const useTranscoding = () => {
    const { api } = useApi();
    const deviceId = api?.deviceInfo.id;
    return useQuery({
        queryKey: [ 'LanternPlaybackSession', deviceId ],
        queryFn: async ({ signal }) => {
            const { data } = await getSessionApi(api!).getSessions({ deviceId }, { signal });
            return (data.find(session => session.NowPlayingItem) ?? data[0])?.TranscodingInfo ?? null;
        },
        // A fix restarts the stream: follow it
        refetchInterval: REFRESH_MS,
        gcTime: 0,
        enabled: !!api
    });
};

const Finding: FC<{ finding: QualityFinding; onFix: (fix: QualityFix) => void; isTv: boolean }> = ({ finding, onFix, isTv }) => {
    const { cause, fix, values } = finding;
    const applyFix = useCallback(() => {
        if (fix) onFix(fix);
    }, [ fix, onFix ]);
    return (
        <Box component='li' sx={{ mb: 3 }}>
            <Typography component='h3' sx={{ fontWeight: 700, fontSize: isTv ? '1.25rem' : '1rem', mb: 0.5 }}>
                {globalize.translate(`LanternQuality${cause}`)}
            </Typography>
            <Typography sx={{ color: 'text.secondary', fontSize: isTv ? '1.1rem' : '0.9rem', lineHeight: 1.45 }}>
                {globalize.translate(`LanternQuality${cause}Help`, ...values)}
            </Typography>
            {fix && (
                <Button variant='contained' onClick={applyFix} sx={{ mt: 1.5 }}>
                    {globalize.translate(`LanternQualityFix${fix}`)}
                </Button>
            )}
        </Box>
    );
};

interface QualitySheetProps {
    info: VideoPlayerInfo;
    onClose: () => void;
    isTv: boolean;
}

/** "Why does this look bad?": what's happening to the picture and sound in plain words, with a button for what can be fixed here. */
const QualitySheet: FC<QualitySheetProps> = ({ info, onClose, isTv }) => {
    const { player } = info;
    const { data: transcoding, isPending } = useTranscoding();
    const source = playbackManager.currentMediaSource(player) as MediaSourceInfo | null;
    const hasSubtitles = info.subtitleIndex !== -1;
    const findings = useMemo(
        () => explainQuality({ transcoding, source, audioIndex: info.audioIndex, hasSubtitles }),
        [ hasSubtitles, info.audioIndex, source, transcoding ]
    );
    const conversion = describeConversion(transcoding, source);

    const onFix = useCallback((fix: QualityFix) => {
        if (fix === 'FullQuality') playbackManager.setMaxStreamingBitrate({ enableAutomaticBitrateDetection: false, maxBitrate: NO_LIMIT }, player);
        else playbackManager.setSubtitleStreamIndex(-1, player);
        onClose();
    }, [ onClose, player ]);

    return (
        <SidePanel title={globalize.translate('LanternWhyBad')} onClose={onClose} isTv={isTv}>
            {!isPending && (
                <Box component='ul' sx={{ listStyle: 'none', m: 0, p: 0 }}>
                    {findings.map(finding => <Finding key={finding.cause} finding={finding} onFix={onFix} isTv={isTv} />)}
                </Box>
            )}
            {conversion && <Typography sx={{ color: 'text.secondary', fontSize: isTv ? '1rem' : '0.85rem' }}>{conversion}</Typography>}
            {isTv && (
                <Button color='inherit' variant='outlined' onClick={onClose} sx={{ mt: 'auto', alignSelf: 'flex-start' }}>
                    {globalize.translate('ButtonClose')}
                </Button>
            )}
        </SidePanel>
    );
};

export default QualitySheet;
