import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

const STORAGE_KEY = 'theme';

const readStored = () => {
    try {
        const v = localStorage.getItem(STORAGE_KEY);
        return v === 'light' || v === 'dark' ? v : null;
    } catch {
        return null;
    }
};

const systemTheme = () =>
    window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';

const applyTheme = (theme) => document.documentElement.setAttribute('data-theme', theme);

/**
 * Light/dark switch. The initial theme is set before paint by the inline script
 * in index.html; this component reads it, persists explicit choices, and follows
 * the OS setting until the user picks one.
 */
const ThemeToggle = ({ className = '' }) => {
    const [theme, setTheme] = useState(
        () => document.documentElement.getAttribute('data-theme') || readStored() || systemTheme()
    );

    useEffect(() => {
        if (readStored()) return undefined;
        const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
        if (!mq) return undefined;
        const onChange = (e) => {
            if (readStored()) return;
            const next = e.matches ? 'dark' : 'light';
            applyTheme(next);
            setTheme(next);
        };
        mq.addEventListener('change', onChange);
        return () => mq.removeEventListener('change', onChange);
    }, []);

    const isDark = theme === 'dark';

    const toggle = () => {
        const next = isDark ? 'light' : 'dark';
        applyTheme(next);
        setTheme(next);
        try {
            localStorage.setItem(STORAGE_KEY, next);
        } catch {
            /* storage unavailable: theme still applies for this visit */
        }
    };

    return (
        <button
            type="button"
            onClick={toggle}
            aria-pressed={isDark}
            aria-label="Dark theme"
            title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            className={`inline-flex h-11 w-11 items-center justify-center rounded-md text-muted transition-colors duration-(--duration-fast) ease-standard hover:bg-line/60 hover:text-text ${className}`}
        >
            {isDark ? <Moon size={18} aria-hidden="true" /> : <Sun size={18} aria-hidden="true" />}
        </button>
    );
};

export default ThemeToggle;
