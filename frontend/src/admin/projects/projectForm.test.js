import { describe, expect, it } from 'vitest';
import { changedFields, emptyProject, fromProject, slugify, toPayload, validateProject } from './projectForm';

const valid = () => ({ ...emptyProject(), title: 'Arca AI', description: 'A RAG app.' });

describe('slugify', () => {
    it('matches the server rule', () => {
        expect(slugify('Arca AI: Hybrid RAG!')).toBe('arca-ai-hybrid-rag');
        expect(slugify('  Café — Déjà vu  ')).toBe('cafe-deja-vu');
        expect(slugify('---')).toBe('');
        expect(slugify('a'.repeat(150)).length).toBe(100);
    });
});

describe('validateProject', () => {
    it('accepts a minimal project with the template case study', () => {
        expect(validateProject(valid())).toEqual({});
    });

    it('requires title, description and case study', () => {
        const errors = validateProject({ ...emptyProject(), case_study: '  ' });
        expect(Object.keys(errors).sort()).toEqual(['case_study', 'description', 'title']);
    });

    it('rejects non-https URLs and too many tech items', () => {
        const errors = validateProject({
            ...valid(),
            live_url: 'javascript:alert(1)',
            github_url: 'http://github.com/x',
            tech_stack: Array.from({ length: 13 }, (_, i) => `t${i}`),
        });
        expect(errors.live_url).toBeTruthy();
        expect(errors.github_url).toBeTruthy();
        expect(errors.tech_stack).toBeTruthy();
    });

    it('checks sort order is a whole number', () => {
        expect(validateProject({ ...valid(), sort_order: '-1' }).sort_order).toBeTruthy();
        expect(validateProject({ ...valid(), sort_order: '2' }).sort_order).toBeUndefined();
    });
});

describe('payloads', () => {
    it('sends empty URLs as null and omits a blank slug and sort order', () => {
        const body = toPayload(valid());
        expect(body.live_url).toBeNull();
        expect('slug' in body).toBe(false);
        expect('sort_order' in body).toBe(false);
        expect(body.status).toBe('draft');
    });

    it('sends the cover URL, and null once it is removed', () => {
        const initial = fromProject({ ...valid(), cover_image_url: 'https://blob.example/c.png' });
        expect(toPayload(initial).cover_image_url).toBe('https://blob.example/c.png');
        expect(changedFields({ ...initial, cover_image_url: '' }, initial)).toEqual({ cover_image_url: null });
    });

    it('PATCH body has only the changed fields', () => {
        const initial = fromProject({
            title: 'A', slug: 'a', description: 'd', case_study: 'c', tech_stack: ['React'],
            github_url: null, live_url: null, demo_video_url: null, is_featured: false, status: 'draft', sort_order: 3,
        });
        expect(changedFields(initial, initial)).toEqual({});
        expect(changedFields({ ...initial, description: 'new', tech_stack: ['React', 'Vite'] }, initial)).toEqual({
            description: 'new',
            tech_stack: ['React', 'Vite'],
        });
    });
});
