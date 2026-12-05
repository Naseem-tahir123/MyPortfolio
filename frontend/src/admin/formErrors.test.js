import { describe, expect, it } from 'vitest';
import { isHttpsOrEmpty, mapServerError } from './formErrors';

const httpError = (status, data) => ({ response: { status, data } });
const FIELDS = ['title', 'slug', 'live_url', 'tech_stack'];

describe('mapServerError', () => {
    it('maps 422 `errors` entries to their fields', () => {
        const err = httpError(422, {
            detail: 'live_url: URL must start with https://',
            code: 'validation_error',
            errors: [
                { field: 'live_url', message: 'URL must start with https://' },
                { field: 'tech_stack.2', message: 'Too long' },
            ],
        });
        const { fieldErrors, message } = mapServerError(err, FIELDS);
        expect(fieldErrors).toEqual({ live_url: 'URL must start with https://', tech_stack: 'Too long' });
        expect(message).toMatch(/attention/);
    });

    it('maps 409 codes to the named field', () => {
        const err = httpError(409, { detail: 'Slug already in use', code: 'slug_taken' });
        expect(mapServerError(err, FIELDS).fieldErrors).toEqual({ slug: 'Slug already in use' });
        const title = httpError(409, { detail: 'A project with this title already exists', code: 'title_taken' });
        expect(mapServerError(title, FIELDS).fieldErrors).toEqual({ title: 'A project with this title already exists' });
    });

    it('falls back to a field named in `detail`', () => {
        const err = httpError(422, { detail: 'live_url: bad scheme', code: 'validation_error' });
        expect(mapServerError(err, FIELDS).fieldErrors).toEqual({ live_url: 'bad scheme' });
    });

    it('returns a form-level message when no field matches', () => {
        expect(mapServerError(httpError(500, { detail: 'boom' }), FIELDS)).toEqual({ fieldErrors: {}, message: 'boom' });
        expect(mapServerError(new Error('Network Error'), FIELDS).message).toMatch(/reach the server/);
        expect(mapServerError(httpError(404, { detail: 'Project not found' }), FIELDS).message).toMatch(/no longer exists/);
    });
});

describe('isHttpsOrEmpty', () => {
    it('accepts https and empty, rejects other schemes', () => {
        expect(isHttpsOrEmpty('')).toBe(true);
        expect(isHttpsOrEmpty('  ')).toBe(true);
        expect(isHttpsOrEmpty('https://github.com/x')).toBe(true);
        expect(isHttpsOrEmpty('http://github.com/x')).toBe(false);
        expect(isHttpsOrEmpty('javascript:alert(1)')).toBe(false);
        expect(isHttpsOrEmpty('data:text/html,hi')).toBe(false);
        expect(isHttpsOrEmpty('https://exa mple.com')).toBe(false);
        expect(isHttpsOrEmpty('github.com')).toBe(false);
    });
});
