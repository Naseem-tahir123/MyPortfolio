// Chat API: imported only by the lazily loaded ChatWidget, so the streaming
// client stays out of the main bundle.
import api, { resolvedBaseUrl } from './api';
import { FIRST_BYTE_TIMEOUT_MS, IDLE_TIMEOUT_MS } from '../lib/chatLimits';
import { createSSEParser } from '../lib/sse';

// Ask the AI assistant and wait for the whole answer. Fallback for streamChat.
export const askAI = async (question, history = [], signal) => {
    const response = await api.post('/chat', { question, history }, { signal, timeout: FIRST_BYTE_TIMEOUT_MS });
    return response.data;
};

// Same shape as an axios error, so chatErrorMessage handles both clients.
const httpError = (status, headers = {}) =>
    Object.assign(new Error(`Chat request failed with status ${status}`), { response: { status, headers } });

const timeoutError = () => Object.assign(new Error('Chat request timed out'), { code: 'timeout' });

const canStream = () =>
    typeof fetch === 'function' && typeof ReadableStream !== 'undefined' && typeof TextDecoder !== 'undefined';

/**
 * Ask the AI assistant and receive the answer as it is generated.
 *
 * Calls `onDelta(text)` for each streamed chunk and resolves with the final
 * `{ answer, finish_reason }`; the caller shows `answer` in place of the
 * streamed text. Rejects with an axios-shaped error ({ response: { status } })
 * for HTTP and stream errors, `{ code: 'timeout' }` when the server goes
 * quiet, or an AbortError when `signal` aborts. Falls back to askAI when the
 * stream endpoint or browser streaming is unavailable.
 */
export const streamChat = async ({ question, history = [], signal, onDelta }) => {
    const fallback = async () => {
        const data = await askAI(question, history, signal);
        return { answer: data.answer, finish_reason: 'stop' };
    };
    if (!canStream()) return fallback();

    const controller = new AbortController();
    const abort = () => controller.abort();
    if (signal?.aborted) abort();
    signal?.addEventListener('abort', abort, { once: true });

    let timedOut = false;
    let timer;
    const arm = (ms) => {
        clearTimeout(timer);
        timer = setTimeout(() => {
            timedOut = true;
            controller.abort();
        }, ms);
    };

    try {
        arm(FIRST_BYTE_TIMEOUT_MS);
        const response = await fetch(`${resolvedBaseUrl}/chat/stream`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
            body: JSON.stringify({ question, history }),
            signal: controller.signal,
        });
        if (response.status === 404 || response.status === 405) {
            clearTimeout(timer);
            return await fallback();
        }
        if (!response.ok) throw httpError(response.status, { 'retry-after': response.headers.get('Retry-After') });

        let result = null;
        let failed = false;
        const parser = createSSEParser(({ event, data }) => {
            if (result || failed) return;
            let payload;
            try {
                payload = JSON.parse(data);
            } catch {
                return;
            }
            if (event === 'delta' && typeof payload.text === 'string') onDelta?.(payload.text);
            else if (event === 'done' && typeof payload.answer === 'string') result = payload;
            else if (event === 'error') failed = true;
        });

        arm(IDLE_TIMEOUT_MS);
        if (response.body) {
            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            while (!result && !failed) {
                const { done, value } = await reader.read();
                if (done) break;
                arm(IDLE_TIMEOUT_MS);
                parser.push(decoder.decode(value, { stream: true }));
            }
            if (result || failed) reader.cancel().catch(() => {});
            else parser.push(decoder.decode());
        } else {
            parser.push(await response.text());
        }
        parser.end();

        // An error event, or a stream that closed without `done`, is an upstream failure.
        if (!result) throw httpError(502);
        return result;
    } catch (err) {
        if (timedOut) throw timeoutError();
        throw err;
    } finally {
        clearTimeout(timer);
        signal?.removeEventListener('abort', abort);
    }
};
