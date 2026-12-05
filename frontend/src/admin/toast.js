import { useSyncExternalStore } from 'react';

/**
 * Admin toasts. Module-level so a message survives navigation (e.g. "Project created"
 * shown after the editor redirects from /new to /:id). The Toaster in AdminLayout
 * renders them in persistent live regions: successes in role="status", errors in
 * role="alert".
 */

const SUCCESS_TIMEOUT_MS = 5000;

let toasts = [];
let nextId = 1;
const listeners = new Set();

const emit = (next) => {
    toasts = next;
    listeners.forEach((listener) => listener());
};

export const dismissToast = (id) => emit(toasts.filter((t) => t.id !== id));

const push = (kind, message) => {
    const id = nextId++;
    // One message per kind: a new success replaces the old one, so the region
    // never stacks up stale "Saved" notes.
    emit([...toasts.filter((t) => t.kind !== kind), { id, kind, message }]);
    if (kind === 'success') setTimeout(() => dismissToast(id), SUCCESS_TIMEOUT_MS);
    return id;
};

export const toastSuccess = (message) => push('success', message);
export const toastError = (message) => push('error', message);
export const clearToasts = () => emit([]);

const subscribe = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};
const getSnapshot = () => toasts;

export const useToasts = () => useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
