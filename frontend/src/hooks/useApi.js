import { useCallback, useRef, useSyncExternalStore } from 'react';
import axios from 'axios';

/**
 * Tiny keyed request cache shared by every component that asks for the same key.
 *
 * - One request per key: concurrent subscribers (e.g. Navbar, Hero and Footer all
 *   reading the profile) share the in-flight request.
 * - Successful results stay cached in memory for the rest of the visit.
 * - When the last subscriber unmounts mid-request, the request is aborted. The abort
 *   is deferred one tick so StrictMode's mount → unmount → mount in dev reuses the
 *   same request instead of firing a second one.
 */

const IDLE = { data: undefined, error: null, loading: true };
const entries = new Map();

// Requests in flight across all keys. PublicLayout exposes "none pending" as
// <main data-ready> so the prerender step knows when the page has its data.
let pending = 0;
const pendingListeners = new Set();
const setPending = (delta) => {
    pending += delta;
    pendingListeners.forEach((listener) => listener());
};
const subscribePending = (listener) => {
    pendingListeners.add(listener);
    return () => pendingListeners.delete(listener);
};

/** True once no useApi request is in flight. */
export const useAllSettled = () => useSyncExternalStore(subscribePending, () => pending === 0, () => false);

const settle = (entry) => {
    if (!entry.counted) return;
    entry.counted = false;
    setPending(-1);
};

const getEntry = (key) => {
    let entry = entries.get(key);
    if (!entry) {
        entry = { state: IDLE, listeners: new Set(), controller: null, abortTimer: null, fetcher: null, counted: false };
        entries.set(key, entry);
    }
    return entry;
};

const setState = (entry, next) => {
    entry.state = next;
    entry.listeners.forEach((listener) => listener());
};

const isAbort = (err) => axios.isCancel(err) || err?.name === 'AbortError' || err?.name === 'CanceledError';

const startFetch = (entry) => {
    entry.controller?.abort();
    const controller = new AbortController();
    entry.controller = controller;
    if (!entry.counted) {
        entry.counted = true;
        setPending(1);
    }
    setState(entry, { data: entry.state.data, error: null, loading: true });

    Promise.resolve()
        .then(() => entry.fetcher(controller.signal))
        .then(
            (data) => {
                if (entry.controller !== controller) return;
                entry.controller = null;
                settle(entry);
                setState(entry, { data, error: null, loading: false });
            },
            (error) => {
                if (entry.controller !== controller || isAbort(error) || controller.signal.aborted) return;
                entry.controller = null;
                settle(entry);
                setState(entry, { data: entry.state.data, error, loading: false });
            }
        );
};

const needsFetch = (entry) =>
    !entry.controller && entry.state.data === undefined && entry.state.error === null;

/** Drop a cached value so the next subscriber (or retry) fetches again. */
export const invalidate = (key) => {
    const entry = entries.get(key);
    if (!entry) return;
    if (entry.listeners.size > 0) startFetch(entry);
    else {
        entry.controller?.abort();
        entry.controller = null;
        settle(entry);
        entry.state = IDLE;
    }
};

/** Drop every cached key that matches `predicate` (e.g. all `project:<slug>` entries). */
export const invalidateWhere = (predicate) => {
    [...entries.keys()].filter(predicate).forEach(invalidate);
};

/** Current cached data for `key`, or undefined when it has not loaded. */
export const getQueryData = (key) => entries.get(key)?.state.data;

/**
 * Replace a cached value without a request (optimistic updates after a write).
 * `updater` gets the current data and returns the next. Does nothing for a key
 * that has never been fetched.
 */
export const setQueryData = (key, updater) => {
    const entry = entries.get(key);
    if (!entry || entry.state.data === undefined) return;
    const data = typeof updater === 'function' ? updater(entry.state.data) : updater;
    setState(entry, { ...entry.state, data, error: null });
};

/**
 * @param {string} key      cache key, e.g. "profile"
 * @param {(signal: AbortSignal) => Promise<any>} fetcher
 * @returns {{ data: any, error: any, loading: boolean, retry: () => void }}
 */
export const useApi = (key, fetcher) => {
    const fetcherRef = useRef(fetcher);
    fetcherRef.current = fetcher;

    const subscribe = useCallback(
        (listener) => {
            const entry = getEntry(key);
            entry.fetcher = (signal) => fetcherRef.current(signal);
            entry.listeners.add(listener);
            clearTimeout(entry.abortTimer);
            entry.abortTimer = null;
            if (needsFetch(entry)) startFetch(entry);

            return () => {
                entry.listeners.delete(listener);
                if (entry.listeners.size > 0 || !entry.controller) return;
                entry.abortTimer = setTimeout(() => {
                    entry.abortTimer = null;
                    if (entry.listeners.size > 0) return;
                    entry.controller?.abort();
                    entry.controller = null;
                    settle(entry);
                    entry.state = { ...entry.state, loading: entry.state.data === undefined };
                }, 0);
            };
        },
        [key]
    );

    const getSnapshot = useCallback(() => getEntry(key).state, [key]);
    const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

    const retry = useCallback(() => {
        const entry = getEntry(key);
        entry.fetcher = (signal) => fetcherRef.current(signal);
        startFetch(entry);
    }, [key]);

    return { ...state, retry };
};

export default useApi;
