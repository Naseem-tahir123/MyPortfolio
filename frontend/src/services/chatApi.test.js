import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const post = vi.fn();
vi.mock('axios', () => ({ default: { create: () => ({ post, get: vi.fn() }) } }));

const { streamChat } = await import('./chatApi');

const encoder = new TextEncoder();

// A Response whose body yields each string as its own chunk.
const sseResponse = (chunks, init = {}) =>
    new Response(
        new ReadableStream({
            start(controller) {
                chunks.forEach((c) => controller.enqueue(encoder.encode(c)));
                controller.close();
            },
        }),
        { status: 200, headers: { 'Content-Type': 'text/event-stream' }, ...init },
    );

const delta = (text) => `event: delta\ndata: ${JSON.stringify({ text })}\n\n`;
const done = (answer, finish_reason = 'stop') => `event: done\ndata: ${JSON.stringify({ answer, finish_reason })}\n\n`;

// fetch that never answers until its signal aborts.
const hangingFetch = () =>
    vi.fn((_url, { signal }) => new Promise((_resolve, reject) => {
        signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
    }));

beforeEach(() => post.mockReset());
afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

describe('streamChat', () => {
    it('posts to /chat/stream, reports deltas and resolves with done', async () => {
        const fetchMock = vi.fn().mockResolvedValue(sseResponse([delta('He built '), ': ping\n\n', delta('Arca'), done('He built Arca.')]));
        vi.stubGlobal('fetch', fetchMock);
        const deltas = [];

        const result = await streamChat({ question: 'Q', history: [{ role: 'user', content: 'hi' }], onDelta: (t) => deltas.push(t) });

        expect(result).toEqual({ answer: 'He built Arca.', finish_reason: 'stop' });
        expect(deltas).toEqual(['He built ', 'Arca']);
        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toMatch(/\/chat\/stream$/);
        expect(JSON.parse(init.body)).toEqual({ question: 'Q', history: [{ role: 'user', content: 'hi' }] });
    });

    it('rejects HTTP errors in the axios error shape, with Retry-After', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
            new Response('{"detail":"limit","code":"rate_limited"}', { status: 429, headers: { 'Retry-After': '120' } }),
        ));
        await expect(streamChat({ question: 'Q' })).rejects.toMatchObject({
            response: { status: 429, headers: { 'retry-after': '120' } },
        });
    });

    it('treats an error event as a 502, keeping the deltas already shown', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
            sseResponse([delta('Part'), 'event: error\ndata: {"detail":"x","code":"upstream_error"}\n\n']),
        ));
        const deltas = [];
        await expect(streamChat({ question: 'Q', onDelta: (t) => deltas.push(t) })).rejects.toMatchObject({ response: { status: 502 } });
        expect(deltas).toEqual(['Part']);
    });

    it('treats a stream that closes without done as a 502', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(sseResponse([delta('Part')])));
        await expect(streamChat({ question: 'Q' })).rejects.toMatchObject({ response: { status: 502 } });
    });

    it('falls back to POST /chat when the stream route is missing', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 404 })));
        post.mockResolvedValue({ data: { answer: 'From /chat.' } });

        await expect(streamChat({ question: 'Q', history: [] })).resolves.toEqual({ answer: 'From /chat.', finish_reason: 'stop' });
        expect(post).toHaveBeenCalledWith('/chat', { question: 'Q', history: [] }, expect.objectContaining({ timeout: 30000 }));
    });

    it('rejects with a timeout when no first byte arrives within 30 seconds', async () => {
        vi.useFakeTimers();
        vi.stubGlobal('fetch', hangingFetch());
        const pending = streamChat({ question: 'Q' });
        const check = expect(pending).rejects.toMatchObject({ code: 'timeout' });
        await vi.advanceTimersByTimeAsync(30_000);
        await check;
    });

    it('rejects with a timeout when the stream goes quiet for 20 seconds', async () => {
        vi.useFakeTimers();
        vi.stubGlobal('fetch', vi.fn((_url, { signal }) => Promise.resolve(new Response(new ReadableStream({
            start(controller) {
                controller.enqueue(encoder.encode(delta('Hi')));
                signal.addEventListener('abort', () => controller.error(new DOMException('Aborted', 'AbortError')));
            },
        }), { status: 200 }))));
        const deltas = [];
        const pending = streamChat({ question: 'Q', onDelta: (t) => deltas.push(t) });
        const check = expect(pending).rejects.toMatchObject({ code: 'timeout' });
        await vi.advanceTimersByTimeAsync(20_000);
        await check;
        expect(deltas).toEqual(['Hi']);
    });

    it('passes an abort from the caller through as an AbortError', async () => {
        vi.stubGlobal('fetch', hangingFetch());
        const controller = new AbortController();
        const pending = streamChat({ question: 'Q', signal: controller.signal });
        controller.abort();
        await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    });
});
