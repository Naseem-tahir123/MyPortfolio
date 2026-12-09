import { useLayoutEffect, useRef, useState } from 'react';
import { cx } from './cx';

/**
 * Fades and lifts its children in once, the first time they scroll into view.
 * Inside it, direct children of an element with `data-stagger` rise in one by one
 * (see .reveal-armed in index.css).
 *
 * Content is fully visible by default (prerendered HTML, no JavaScript, reduced
 * motion, no IntersectionObserver). After mount, only blocks that start below the
 * fold are hidden, then revealed on entry. Blocks already on screen never flicker.
 */
const Reveal = ({ className, children, ...props }) => {
    const ref = useRef(null);
    const [armed, setArmed] = useState(false);
    const [shown, setShown] = useState(false);

    useLayoutEffect(() => {
        const el = ref.current;
        if (!el || typeof IntersectionObserver === 'undefined') return undefined;
        if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
        if (el.getBoundingClientRect().top < window.innerHeight) return undefined; // already in view

        setArmed(true);
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (!entry.isIntersecting) return;
                setShown(true);
                observer.disconnect();
            },
            { threshold: 0.05 }
        );
        observer.observe(el);
        return () => observer.disconnect();
    }, []);

    return (
        <div
            ref={ref}
            className={cx(
                armed && 'reveal-armed transition-[opacity,transform] duration-700 ease-standard',
                armed && !shown && 'translate-y-4 opacity-0',
                armed && shown && 'reveal-shown',
                className
            )}
            {...props}
        >
            {children}
        </div>
    );
};

export default Reveal;
