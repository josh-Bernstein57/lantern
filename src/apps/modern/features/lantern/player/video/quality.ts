import type { MediaSourceInfo } from '@jellyfin/sdk/lib/generated-client/models/media-source-info';
import type { MediaStream } from '@jellyfin/sdk/lib/generated-client/models/media-stream';
import type { TranscodingInfo } from '@jellyfin/sdk/lib/generated-client/models/transcoding-info';

/** What's behind the picture and sound, each with words of its own (`LanternQuality<cause>` and `…Help`). */
export type QualityCause =
    | 'Original' | 'Limit' | 'Subtitles' | 'Device' | 'Range' | 'Audio' | 'Container' | 'Failed' | 'Converted'
    | 'SmallFile' | 'ThinFile';

/** What can be done about it from here. */
export type QualityFix = 'FullQuality' | 'SubtitlesOff';

export interface QualityFinding {
    cause: QualityCause;
    fix?: QualityFix;
    /** Filled into the words, in order. */
    values: string[];
}

const DEVICE_REASONS = [
    'VideoCodecNotSupported', 'VideoProfileNotSupported', 'VideoLevelNotSupported', 'VideoResolutionNotSupported',
    'VideoBitDepthNotSupported', 'VideoFramerateNotSupported', 'RefFramesNotSupported', 'AnamorphicVideoNotSupported',
    'InterlacedVideoNotSupported', 'VideoCodecTagNotSupported', 'VideoRotationNotSupported', 'UnknownVideoStreamInfo'
];

export const formatBitrate = (bitrate: number) => {
    if (bitrate < 1000000) return `${Math.round(bitrate / 1000)} kbps`;
    return `${(bitrate / 1000000).toFixed(bitrate >= 10000000 ? 0 : 1)} Mbps`;
};

const codecName = (stream?: MediaStream) => ({
    hevc: 'HEVC (H.265)', h264: 'H.264', av1: 'AV1', vp9: 'VP9', vc1: 'VC-1', mpeg2video: 'MPEG-2', eac3: 'Dolby Digital Plus',
    ac3: 'Dolby Digital', truehd: 'Dolby TrueHD', dts: 'DTS'
}[stream?.Codec?.toLowerCase() ?? ''] ?? stream?.Codec?.toUpperCase() ?? '?');

/** Enough for a clean picture in H.264, in bits for each pixel of each second. HEVC and AV1 need about half. */
const THIN_BITS = 1.2;

/** A file that looks poor however it's played: few pixels, or too little data for them. */
function getFileFinding(video?: MediaStream): QualityFinding | undefined {
    if (!video?.Width || !video.Height) return undefined;
    const size = `${video.Width}×${video.Height}`;
    if (video.Width < 1200 && video.Height < 700) return { cause: 'SmallFile', values: [ size ] };
    const isEfficient = /hevc|h265|av1|vp9/i.test(video.Codec ?? '');
    const needed = video.Width * video.Height * THIN_BITS * (isEfficient ? 0.5 : 1);
    if (video.BitRate && video.BitRate < needed) return { cause: 'ThinFile', values: [ formatBitrate(video.BitRate), size ] };
    return undefined;
}

interface QualityInput {
    /** What the server is doing to it, if anything. */
    transcoding?: TranscodingInfo | null;
    source?: MediaSourceInfo | null;
    audioIndex?: number;
    /** Subtitles are on. */
    hasSubtitles: boolean;
}

/** Why the picture is converted, from the server's own reasons, what harms it most first. */
function getPictureFindings(transcoding: TranscodingInfo, source: MediaSourceInfo | null | undefined, video: MediaStream | undefined, hasSubtitles: boolean) {
    const reasons = (transcoding.TranscodeReasons ?? []) as string[];
    const has = (...names: string[]) => names.some(name => reasons.includes(name));
    const fileRate = source?.Bitrate ?? video?.BitRate ?? 0;
    const candidates: [boolean, QualityFinding][] = [
        [
            has('ContainerBitrateExceedsLimit', 'VideoBitrateNotSupported'),
            { cause: 'Limit', fix: 'FullQuality', values: [ formatBitrate(fileRate), formatBitrate(transcoding.Bitrate ?? 0) ] }
        ],
        [ has('SubtitleCodecNotSupported') && hasSubtitles, { cause: 'Subtitles', fix: 'SubtitlesOff', values: [] } ],
        [ has('VideoRangeTypeNotSupported'), { cause: 'Range', values: [] } ],
        [ has(...DEVICE_REASONS), { cause: 'Device', values: [ codecName(video) ] } ],
        [ has('DirectPlayError'), { cause: 'Failed', values: [] } ]
    ];
    const findings = candidates.filter(([ applies ]) => applies).map(([ , finding ]) => finding);
    return findings.length ? findings : [ { cause: 'Converted', values: [] } satisfies QualityFinding ];
}

/** Why a video looks (or sounds) the way it does, in the order that matters. */
export function explainQuality({ transcoding, source, audioIndex, hasSubtitles }: QualityInput): QualityFinding[] {
    const streams = source?.MediaStreams ?? [];
    const video = streams.find(stream => stream.Type === 'Video');
    const file = getFileFinding(video);
    const findings: QualityFinding[] = [];

    if (transcoding?.VideoCodec && !transcoding.IsVideoDirect) {
        findings.push(...getPictureFindings(transcoding, source, video, hasSubtitles));
    }
    if (transcoding?.AudioCodec && !transcoding.IsAudioDirect) {
        const tracks = streams.filter(stream => stream.Type === 'Audio');
        findings.push({ cause: 'Audio', values: [ codecName(tracks.find(track => track.Index === audioIndex) ?? tracks[0]) ] });
    }
    const isUntouched = !findings.length;
    if (file) findings.push(file);
    if (!transcoding) findings.push({ cause: 'Original', values: [] });
    // Only the wrapping changed: the picture and sound are the file's own
    else if (isUntouched) findings.push({ cause: 'Container', values: [] });
    return findings;
}

/** The converted picture against the file's: "3840×2160 → 1920×1080". */
export function describeConversion(transcoding: TranscodingInfo | null | undefined, source?: MediaSourceInfo | null) {
    const video = source?.MediaStreams?.find(stream => stream.Type === 'Video');
    if (!transcoding?.Width || transcoding.IsVideoDirect || !video?.Width || video.Width === transcoding.Width) return undefined;
    return `${video.Width}×${video.Height} → ${transcoding.Width}×${transcoding.Height}`;
}
