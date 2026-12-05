import axios from 'axios';

/**
 * Admin API client.
 *
 * Always same-origin (`/api/v1`): the session lives in an httpOnly, SameSite=Strict
 * cookie, so the admin UI and the API must share an origin. In dev, Vite proxies
 * `/api` to the backend (vite.config.js). In production, spec 15 adds the `/api` rewrite.
 * The public site keeps using services/api.js.
 */
export const ADMIN_API_BASE = '/api/v1';
export const CSRF_COOKIE = 'csrf_token';
export const CSRF_HEADER = 'X-CSRF-Token';

const SAFE_METHODS = new Set(['get', 'head', 'options']);

/** Value of one cookie, or '' when it is not set. */
export const readCookie = (name, cookieString = typeof document === 'undefined' ? '' : document.cookie) => {
    for (const part of cookieString.split(';')) {
        const eq = part.indexOf('=');
        if (eq === -1) continue;
        if (part.slice(0, eq).trim() !== name) continue;
        const value = part.slice(eq + 1).trim();
        try {
            return decodeURIComponent(value);
        } catch {
            return value;
        }
    }
    return '';
};

const adminApi = axios.create({
    baseURL: ADMIN_API_BASE,
    withCredentials: true,
});

/** Adds X-CSRF-Token (from the csrf_token cookie) to every non-GET request. */
export const attachCsrf = (config) => {
    const method = (config.method || 'get').toLowerCase();
    if (!SAFE_METHODS.has(method)) {
        const token = readCookie(CSRF_COOKIE);
        if (token) config.headers.set(CSRF_HEADER, token);
    }
    return config;
};

adminApi.interceptors.request.use(attachCsrf);

// One listener (useAuth) that clears the session when any admin call returns 401.
// RequireAuth then redirects to the login page.
let unauthorizedHandler = null;

/** Register the 401 handler. Returns an unsubscribe function. */
export const onUnauthorized = (handler) => {
    unauthorizedHandler = handler;
    return () => {
        if (unauthorizedHandler === handler) unauthorizedHandler = null;
    };
};

adminApi.interceptors.response.use(
    (response) => response,
    (error) => {
        // Login and the session check handle their own 401s.
        if (error?.response?.status === 401 && !error.config?.skipAuthRedirect) {
            unauthorizedHandler?.();
        }
        return Promise.reject(error);
    }
);

/** Sets the session cookies. 401 = bad credentials, 429 = rate limited. */
export const login = async (email, password) => {
    const response = await adminApi.post('/auth/login', { email, password }, { skipAuthRedirect: true });
    return response.data;
};

export const logout = async () => {
    await adminApi.post('/auth/logout', null, { skipAuthRedirect: true });
};

/** Current admin. Rejects with 401 when there is no valid session. */
export const getMe = async (signal) => {
    const response = await adminApi.get('/auth/me', { signal, skipAuthRedirect: true });
    return response.data;
};

/** All projects, drafts included. */
export const getAdminProjects = async (signal) => {
    const response = await adminApi.get('/admin/projects', { signal });
    return response.data;
};

/** All skills, drafts included. */
export const getAdminSkills = async (signal) => {
    const response = await adminApi.get('/admin/skills', { signal });
    return response.data;
};

export default adminApi;
