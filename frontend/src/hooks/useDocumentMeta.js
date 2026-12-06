import { useEffect } from 'react';
import { DEFAULT_IMAGE, absoluteUrl } from '../lib/seo';

/** Set an attribute on a head element (found by selector, else created); returns an undo function. */
const setHead = (tag, selector, attrs) => {
    let el = document.head.querySelector(selector);
    const created = !el;
    if (created) {
        el = document.createElement(tag);
        document.head.appendChild(el);
    }
    const previous = {};
    for (const [key, value] of Object.entries(attrs)) {
        previous[key] = el.getAttribute(key);
        el.setAttribute(key, value);
    }
    return () => {
        if (created) el.remove();
        else for (const [key, value] of Object.entries(previous)) value === null ? el.removeAttribute(key) : el.setAttribute(key, value);
    };
};

/**
 * Per-route head management: title, description, robots, canonical, Open Graph,
 * Twitter card and JSON-LD. Values are restored on unmount. Pass `undefined` to
 * leave a value unchanged (e.g. while data is loading).
 *
 * `path` is the canonical path ("/projects/x"); `image` defaults to the OG image.
 */
export const useDocumentMeta = ({ title, description, robots, path, type, image = DEFAULT_IMAGE, jsonLd } = {}) => {
    const jsonLdText = jsonLd ? JSON.stringify(jsonLd) : '';

    useEffect(() => {
        const undo = [];
        const meta = (attr, key, content) => {
            if (content) undo.push(setHead('meta', `meta[${attr}="${key}"]`, { [attr]: key, content }));
        };

        if (title) {
            const previous = document.title;
            document.title = title;
            undo.push(() => {
                document.title = previous;
            });
        }
        const url = path ? absoluteUrl(path) : '';
        const img = title || description || path ? absoluteUrl(image) : '';

        meta('name', 'description', description);
        meta('name', 'robots', robots);
        if (url) undo.push(setHead('link', 'link[rel="canonical"]', { rel: 'canonical', href: url }));
        meta('property', 'og:title', title);
        meta('property', 'og:description', description);
        meta('property', 'og:url', url);
        meta('property', 'og:type', type);
        meta('property', 'og:image', img);
        meta('name', 'twitter:title', title);
        meta('name', 'twitter:description', description);
        meta('name', 'twitter:image', img);

        if (jsonLdText) {
            // Drop JSON-LD baked into prerendered HTML so it is not duplicated.
            document.head.querySelectorAll('script[data-seo]').forEach((el) => el.remove());
            const script = document.createElement('script');
            script.type = 'application/ld+json';
            script.dataset.seo = '';
            script.textContent = jsonLdText;
            document.head.appendChild(script);
            undo.push(() => script.remove());
        }

        return () => undo.reverse().forEach((fn) => fn());
    }, [title, description, robots, path, type, image, jsonLdText]);
};

export default useDocumentMeta;
