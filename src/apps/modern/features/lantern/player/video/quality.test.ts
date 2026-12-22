import type { MediaSourceInfo } from '@jellyfin/sdk/lib/generated-client/models/media-source-info';
import type { TranscodingInfo } from '@jellyfin/sdk/lib/generated-client/models/transcoding-info';
import { describe, expect, it } from 'vitest';

import { describeConversion, explainQuality } from './quality';

const source = (video: object = {}, bitrate = 60_000_000) => ({
    Bitrate: bitrate,
    MediaStreams: [
        { Type: 'Video', Index: 0, Codec: 'hevc', Width: 3840, Height: 2160, BitRate: bitrate, ...video },
        { Type: 'Audio', Index: 1, Codec: 'aac' },
        { Type: 'Audio', Index: 2, Codec: 'truehd' }
    ]
} as MediaSourceInfo);

const explain = (reasons: string[] | null, info: object = {}, extra: object = {}) => explainQuality({
    transcoding: reasons && { VideoCodec: 'h264', AudioCodec: 'aac', IsAudioDirect: true, Bitrate: 8_000_000, TranscodeReasons: reasons, ...info } as TranscodingInfo,
    source: source(),
    hasSubtitles: false,
    ...extra
});
const causes = (...params: Parameters<typeof explain>) => explain(...params).map(({ cause }) => cause);

describe('explainQuality', () => {
    it('says when nothing is converted', () => {
        expect(causes(null)).toEqual([ 'Original' ]);
    });

    it('blames the file itself when it is small or thin', () => {
        expect(causes(null, {}, { source: source({ Width: 640, Height: 360 }) })).toEqual([ 'SmallFile', 'Original' ]);
        expect(causes(null, {}, { source: source({ BitRate: 2_000_000 }) })).toEqual([ 'ThinFile', 'Original' ]);
    });

    it('offers full quality for a limit, with both rates', () => {
        expect(explain([ 'ContainerBitrateExceedsLimit' ])).toEqual([ { cause: 'Limit', fix: 'FullQuality', values: [ '60 Mbps', '8.0 Mbps' ] } ]);
    });

    it('offers subtitles off only while they are on', () => {
        expect(explain([ 'SubtitleCodecNotSupported' ], {}, { hasSubtitles: true })).toEqual([ { cause: 'Subtitles', fix: 'SubtitlesOff', values: [] } ]);
        expect(causes([ 'SubtitleCodecNotSupported' ])).toEqual([ 'Converted' ]);
    });

    it('puts what harms the picture before the sound', () => {
        expect(explain([ 'AudioCodecNotSupported', 'VideoCodecNotSupported', 'VideoLevelNotSupported' ], { IsAudioDirect: false }, { audioIndex: 2 })).toEqual([
            { cause: 'Device', values: [ 'HEVC (H.265)' ] },
            { cause: 'Audio', values: [ 'Dolby TrueHD' ] }
        ]);
    });

    it('leaves the picture out of it when that is copied', () => {
        expect(causes([ 'AudioCodecNotSupported' ], { IsVideoDirect: true, IsAudioDirect: false })).toEqual([ 'Audio' ]);
        expect(causes([ 'ContainerNotSupported' ], { IsVideoDirect: true })).toEqual([ 'Container' ]);
    });
});

describe('describeConversion', () => {
    it('gives both sizes when the picture was made smaller', () => {
        expect(describeConversion({ Width: 1920, Height: 1080 }, source())).toBe('3840×2160 → 1920×1080');
        expect(describeConversion({ Width: 3840, Height: 2160 }, source())).toBeUndefined();
        expect(describeConversion(null, source())).toBeUndefined();
    });
});
