export const LOGIN_PATH = '/admin/login';
export const ADMIN_HOME = '/admin';

/**
 * Where to go after login: the admin page the user originally asked for
 * (from RequireAuth's location state), or the dashboard. Only /admin paths are
 * accepted, and never the login page itself.
 */
export const redirectTarget = (from) => {
    if (!from || typeof from.pathname !== 'string') return ADMIN_HOME;
    const { pathname, search = '', hash = '' } = from;
    const isAdmin = pathname === ADMIN_HOME || pathname.startsWith(`${ADMIN_HOME}/`);
    if (!isAdmin || pathname.startsWith('//')) return ADMIN_HOME;
    if (pathname === LOGIN_PATH || pathname.startsWith(`${LOGIN_PATH}/`)) return ADMIN_HOME;
    return `${pathname}${search}${hash}`;
};

/** Message for a failed login. Never says whether the email or the password was wrong. */
export const loginErrorMessage = (error) => {
    const status = error?.response?.status;
    if (status === 401) return 'Invalid email or password.';
    if (status === 429) {
        const detail = error.response.data?.detail;
        const retryAfter = Number(error.response.headers?.['retry-after']);
        const base = typeof detail === 'string' && detail ? detail : 'Too many login attempts. Try again later.';
        if (Number.isFinite(retryAfter) && retryAfter > 0) {
            const minutes = Math.ceil(retryAfter / 60);
            return `${base} (about ${minutes} minute${minutes === 1 ? '' : 's'})`;
        }
        return base;
    }
    if (status === 422) return 'Enter a valid email and password.';
    return 'Could not sign in. Check your connection and try again.';
};
