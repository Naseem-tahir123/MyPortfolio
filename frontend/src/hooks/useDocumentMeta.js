import { useEffect } from 'react';

/** Set <meta name={name}> while mounted; restore (or remove) it on unmount. */
const useMetaTag = (name, content) => {
    useEffect(() => {
        if (!content) return undefined;
        let meta = document.head.querySelector(`meta[name="${name}"]`);
        const created = !meta;
        if (created) {
            meta = document.createElement('meta');
            meta.name = name;
            document.head.appendChild(meta);
        }
        const previous = meta.getAttribute('content');
        meta.setAttribute('content', content);
        return () => {
            if (created) meta.remove();
            else meta.setAttribute('content', previous ?? '');
        };
    }, [name, content]);
};

/**
 * Set the page <title>, meta description and meta robots while a route is mounted,
 * and restore the previous values on unmount. Minimal version; spec 12 extends it
 * (OG, canonical). Pass `undefined` to leave a value unchanged (e.g. while loading).
 */
export const useDocumentMeta = ({ title, description, robots } = {}) => {
    useEffect(() => {
        if (!title) return undefined;
        const previous = document.title;
        document.title = title;
        return () => {
            document.title = previous;
        };
    }, [title]);

    useMetaTag('description', description);
    useMetaTag('robots', robots);
};

export default useDocumentMeta;
