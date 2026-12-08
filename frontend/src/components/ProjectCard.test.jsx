// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ProjectCard from './ProjectCard';

const project = { slug: 'arca', title: 'Arca AI', description: 'A RAG app.', tech_stack: [], is_featured: false };
const renderCard = (extra) =>
    render(
        <MemoryRouter>
            <ProjectCard project={{ ...project, ...extra }} />
        </MemoryRouter>
    );

describe('ProjectCard cover', () => {
    afterEach(cleanup);

    it('shows the cover with dimensions, lazy loading and the title as alt text', () => {
        renderCard({ cover_image_url: 'https://blob.example/c.png' });
        const img = screen.getByAltText('Arca AI');

        expect(img.getAttribute('src')).toBe('https://blob.example/c.png');
        expect(img.getAttribute('width')).toBe('640');
        expect(img.getAttribute('height')).toBe('320');
        expect(img.getAttribute('loading')).toBe('lazy');
    });

    it('shows a placeholder, not an image, without a cover', () => {
        renderCard({ cover_image_url: null });
        expect(screen.queryByRole('img')).toBeNull();
    });

    it('ignores a cover URL that is not https', () => {
        renderCard({ cover_image_url: 'javascript:alert(1)' });
        expect(screen.queryByAltText('Arca AI')).toBeNull();
    });
});
