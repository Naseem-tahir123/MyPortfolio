import { describe, expect, it } from 'vitest';
import { allTags, cardDescription, featuredFirst, hasTag, neighbours } from './projects';

const p = (slug, extra = {}) => ({ slug, is_featured: false, tech_stack: [], description: 'd', case_study: '', ...extra });

describe('featuredFirst', () => {
    it('puts featured projects first and keeps order within each group', () => {
        const list = [p('a'), p('b', { is_featured: true }), p('c'), p('d', { is_featured: true })];
        expect(featuredFirst(list).map((x) => x.slug)).toEqual(['b', 'd', 'a', 'c']);
    });
});

describe('cardDescription (B1 regression)', () => {
    it('uses the description when present', () => {
        expect(cardDescription(p('a', { description: '  Hello  ' }))).toBe('Hello');
    });

    it('falls back to the case study when the description is blank', () => {
        expect(cardDescription(p('a', { description: ' ', case_study: '## Problem\nSlow search.' }))).toBe('Slow search.');
    });

    it('is never empty', () => {
        expect(cardDescription(p('a', { description: '', case_study: '' }))).not.toBe('');
    });
});

describe('tags', () => {
    it('collects unique tags case-insensitively in first-seen order', () => {
        const list = [p('a', { tech_stack: ['FastAPI', 'React'] }), p('b', { tech_stack: ['react', 'Groq'] })];
        expect(allTags(list)).toEqual(['FastAPI', 'React', 'Groq']);
        expect(hasTag(list[1], 'REACT')).toBe(true);
        expect(hasTag(list[1], 'FastAPI')).toBe(false);
    });
});

describe('neighbours', () => {
    const list = [p('a'), p('b'), p('c')];
    it('returns previous and next in list order', () => {
        expect(neighbours(list, 'b')).toEqual({ previous: list[0], next: list[2] });
        expect(neighbours(list, 'a').previous).toBeNull();
        expect(neighbours(list, 'c').next).toBeNull();
        expect(neighbours(list, 'zzz')).toEqual({ previous: null, next: null });
    });
});
