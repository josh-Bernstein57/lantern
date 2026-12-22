import { ErrorTypes, Events } from 'hls.js/dist/hls.js';
import { describe, expect, it } from 'vitest';

import { HlsErrorTypes, HlsEvents } from './htmlMediaHelper';

describe('hls.js names', () => {
    it('match hls.js', () => {
        expect(Events).toMatchObject(HlsEvents);
        expect(ErrorTypes).toMatchObject(HlsErrorTypes);
    });
});
