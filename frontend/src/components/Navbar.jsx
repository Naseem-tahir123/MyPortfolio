import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FileText, Menu, X } from 'lucide-react';
import ThemeToggle from './ThemeToggle';
import NavAnchor from './NavAnchor';
import { Container, Skeleton } from './ui';
import { externalLinkProps, safeHttpsUrl } from '../lib/links';
import { useProfile } from '../services/queries';

export const NAV_LINKS = [
    { id: 'about', label: 'About' },
    { id: 'skills', label: 'Skills' },
    { id: 'projects', label: 'Projects' },
    { id: 'contact', label: 'Contact' },
];

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

const Wordmark = () => {
    const { data: profile, loading } = useProfile();
    if (loading && !profile) return <Skeleton className="h-6 w-36" />;
    return (
        <Link to="/" className="font-display text-xl font-semibold tracking-tight text-text hover:text-accent">
            {profile?.name || 'Portfolio'}
        </Link>
    );
};

const Navbar = () => {
    const [isOpen, setIsOpen] = useState(false);
    const buttonRef = useRef(null);
    const panelRef = useRef(null);
    const location = useLocation();
    const { data: profile } = useProfile();
    const resume = safeHttpsUrl(profile?.resume_url);

    // Close the menu whenever the route or hash changes.
    useEffect(() => {
        setIsOpen(false);
    }, [location.pathname, location.hash]);

    useEffect(() => {
        if (!isOpen) return undefined;

        // Move focus into the menu when it opens.
        panelRef.current?.querySelector(FOCUSABLE)?.focus();

        const onKeyDown = (event) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                setIsOpen(false);
                buttonRef.current?.focus();
                return;
            }
            if (event.key !== 'Tab') return;

            // Trap focus between the menu button and the links in the panel.
            const items = [buttonRef.current, ...(panelRef.current?.querySelectorAll(FOCUSABLE) ?? [])].filter(Boolean);
            const first = items[0];
            const last = items[items.length - 1];
            const index = items.indexOf(document.activeElement);

            if (event.shiftKey && (index <= 0)) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && (index === -1 || index === items.length - 1)) {
                event.preventDefault();
                first.focus();
            }
        };

        // Close if the viewport grows past the mobile breakpoint.
        const mq = window.matchMedia?.('(min-width: 768px)');
        const onBreakpoint = (e) => e.matches && setIsOpen(false);

        document.addEventListener('keydown', onKeyDown);
        mq?.addEventListener('change', onBreakpoint);
        return () => {
            document.removeEventListener('keydown', onKeyDown);
            mq?.removeEventListener('change', onBreakpoint);
        };
    }, [isOpen]);

    const linkClass = 'text-muted transition-colors duration-(--duration-fast) ease-standard hover:text-text';

    return (
        <header className="sticky top-0 z-50 border-b border-line bg-bg/85 backdrop-blur-xl">
            <Container className="flex h-16 items-center justify-between gap-6">
                <Wordmark />

                <nav aria-label="Primary" className="hidden md:block">
                    <ul className="flex items-center gap-8 text-sm font-medium">
                        {NAV_LINKS.map((link) => (
                            <li key={link.id}>
                                <NavAnchor to={link.id} className={linkClass}>{link.label}</NavAnchor>
                            </li>
                        ))}
                    </ul>
                </nav>

                <div className="flex items-center gap-1">
                    {resume && (
                        <a
                            href={resume}
                            {...externalLinkProps}
                            className="mr-2 hidden min-h-9 items-center gap-1.5 rounded-md border border-line bg-surface px-3 text-sm font-medium text-text transition-colors duration-(--duration-fast) ease-standard hover:border-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent md:inline-flex"
                        >
                            <FileText size={14} aria-hidden="true" />
                            Resume<span className="sr-only"> (opens in a new tab)</span>
                        </a>
                    )}
                    <ThemeToggle />
                    <button
                        ref={buttonRef}
                        type="button"
                        onClick={() => setIsOpen((open) => !open)}
                        aria-expanded={isOpen}
                        aria-controls="mobile-menu"
                        aria-label={isOpen ? 'Close menu' : 'Open menu'}
                        className="inline-flex h-11 w-11 items-center justify-center rounded-md text-muted transition-colors duration-(--duration-fast) ease-standard hover:bg-line/60 hover:text-text md:hidden"
                    >
                        {isOpen ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
                    </button>
                </div>
            </Container>

            <div
                id="mobile-menu"
                ref={panelRef}
                hidden={!isOpen}
                className="border-t border-line bg-bg md:hidden"
            >
                <nav aria-label="Mobile">
                    <Container as="ul" className="flex flex-col py-3">
                        {NAV_LINKS.map((link) => (
                            <li key={link.id}>
                                <NavAnchor
                                    to={link.id}
                                    onClick={() => setIsOpen(false)}
                                    className="block py-3 text-base font-medium text-text hover:text-accent"
                                >
                                    {link.label}
                                </NavAnchor>
                            </li>
                        ))}
                        {resume && (
                            <li>
                                <a
                                    href={resume}
                                    {...externalLinkProps}
                                    className="flex items-center gap-2 py-3 text-base font-medium text-text hover:text-accent"
                                >
                                    <FileText size={16} aria-hidden="true" />
                                    Resume<span className="sr-only"> (opens in a new tab)</span>
                                </a>
                            </li>
                        )}
                    </Container>
                </nav>
            </div>
        </header>
    );
};

export default Navbar;
