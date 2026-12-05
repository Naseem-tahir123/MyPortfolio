import { useCallback, useEffect, useRef } from 'react';
import { useBlocker } from 'react-router-dom';

/**
 * Guard a form with unsaved changes.
 *
 * - In-app navigation (links, back button) is blocked while `isDirty`; render
 *   <UnsavedChangesDialog guard={...} /> to let the user stay or leave.
 * - Reloading or closing the tab shows the browser's own "leave site?" prompt.
 * - Call `allowNavigation()` right before navigating away on purpose (e.g. to the
 *   new project's URL after a save): state updates have not re-rendered yet at that
 *   point, so the blocker would otherwise still see the form as dirty.
 *
 * Needs a data router (createBrowserRouter / createMemoryRouter).
 *
 * @returns {{ blocked: boolean, stay: () => void, leave: () => void, allowNavigation: () => void }}
 */
export const useUnsavedChanges = (isDirty) => {
    const dirtyRef = useRef(isDirty);
    const bypassRef = useRef(false);

    useEffect(() => {
        dirtyRef.current = isDirty;
        if (isDirty) bypassRef.current = false;
    }, [isDirty]);

    const shouldBlock = useCallback(
        ({ currentLocation, nextLocation }) =>
            dirtyRef.current &&
            !bypassRef.current &&
            (currentLocation.pathname !== nextLocation.pathname || currentLocation.search !== nextLocation.search),
        []
    );
    const blocker = useBlocker(shouldBlock);

    useEffect(() => {
        if (!isDirty) return undefined;
        const onBeforeUnload = (event) => {
            event.preventDefault();
            event.returnValue = ''; // older browsers need this to show the prompt
        };
        window.addEventListener('beforeunload', onBeforeUnload);
        return () => window.removeEventListener('beforeunload', onBeforeUnload);
    }, [isDirty]);

    const stay = useCallback(() => blocker.reset?.(), [blocker]);
    const leave = useCallback(() => blocker.proceed?.(), [blocker]);
    const allowNavigation = useCallback(() => {
        bypassRef.current = true;
        dirtyRef.current = false;
    }, []);

    return { blocked: blocker.state === 'blocked', stay, leave, allowNavigation };
};

export default useUnsavedChanges;
