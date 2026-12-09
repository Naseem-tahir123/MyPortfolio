import { describe, expect, it } from 'vitest';
import { groupSkills } from './skills';

const s = (id, name, category, sort_order, extra = {}) => ({ id, name, category, sort_order, is_core_strength: false, ...extra });

describe('groupSkills', () => {
    it('merges categories that differ only in case, spaces or punctuation', () => {
        const groups = groupSkills([s(1, 'RAG', 'AI/ML', 1), s(2, 'PyTorch', 'AI / ML', 2), s(3, 'Groq', 'ai ml', 3)]);
        expect(groups).toHaveLength(1);
        expect(groups[0].category).toBe('AI/ML');
        expect(groups[0].skills.map((x) => x.name)).toEqual(['RAG', 'PyTorch', 'Groq']);
    });

    it('groups unsorted input and orders categories by their lowest sort_order', () => {
        const input = [
            s(1, 'React', 'Frontend', 5),
            s(2, 'FastAPI', 'Backend', 3),
            s(3, 'LangChain', 'AI', 1),
            s(4, 'Postgres', 'Backend', 0),
            s(5, 'RAG', 'AI', 2),
            s(6, 'Tailwind', 'Frontend', 4),
        ];
        const groups = groupSkills(input);
        expect(groups.map((g) => g.category)).toEqual(['Backend', 'AI', 'Frontend']);
        expect(groups[0].skills.map((x) => x.name)).toEqual(['Postgres', 'FastAPI']);
        expect(groups[1].skills.map((x) => x.name)).toEqual(['LangChain', 'RAG']);
        expect(groups[2].skills.map((x) => x.name)).toEqual(['Tailwind', 'React']);
    });

    it('breaks sort_order ties by id', () => {
        const groups = groupSkills([s(9, 'B', 'X', 1), s(2, 'A', 'X', 1), s(5, 'C', 'Y', 1)]);
        expect(groups.map((g) => g.category)).toEqual(['X', 'Y']);
        expect(groups[0].skills.map((x) => x.name)).toEqual(['A', 'B']);
    });

    it('does not mutate the input and handles empty input', () => {
        const input = [s(2, 'B', 'X', 2), s(1, 'A', 'X', 1)];
        groupSkills(input);
        expect(input.map((x) => x.id)).toEqual([2, 1]);
        expect(groupSkills()).toEqual([]);
    });

    it('puts blank categories under "Other"', () => {
        expect(groupSkills([s(1, 'A', '  ', 0)])[0].category).toBe('Other');
    });
});
