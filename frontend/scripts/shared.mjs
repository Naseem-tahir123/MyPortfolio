import { loadEnv } from 'vite';

export const SITE_URL = (process.env.VITE_SITE_URL || 'https://naseemtahir-ai.vercel.app').replace(/\/+$/, '');

/**
 * API base (…/api/v1) used at build time, from the shell or frontend/.env* files, or '' when unset.
 * PRERENDER_API_URL (absolute backend URL) lets the build reach the API while the browser bundle
 * keeps using the same-origin /api/v1.
 */
export const apiBase = () => {
    const env = { ...loadEnv(process.env.NODE_ENV || 'production', process.cwd(), 'VITE_'), ...process.env };
    return (env.PRERENDER_API_URL || env.VITE_API_BASE_URL || env.VITE_API_URL || '').replace(/\/+$/, '');
};

/** Published projects from the public API (drafts are never returned), or null if unreachable. */
export const fetchProjects = async () => {
    const base = apiBase();
    if (!base) return null;
    try {
        const res = await fetch(`${base}/projects`, { signal: AbortSignal.timeout(15000) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        return Array.isArray(data) ? data.filter((p) => p?.slug) : null;
    } catch (err) {
        console.warn(`[seo] could not reach the API (${err.message})`);
        return null;
    }
};
