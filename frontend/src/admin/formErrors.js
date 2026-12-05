/**
 * Turn an API error into form feedback.
 *
 * - 422 bodies carry `errors: [{ field, message }]` (backend core/errors.py): each
 *   one maps to its field.
 * - 409 codes that name a field (`title_taken`, `slug_taken`, `skill_name_taken`)
 *   map to that field.
 * - Otherwise, when `detail` mentions one of `fields` (e.g. "live_url: URL must
 *   start with https://"), the message goes to that field.
 * - Anything left becomes the form-level `message`.
 *
 * @param {unknown} error   axios error
 * @param {string[]} fields form field names, matching the API's field names
 * @returns {{ fieldErrors: Record<string, string>, message: string }}
 */

const CODE_FIELDS = {
    title_taken: 'title',
    slug_taken: 'slug',
    skill_name_taken: 'name',
};

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const mapServerError = (error, fields = []) => {
    const response = error?.response;
    if (!response) {
        return { fieldErrors: {}, message: 'Could not reach the server. Check your connection and try again.' };
    }

    const { status, data } = response;
    const detail = typeof data?.detail === 'string' ? data.detail : '';
    const known = new Set(fields);
    const fieldErrors = {};

    if (Array.isArray(data?.errors)) {
        for (const { field, message } of data.errors) {
            // "tech_stack.3" → "tech_stack"
            const name = String(field || '').split('.')[0];
            if (known.has(name) && !fieldErrors[name]) fieldErrors[name] = message;
        }
    }

    const codeField = CODE_FIELDS[data?.code];
    if (codeField && known.has(codeField)) fieldErrors[codeField] = detail || 'Already in use';

    if (Object.keys(fieldErrors).length === 0 && detail) {
        for (const name of fields) {
            const match = detail.match(new RegExp(`(?:^|[\\s;])${escape(name)}:\\s*([^;]+)`));
            if (match) fieldErrors[name] = match[1].trim();
            else if (new RegExp(`\\b${escape(name)}\\b`).test(detail)) fieldErrors[name] = detail;
        }
    }

    if (Object.keys(fieldErrors).length > 0) {
        return { fieldErrors, message: 'Some fields need attention.' };
    }
    if (status === 404) return { fieldErrors, message: 'This item no longer exists. It may have been deleted.' };
    if (status === 401) return { fieldErrors, message: 'Your session has ended. Sign in again.' };
    if (status === 403) return { fieldErrors, message: 'The request was refused. Reload the page and try again.' };
    if (status === 429) return { fieldErrors, message: 'Too many requests. Wait a moment and try again.' };
    return { fieldErrors, message: detail || 'Something went wrong. Please try again.' };
};

/** One-line message for list actions (reorder, delete) that have no form fields. */
export const errorMessage = (error, fallback = 'Something went wrong. Please try again.') => {
    const { message } = mapServerError(error, []);
    return message || fallback;
};

/** Client-side check shared by the editors: absolute https:// URL or empty. */
export const isHttpsOrEmpty = (value) => {
    const v = (value ?? '').trim();
    if (!v) return true;
    if (/\s/.test(v)) return false;
    try {
        const url = new URL(v);
        return url.protocol === 'https:' && Boolean(url.host);
    } catch {
        return false;
    }
};
