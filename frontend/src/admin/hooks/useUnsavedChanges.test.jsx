// @vitest-environment jsdom
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, Link, RouterProvider, useNavigate } from 'react-router-dom';
import { useUnsavedChanges } from './useUnsavedChanges';

const Editor = () => {
    const [text, setText] = useState('');
    const dirty = text !== '';
    const guard = useUnsavedChanges(dirty);
    const navigate = useNavigate();
    return (
        <>
            <label htmlFor="f">Field</label>
            <input id="f" value={text} onChange={(e) => setText(e.target.value)} />
            <Link to="/elsewhere">Go elsewhere</Link>
            <button
                type="button"
                onClick={() => {
                    guard.allowNavigation();
                    navigate('/elsewhere');
                }}
            >
                Save and leave
            </button>
            {guard.blocked && (
                <div role="dialog">
                    <button type="button" onClick={guard.stay}>Stay</button>
                    <button type="button" onClick={guard.leave}>Leave</button>
                </div>
            )}
        </>
    );
};

const renderRouter = () => {
    const router = createMemoryRouter(
        [
            { path: '/edit', element: <Editor /> },
            { path: '/elsewhere', element: <p>Elsewhere page</p> },
        ],
        { initialEntries: ['/edit'] }
    );
    render(<RouterProvider router={router} />);
    return router;
};

const makeDirty = () => fireEvent.change(screen.getByLabelText('Field'), { target: { value: 'changed' } });

describe('useUnsavedChanges', () => {
    afterEach(cleanup);

    it('lets navigation through when the form is clean', async () => {
        renderRouter();
        fireEvent.click(screen.getByText('Go elsewhere'));
        expect(await screen.findByText('Elsewhere page')).toBeTruthy();
    });

    it('blocks navigation when dirty, and "stay" keeps the edits', async () => {
        const router = renderRouter();
        makeDirty();
        fireEvent.click(screen.getByText('Go elsewhere'));
        expect(await screen.findByRole('dialog')).toBeTruthy();
        expect(router.state.location.pathname).toBe('/edit');

        fireEvent.click(screen.getByText('Stay'));
        expect(screen.queryByRole('dialog')).toBeNull();
        expect(screen.getByLabelText('Field').value).toBe('changed');
        expect(router.state.location.pathname).toBe('/edit');
    });

    it('"leave" completes the blocked navigation', async () => {
        renderRouter();
        makeDirty();
        fireEvent.click(screen.getByText('Go elsewhere'));
        fireEvent.click(await screen.findByText('Leave'));
        expect(await screen.findByText('Elsewhere page')).toBeTruthy();
    });

    it('blocks the back button too', async () => {
        const router = createMemoryRouter(
            [
                { path: '/list', element: <p>List page</p> },
                { path: '/edit', element: <Editor /> },
            ],
            { initialEntries: ['/list', '/edit'], initialIndex: 1 }
        );
        render(<RouterProvider router={router} />);
        makeDirty();
        await act(() => router.navigate(-1));
        expect(await screen.findByRole('dialog')).toBeTruthy();
        expect(router.state.location.pathname).toBe('/edit');
    });

    it('allowNavigation() skips the prompt for a deliberate redirect', async () => {
        renderRouter();
        makeDirty();
        fireEvent.click(screen.getByText('Save and leave'));
        expect(await screen.findByText('Elsewhere page')).toBeTruthy();
    });

    it('asks the browser to confirm a reload only while dirty', () => {
        renderRouter();
        const before = new Event('beforeunload', { cancelable: true });
        window.dispatchEvent(before);
        expect(before.defaultPrevented).toBe(false);

        makeDirty();
        const after = new Event('beforeunload', { cancelable: true });
        window.dispatchEvent(after);
        expect(after.defaultPrevented).toBe(true);
    });
});
