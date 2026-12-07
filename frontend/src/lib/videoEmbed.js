/**
 * Video allowlist. Decides how a demo video URL may be rendered:
 *
 * - `{ kind: 'iframe', src }` for https://www.youtube.com/embed/<id>, https://drive.google.com/file/d/<id>/preview and
 *   https://player.vimeo.com/video/<id>
 * - `{ kind: 'video', src }` for direct HTTPS files ending in .mp4 or .webm
 * - `{ kind: 'link', src }` for any other valid http(s) URL (render an outbound link)
 * - `null` for empty or unparseable input, or non-http(s) schemes
 */

const IFRAME_HOSTS = {
    'www.youtube.com': /^\/embed\/[\w-]+\/?$/,
    'www.youtube-nocookie.com': /^\/embed\/[\w-]+\/?$/,
    'player.vimeo.com': /^\/video\/\d+\/?$/,
    'drive.google.com': /^\/file\/d\/[\w-]+\/preview\/?$/,
};

const DIRECT_FILE = /\.(mp4|webm)$/i;

export const getVideoEmbed = (raw) => {
    if (typeof raw !== 'string' || !raw.trim()) return null;

    let url;
    try {
        url = new URL(raw.trim());
    } catch {
        return null;
    }

    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;

    // Credentials or a non-default port mean it is not the host it appears to be.
    const plainHttps = url.protocol === 'https:' && !url.username && !url.password && !url.port;

    if (plainHttps) {
        const pathRule = IFRAME_HOSTS[url.hostname];
        if (pathRule && pathRule.test(url.pathname)) return { kind: 'iframe', src: url.href };
        if (DIRECT_FILE.test(url.pathname)) return { kind: 'video', src: url.href };
    }

    return { kind: 'link', src: url.href };
};

/** True when the URL will be embedded (iframe or <video>) rather than linked. */
export const isEmbeddable = (raw) => {
    const embed = getVideoEmbed(raw);
    return embed !== null && embed.kind !== 'link';
};
