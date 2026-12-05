import { useSyncExternalStore } from 'react';
import { getMe, login, logout, onUnauthorized } from '../services/adminApi';
import { invalidate } from './useApi';

/**
 * Current admin session, shared by every component.
 *
 * status: 'idle' (not checked yet) | 'loading' | 'authenticated' | 'anonymous' | 'error'
 * The session token itself is an httpOnly cookie and never touches JS; this store only
 * keeps the admin's id and email.
 */

const INITIAL = { status: 'idle', admin: null, error: null };

// Admin queries cached by useApi. Dropped on sign-in so a new session never sees
// data cached under a previous one.
export const ADMIN_QUERY_KEYS = ['admin:projects', 'admin:skills', 'admin:profile'];

let state = INITIAL;
let pending = null;
const listeners = new Set();

const setState = (next) => {
    state = next;
    listeners.forEach((listener) => listener());
};

const subscribe = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};

const getSnapshot = () => state;

const toPublicAdmin = ({ id, email }) => ({ id, email });

/** Ask the API who is logged in. Concurrent calls share one request. */
export const checkSession = () => {
    if (pending) return pending;
    setState({ ...state, status: 'loading', error: null });
    pending = getMe()
        .then(
            (admin) => setState({ status: 'authenticated', admin: toPublicAdmin(admin), error: null }),
            (error) => {
                if (error?.response?.status === 401) setState({ status: 'anonymous', admin: null, error: null });
                else setState({ status: 'error', admin: null, error });
            }
        )
        .finally(() => {
            pending = null;
        });
    return pending;
};

/** Log in. Rejects with the axios error so the form can show 401 / 429 messages. */
export const signIn = async (email, password) => {
    const admin = await login(email, password);
    ADMIN_QUERY_KEYS.forEach(invalidate);
    setState({ status: 'authenticated', admin: toPublicAdmin(admin), error: null });
    return admin;
};

/** Forget the session locally (no request). */
export const clearSession = () => {
    if (state.status === 'anonymous' && !state.admin) return;
    setState({ status: 'anonymous', admin: null, error: null });
};

/** Log out. Local state is cleared even if the request fails. */
export const signOut = async () => {
    try {
        await logout();
    } catch {
        // The server session may already be gone; local state is cleared below either way.
    } finally {
        clearSession();
    }
};

/** Test helper: back to the unchecked state. */
export const resetAuth = () => {
    pending = null;
    setState(INITIAL);
};

// Any admin call that comes back 401 ends the local session.
onUnauthorized(clearSession);

export const useAuth = () => {
    const current = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
    return { ...current, checkSession, signIn, signOut };
};

export default useAuth;
