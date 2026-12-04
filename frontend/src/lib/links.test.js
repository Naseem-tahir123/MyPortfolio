import { describe, expect, it } from 'vitest';
import { safeHttpsUrl } from './links';

describe('safeHttpsUrl', () => {
    it('accepts https URLs', () => {
        expect(safeHttpsUrl('https://example.com/cv.pdf')).toBe('https://example.com/cv.pdf');
    });

    it.each([null, undefined, '', '   ', 'javascript:alert(1)', 'JAVASCRIPT:alert(1)', 'data:text/html,x', 'http://example.com', '/resume.pdf', 'not a url'])(
        'rejects %s',
        (value) => {
            expect(safeHttpsUrl(value)).toBeNull();
        }
    );
});
