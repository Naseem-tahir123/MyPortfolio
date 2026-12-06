import { describe, expect, it } from 'vitest';
import { adminMeta, homeMeta, personJsonLd, projectJsonLd, projectMeta, truncate } from './seo';

const profile = {
    name: 'Naseem Tahir',
    tagline: 'x'.repeat(40) + ' ' + 'word '.repeat(50),
    email: 'a@b.co',
    linkedin_url: 'https://linkedin.com/in/n',
    github_url: 'javascript:alert(1)',
};

describe('seo', () => {
    it('truncates to 160 characters', () => {
        expect(truncate('a '.repeat(200)).length).toBeLessThanOrEqual(160);
        expect(truncate('short')).toBe('short');
    });

    it('builds home meta with the required title and a capped description', () => {
        const m = homeMeta(profile);
        expect(m.title).toBe('Naseem Tahir — AI Engineer (LLMs, RAG, FastAPI)');
        expect(m.description.length).toBeLessThanOrEqual(160);
        expect(m.jsonLd['@type']).toBe('Person');
    });

    it('keeps only https links in sameAs', () => {
        expect(personJsonLd(profile).sameAs).toEqual(['https://linkedin.com/in/n']);
        expect(personJsonLd(profile).email).toBe('mailto:a@b.co');
    });

    it('gives each project a unique title, path and type', () => {
        const a = projectMeta({ title: 'A', slug: 'a', description: 'da' }, profile);
        const b = projectMeta({ title: 'B', slug: 'b', description: 'db' }, profile);
        expect(a.title).not.toBe(b.title);
        expect(a.path).toBe('/projects/a');
        expect(projectMeta(undefined, profile)).toEqual({});
    });

    it('picks SoftwareSourceCode only when there is a repo', () => {
        expect(projectJsonLd({ title: 'A', slug: 'a', description: 'd', github_url: 'https://github.com/x/y' }).codeRepositoryUrl).toBe('https://github.com/x/y');
        expect(projectJsonLd({ title: 'A', slug: 'a', description: 'd' })['@type']).toBe('CreativeWork');
    });

    it('marks admin noindex', () => {
        expect(adminMeta().robots).toBe('noindex');
    });
});
