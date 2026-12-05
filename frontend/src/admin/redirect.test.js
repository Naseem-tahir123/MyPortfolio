import { describe, expect, it } from 'vitest';
import { loginErrorMessage, redirectTarget } from './redirect';

describe('redirectTarget', () => {
    it('returns the original admin path with search and hash', () => {
        expect(redirectTarget({ pathname: '/admin/skills', search: '?q=1', hash: '#x' })).toBe('/admin/skills?q=1#x');
        expect(redirectTarget({ pathname: '/admin' })).toBe('/admin');
    });

    it('falls back to the dashboard for missing, non-admin or login paths', () => {
        expect(redirectTarget(undefined)).toBe('/admin');
        expect(redirectTarget({ pathname: '/' })).toBe('/admin');
        expect(redirectTarget({ pathname: '/administrator' })).toBe('/admin');
        expect(redirectTarget({ pathname: '//evil.example/admin' })).toBe('/admin');
        expect(redirectTarget({ pathname: '/admin/login' })).toBe('/admin');
    });
});

describe('loginErrorMessage', () => {
    const err = (status, data, headers = {}) => ({ response: { status, data, headers } });

    it('uses one generic message for bad credentials, ignoring the server detail', () => {
        expect(loginErrorMessage(err(401, { detail: 'No such user' }))).toBe('Invalid email or password.');
    });

    it('shows the 429 detail with the Retry-After wait', () => {
        const msg = loginErrorMessage(err(429, { detail: 'Too many login attempts. Try again later.' }, { 'retry-after': '600' }));
        expect(msg).toBe('Too many login attempts. Try again later. (about 10 minutes)');
        expect(loginErrorMessage(err(429, {}))).toBe('Too many login attempts. Try again later.');
    });

    it('has a fallback for network errors', () => {
        expect(loginErrorMessage(new Error('Network Error'))).toMatch(/connection/);
    });
});
