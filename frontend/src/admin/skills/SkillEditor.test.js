import { describe, expect, it } from 'vitest';
import { categoryHint, findCategory } from './SkillEditor';

const CATS = ['AI/ML', 'Tools & Platforms'];

describe('findCategory', () => {
    it('matches ignoring case and outer spaces', () => {
        expect(findCategory(CATS, '  ai/ml ')).toBe('AI/ML');
    });
    it('returns null for a new or empty name', () => {
        expect(findCategory(CATS, 'Cloud')).toBeNull();
        expect(findCategory(CATS, '   ')).toBeNull();
    });
});

describe('categoryHint', () => {
    it('explains both options when empty', () => {
        expect(categoryHint(CATS, '')).toMatch(/type a new name/);
    });
    it('announces a new category', () => {
        expect(categoryHint(CATS, ' Cloud ')).toBe('New category "Cloud" will be created.');
    });
    it('is quiet on an exact match', () => {
        expect(categoryHint(CATS, 'AI/ML')).toBeUndefined();
    });
    it('names the group a differently cased match joins', () => {
        expect(categoryHint(CATS, 'ai/ml')).toBe('Will be added to "AI/ML".');
    });
});
