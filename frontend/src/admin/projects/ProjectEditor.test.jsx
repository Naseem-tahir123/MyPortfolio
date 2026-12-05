// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';

vi.mock('../../services/adminApi', () => ({
    getAdminProjects: vi.fn(),
    createProject: vi.fn(),
    updateProject: vi.fn(),
}));

const { getAdminProjects, createProject, updateProject } = await import('../../services/adminApi');
const { invalidate } = await import('../../hooks/useApi');
const { default: ProjectEditor } = await import('./ProjectEditor');

const PROJECT = {
    id: 7, title: 'Arca AI', slug: 'arca-ai', description: 'RAG app', case_study: '## Problem\nx',
    tech_stack: ['FastAPI'], github_url: null, live_url: null, demo_video_url: null, cover_image_url: null,
    is_featured: false, status: 'draft', sort_order: 0, created_at: '', updated_at: '',
};

const renderAt = (path) => {
    const router = createMemoryRouter(
        [
            { path: '/admin/projects/new', element: <ProjectEditor /> },
            { path: '/admin/projects/:id', element: <ProjectEditor /> },
            { path: '/admin/projects', element: <p>list</p> },
        ],
        { initialEntries: [path] }
    );
    render(<RouterProvider router={router} />);
    return router;
};

const httpError = (status, data) => Object.assign(new Error(`HTTP ${status}`), { response: { status, data } });

describe('ProjectEditor', () => {
    beforeEach(() => {
        invalidate('admin:projects');
        getAdminProjects.mockReset().mockResolvedValue([PROJECT]);
        createProject.mockReset();
        updateProject.mockReset();
    });
    afterEach(cleanup);

    it('auto-fills the slug from the title until the slug is edited', () => {
        renderAt('/admin/projects/new');
        const title = screen.getByLabelText(/^Title/);
        const slug = screen.getByLabelText(/^Slug/);

        fireEvent.change(title, { target: { value: 'My New App!' } });
        expect(slug.value).toBe('my-new-app');

        fireEvent.change(slug, { target: { value: 'custom-slug' } });
        fireEvent.change(title, { target: { value: 'My Renamed App' } });
        expect(slug.value).toBe('custom-slug');
    });

    it('starts the case study from the ## Problem template', () => {
        renderAt('/admin/projects/new');
        expect(screen.getByLabelText(/^Case study/).value).toMatch(/^## Problem/);
    });

    it('shows a server 422 inline on the matching field', async () => {
        updateProject.mockRejectedValue(
            httpError(422, {
                detail: 'live_url: URL must start with https://',
                code: 'validation_error',
                errors: [{ field: 'live_url', message: 'URL must start with https://' }],
            })
        );
        renderAt('/admin/projects/7');
        const live = await screen.findByLabelText(/^Live URL/);
        fireEvent.change(live, { target: { value: 'https://ok.example' } }); // passes client checks
        fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

        await waitFor(() => expect(live.getAttribute('aria-invalid')).toBe('true'));
        const describedBy = live.getAttribute('aria-describedby').split(' ');
        const error = document.getElementById(describedBy[0]);
        expect(error.textContent).toBe('URL must start with https://');
        expect(updateProject).toHaveBeenCalledWith(7, { live_url: 'https://ok.example' });
    });

    it('blocks a non-https URL on the client without calling the API', () => {
        renderAt('/admin/projects/new');
        fireEvent.change(screen.getByLabelText(/^Title/), { target: { value: 'X' } });
        fireEvent.change(screen.getByLabelText(/^Short description/), { target: { value: 'Y' } });
        fireEvent.change(screen.getByLabelText(/^GitHub URL/), { target: { value: 'javascript:alert(1)' } });
        fireEvent.click(screen.getByRole('button', { name: 'Save' }));
        expect(createProject).not.toHaveBeenCalled();
        expect(screen.getByLabelText(/^GitHub URL/).getAttribute('aria-invalid')).toBe('true');
    });

    it('"Save and publish" creates a published project and opens its edit page', async () => {
        const db = [PROJECT];
        getAdminProjects.mockImplementation(async () => [...db]);
        createProject.mockImplementation(async (body) => {
            const created = { ...PROJECT, ...body, id: 9, slug: 'new-one' };
            db.push(created);
            return created;
        });
        const router = renderAt('/admin/projects/new');
        fireEvent.change(screen.getByLabelText(/^Title/), { target: { value: 'New One' } });
        fireEvent.change(screen.getByLabelText(/^Short description/), { target: { value: 'Desc' } });
        fireEvent.click(screen.getByRole('button', { name: 'Save and publish' }));

        await waitFor(() => expect(router.state.location.pathname).toBe('/admin/projects/9'));
        expect(createProject.mock.calls[0][0]).toMatchObject({ title: 'New One', slug: 'new-one', status: 'published' });
        expect(await screen.findByRole('heading', { name: 'Edit project' })).toBeTruthy();
    });
});
