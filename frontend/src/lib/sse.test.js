import { describe, expect, it } from 'vitest';
import { createSSEParser } from './sse';

const STREAM =
    'event: delta\ndata: {"text":"Hi "}\n\n' +
    ': ping\n\n' +
    'event: delta\ndata: {"text":"there"}\n\n' +
    'event: done\ndata: {"answer":"Hi there","finish_reason":"stop"}\n\n';

const EXPECTED = [
    { event: 'delta', data: '{"text":"Hi "}' },
    { event: 'delta', data: '{"text":"there"}' },
    { event: 'done', data: '{"answer":"Hi there","finish_reason":"stop"}' },
];

const parseInChunks = (text, size) => {
    const events = [];
    const parser = createSSEParser((e) => events.push(e));
    for (let i = 0; i < text.length; i += size) parser.push(text.slice(i, i + size));
    parser.end();
    return events;
};

describe('createSSEParser', () => {
    it('parses a whole stream and ignores comments', () => {
        expect(parseInChunks(STREAM, STREAM.length)).toEqual(EXPECTED);
    });

    it('gives the same events when fed one character at a time', () => {
        expect(parseInChunks(STREAM, 1)).toEqual(EXPECTED);
    });

    it('handles CRLF line endings, including a CR/LF split across chunks', () => {
        const crlf = STREAM.replace(/\n/g, '\r\n');
        expect(parseInChunks(crlf, crlf.length)).toEqual(EXPECTED);
        expect(parseInChunks(crlf, 1)).toEqual(EXPECTED);
        expect(parseInChunks(crlf, 7)).toEqual(EXPECTED);
    });

    it('dispatches a final event without a trailing blank line on end()', () => {
        expect(parseInChunks('event: done\ndata: {"answer":"x"}', 5)).toEqual([{ event: 'done', data: '{"answer":"x"}' }]);
    });

    it('defaults the event name to message and joins multi-line data', () => {
        expect(parseInChunks('data: a\ndata: b\n\n', 3)).toEqual([{ event: 'message', data: 'a\nb' }]);
    });
});
