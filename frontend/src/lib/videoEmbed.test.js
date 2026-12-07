import { describe, expect, it } from 'vitest';
import { getVideoEmbed, isEmbeddable } from './videoEmbed';

describe('getVideoEmbed: allowlisted iframes', () => {
    it.each([
        'https://www.youtube.com/embed/dQw4w9WgXcQ',
        'https://www.youtube.com/embed/dQw4w9WgXcQ?start=30',
        'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
        'https://player.vimeo.com/video/76979871',
        'https://player.vimeo.com/video/76979871?h=abc123',
        'https://drive.google.com/file/d/1wP-RdbLc9Ke0AjGmTEIAx8HqWR0ihlwD/preview',
    ])('embeds %s in an iframe', (url) => {
        expect(getVideoEmbed(url)).toEqual({ kind: 'iframe', src: new URL(url).href });
    });
});

describe('getVideoEmbed: direct files', () => {
    it.each([
        'https://cdn.example.com/demo.mp4',
        'https://cdn.example.com/path/demo.WEBM',
        'https://cdn.example.com/demo.mp4?v=2',
    ])('plays %s in <video>', (url) => {
        expect(getVideoEmbed(url)?.kind).toBe('video');
    });

    it('does not embed a direct file over plain http', () => {
        expect(getVideoEmbed('http://cdn.example.com/demo.mp4')?.kind).toBe('link');
    });

    it('does not treat .mp4 in the query string as a direct file', () => {
        expect(getVideoEmbed('https://evil.example.com/page?file=demo.mp4')?.kind).toBe('link');
    });
});

describe('getVideoEmbed: non-allowlisted hosts become links', () => {
    it.each([
        'https://www.loom.com/embed/abc123',
        'https://youtube.com/embed/dQw4w9WgXcQ', // bare domain, not www
        'https://www.youtube.com/watch?v=dQw4w9WgXcQ', // watch page, not /embed/
        'https://youtu.be/dQw4w9WgXcQ',
        'https://vimeo.com/76979871',
        'https://player.vimeo.com/video/not-a-number',
        'https://www.youtube.com.evil.com/embed/dQw4w9WgXcQ',
        'https://evil.com/www.youtube.com/embed/dQw4w9WgXcQ',
        'http://www.youtube.com/embed/dQw4w9WgXcQ', // not HTTPS
        'https://www.youtube.com:8443/embed/dQw4w9WgXcQ', // non-default port
        'https://user:pass@www.youtube.com/embed/dQw4w9WgXcQ', // credentials
        'https://www.youtube.com/embed/../../redirect',
    ])('links (does not embed) %s', (url) => {
        const out = getVideoEmbed(url);
        expect(out?.kind).toBe('link');
        expect(isEmbeddable(url)).toBe(false);
    });
});

describe('getVideoEmbed: rejected input', () => {
    it.each([null, undefined, '', '   ', 'not a url', 'javascript:alert(1)', 'data:text/html,hi', 'ftp://x.com/a.mp4'])(
        'returns null for %s',
        (url) => {
            expect(getVideoEmbed(url)).toBeNull();
            expect(isEmbeddable(url)).toBe(false);
        }
    );
});
