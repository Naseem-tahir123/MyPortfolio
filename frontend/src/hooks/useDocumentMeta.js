import { useEffect } from 'react';

/**
 * Set the page <title> and meta description while a route is mounted, and restore
 * the previous values on unmount. Minimal version; spec 12 extends it (OG, canonical).
 * Pass `undefined` to leave a value unchanged (e.g. while data is loading).
 */
export const useDocumentMeta = ({ title, description } = {}) => {
    useEffect(() => {
        if (!title) return undefined;
        const previous = document.title;
        document.title = title;
        return () => {
            document.title = previous;
        };
    }, [title]);

    useEffect(() => {
        if (!description) return undefined;
        let meta = document.head.querySelector('meta[name="description"]');
        const created = !meta;
        if (created) {
            meta = document.createElement('meta');
            meta.name = 'description';
            document.head.appendChild(meta);
        }
        const previous = meta.getAttribute('content');
        meta.setAttribute('content', description);
        return () => {
            if (created) meta.remove();
            else meta.setAttribute('content', previous ?? '');
        };
    }, [description]);
};

export default useDocumentMeta;
