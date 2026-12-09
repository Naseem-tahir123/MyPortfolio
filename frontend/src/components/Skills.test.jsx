// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import Skills from './Skills';
import { useSkills } from '../services/queries';

vi.mock('../services/queries', () => ({ useSkills: vi.fn() }));

const skill = (id, name, category, sort_order, is_core_strength = false) => ({
    id,
    name,
    category,
    sort_order,
    is_core_strength,
});

const withData = (data) => useSkills.mockReturnValue({ data, error: null, loading: false, retry: vi.fn() });

describe('Skills', () => {
    afterEach(() => {
        cleanup();
        vi.resetAllMocks();
    });

    it('renders one section per category, ordered by lowest sort_order', () => {
        withData([
            skill(1, 'React', 'Frontend', 5),
            skill(2, 'FastAPI', 'Backend', 1),
            skill(3, 'Postgres', 'Backend', 0),
        ]);
        render(<Skills />);

        const headings = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
        expect(headings).toEqual(['Backend', 'Frontend']);

        const backend = screen.getByRole('region', { name: 'Backend' });
        expect(within(backend).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Postgres', 'FastAPI']);
    });

    it('lists core strengths first with a screen-reader label', () => {
        withData([skill(1, 'Go', 'Languages', 0), skill(2, 'Python', 'Languages', 1, true), skill(3, 'SQL', 'Languages', 2)]);
        render(<Skills />);

        const items = within(screen.getByRole('region', { name: 'Languages' })).getAllByRole('listitem');
        expect(items.map((li) => li.textContent.replace(' (core strength)', ''))).toEqual(['Python', 'Go', 'SQL']);
        expect(screen.getAllByText('(core strength)')).toHaveLength(1);
        expect(screen.getByText('Python').textContent).toContain('core strength');
    });

    it('shows an error state with retry when loading failed', () => {
        useSkills.mockReturnValue({ data: undefined, error: new Error('boom'), loading: false, retry: vi.fn() });
        render(<Skills />);

        expect(screen.getByText('Could not load skills')).toBeTruthy();
    });

    it('shows a placeholder when there are no skills', () => {
        withData([]);
        render(<Skills />);

        expect(screen.getByText('Skills are on their way.')).toBeTruthy();
    });
});
