/** Returns `value` if it is an absolute https:// URL, otherwise null (blocks javascript:, data:, etc.). */
export const safeHttpsUrl = (value) => {
    if (typeof value !== 'string' || !value.trim()) return null;
    try {
        const url = new URL(value.trim());
        return url.protocol === 'https:' ? url.href : null;
    } catch {
        return null;
    }
};

/** Props for a link that opens in a new tab without leaking window.opener or the referrer. */
export const externalLinkProps = { target: '_blank', rel: 'noopener noreferrer' };
