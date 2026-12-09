import { describe, expect, it } from 'vitest';
import { SKIP_UNDER_BYTES, fitWithin, prepareImage } from './imageResize';

describe('fitWithin', () => {
    it('scales the longer side down to the limit and keeps the ratio', () => {
        expect(fitWithin(4000, 2000)).toEqual({ width: 1600, height: 800 });
        expect(fitWithin(1000, 3000)).toEqual({ width: 533, height: 1600 });
    });

    it('never upscales', () => {
        expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
    });
});

describe('prepareImage', () => {
    it('returns small files untouched', async () => {
        const file = { size: SKIP_UNDER_BYTES, name: 'a.png', type: 'image/png' };
        expect(await prepareImage(file)).toBe(file);
    });

    it('returns the original when the browser cannot decode images', async () => {
        const file = { size: SKIP_UNDER_BYTES + 1, name: 'a.png', type: 'image/png' };
        expect(await prepareImage(file)).toBe(file); // no createImageBitmap in the test environment
    });
});
