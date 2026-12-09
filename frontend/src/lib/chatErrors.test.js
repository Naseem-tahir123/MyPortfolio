import { describe, expect, it } from 'vitest';
import { chatErrorMessage, isAbortError } from './chatErrors';

const httpError = (status, headers = {}) => ({ response: { status, headers } });

describe('chatErrorMessage', () => {
    it('uses Retry-After for 429', () => {
        expect(chatErrorMessage(httpError(429, { 'retry-after': '90' }))).toMatch(/2 minutes/);
        expect(chatErrorMessage(httpError(429, { 'retry-after': '60' }))).toMatch(/1 minute\./);
        expect(chatErrorMessage(httpError(429, { 'retry-after': '7200' }))).toMatch(/about 2 hours/);
        expect(chatErrorMessage(httpError(429))).toMatch(/try again later/);
    });

    it('explains 422, network and server errors', () => {
        expect(chatErrorMessage(httpError(422))).toMatch(/1000 characters/);
        expect(chatErrorMessage(new Error('Network Error'))).toMatch(/connection/);
        expect(chatErrorMessage(httpError(502))).toMatch(/could not answer/);
    });

    it('explains timeouts from both clients', () => {
        expect(chatErrorMessage({ code: 'timeout' })).toMatch(/took too long/);
        expect(chatErrorMessage({ code: 'ECONNABORTED' })).toMatch(/took too long/);
    });

    it('recognises deliberate cancellation', () => {
        expect(isAbortError(new DOMException('Aborted', 'AbortError'))).toBe(true);
        expect(isAbortError({ name: 'CanceledError' })).toBe(true);
        expect(isAbortError(httpError(502))).toBe(false);
    });
});
