// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

vi.mock('../services/adminApi', () => ({
    getMe: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
    onUnauthorized: vi.fn(),
}));

const { getMe } = await import('../services/adminApi');
const { resetAuth } = await import('../hooks/useAuth');
const { default: RequireAuth } = await import('./RequireAuth');

const LoginProbe = () => {
    const location = useLocation();
    return <p>login page, from {location.state?.from?.pathname}{location.state?.from?.search}</p>;
};

const renderAt = (path) =>
    render(
        <MemoryRouter initialEntries={[path]}>
            <Routes>
                <Route path="/admin/login" element={<LoginProbe />} />
                <Route
                    path="/admin/*"
                    element={
                        <RequireAuth>
                            <p>secret admin content</p>
                        </RequireAuth>
                    }
                />
            </Routes>
        </MemoryRouter>
    );

const httpError = (status) => Object.assign(new Error(`HTTP ${status}`), { response: { status } });

describe('RequireAuth', () => {
    beforeEach(() => {
        resetAuth();
        getMe.mockReset();
    });
    afterEach(cleanup);

    it('renders children when /auth/me returns 200', async () => {
        getMe.mockResolvedValue({ id: 1, email: 'admin@example.com', csrf_token: 'x' });
        renderAt('/admin');
        expect(screen.getByRole('status').textContent).toMatch(/checking/i);
        expect(await screen.findByText('secret admin content')).toBeTruthy();
        expect(getMe).toHaveBeenCalledTimes(1);
    });

    it('redirects to login with the requested location when /auth/me returns 401', async () => {
        getMe.mockRejectedValue(httpError(401));
        renderAt('/admin/projects?tab=drafts');
        expect(await screen.findByText('login page, from /admin/projects?tab=drafts')).toBeTruthy();
        expect(screen.queryByText('secret admin content')).toBeNull();
    });

    it('shows a retryable error (not a redirect) when the server cannot be reached', async () => {
        getMe.mockRejectedValue(new Error('Network Error'));
        renderAt('/admin');
        expect(await screen.findByRole('alert')).toBeTruthy();
        expect(screen.getByRole('button', { name: /try again/i })).toBeTruthy();
        expect(screen.queryByText(/login page/)).toBeNull();
    });
});
