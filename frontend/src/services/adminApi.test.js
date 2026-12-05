// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AxiosHeaders } from 'axios';
import adminApi, { attachCsrf, onUnauthorized, readCookie } from './adminApi';

const clearCookies = () => {
    document.cookie.split(';').forEach((c) => {
        const name = c.split('=')[0].trim();
        if (name) document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
    });
};

const config = (method) => ({ method, headers: new AxiosHeaders() });

describe('readCookie', () => {
    it('finds a cookie by exact name', () => {
        expect(readCookie('csrf_token', 'a=1; csrf_token=abc%3D; x_csrf_token=no')).toBe('abc=');
        expect(readCookie('csrf_token', 'x_csrf_token=no')).toBe('');
        expect(readCookie('csrf_token', '')).toBe('');
    });
});

describe('attachCsrf', () => {
    afterEach(clearCookies);

    it('sets X-CSRF-Token from the cookie on writes', () => {
        document.cookie = 'csrf_token=tok123; path=/';
        for (const method of ['post', 'patch', 'put', 'delete', 'POST']) {
            expect(attachCsrf(config(method)).headers.get('X-CSRF-Token')).toBe('tok123');
        }
    });

    it('does not send it on GET', () => {
        document.cookie = 'csrf_token=tok123; path=/';
        expect(attachCsrf(config('get')).headers.has('X-CSRF-Token')).toBe(false);
    });
});

describe('401 handling', () => {
    const failWith = (status, extra = {}) =>
        adminApi.get('/admin/projects', {
            ...extra,
            adapter: (cfg) =>
                Promise.reject(Object.assign(new Error(`HTTP ${status}`), { config: cfg, response: { status, config: cfg } })),
        });

    it('calls the unauthorized handler on 401 and still rejects', async () => {
        const handler = vi.fn();
        const off = onUnauthorized(handler);
        await expect(failWith(401)).rejects.toThrow();
        expect(handler).toHaveBeenCalledTimes(1);
        off();
    });

    it('ignores other statuses and requests marked skipAuthRedirect', async () => {
        const handler = vi.fn();
        const off = onUnauthorized(handler);
        await expect(failWith(403)).rejects.toThrow();
        await expect(failWith(401, { skipAuthRedirect: true })).rejects.toThrow();
        expect(handler).not.toHaveBeenCalled();
        off();
    });
});
