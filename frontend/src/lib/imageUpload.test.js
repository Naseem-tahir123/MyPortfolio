import { describe, expect, it } from 'vitest';
import { MAX_IMAGE_BYTES, validateImageFile } from './imageUpload';

const file = (type, size = 1000) => ({ type, size });

describe('validateImageFile', () => {
    it('accepts JPEG, PNG and WebP within the size limit', () => {
        for (const type of ['image/jpeg', 'image/png', 'image/webp']) {
            expect(validateImageFile(file(type))).toBe('');
        }
        expect(validateImageFile(file('image/png', MAX_IMAGE_BYTES))).toBe('');
    });

    it('rejects SVG, GIF and non-images', () => {
        for (const type of ['image/svg+xml', 'image/gif', 'text/plain', '']) {
            expect(validateImageFile(file(type))).toMatch(/JPEG, PNG or WebP/);
        }
    });

    it('rejects files over 3 MB', () => {
        expect(validateImageFile(file('image/png', MAX_IMAGE_BYTES + 1))).toMatch(/3 MB/);
    });
});
