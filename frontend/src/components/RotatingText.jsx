import { useEffect, useState } from 'react';

const TYPE_MS = 65;
const DELETE_MS = 35;
const HOLD_MS = 1700;

/**
 * Types each word, holds it, erases it, then moves to the next.
 *
 * Screen readers get the whole list once as plain text (the animated copy is
 * aria-hidden). With reduced motion the first word is shown without animating.
 */
const RotatingText = ({ words, className }) => {
    const [index, setIndex] = useState(0);
    const [length, setLength] = useState(0);
    const [deleting, setDeleting] = useState(false);
    const [still, setStill] = useState(false);

    useEffect(() => {
        setStill(Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches));
    }, []);

    const word = words[index % words.length] || '';

    useEffect(() => {
        if (still || words.length === 0) return undefined;
        let delay = deleting ? DELETE_MS : TYPE_MS;
        let next;
        if (!deleting && length === word.length) {
            delay = HOLD_MS;
            next = () => setDeleting(true);
        } else if (deleting && length === 0) {
            next = () => {
                setDeleting(false);
                setIndex((i) => (i + 1) % words.length);
            };
        } else {
            next = () => setLength((n) => n + (deleting ? -1 : 1));
        }
        const timer = setTimeout(next, delay);
        return () => clearTimeout(timer);
    }, [still, words.length, word.length, length, deleting]);

    if (words.length === 0) return null;

    return (
        <span className={className}>
            <span className="sr-only">{words.join(', ')}</span>
            <span aria-hidden="true">
                {still ? words[0] : word.slice(0, length)}
                <span className="ml-0.5 inline-block w-[2px] animate-pulse self-stretch bg-accent align-[-0.1em]" style={{ height: '1em' }} />
            </span>
        </span>
    );
};

export default RotatingText;
