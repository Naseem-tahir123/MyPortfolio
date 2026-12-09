import { lazy, Suspense, useEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import SkipLink from '../components/SkipLink';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
const ChatWidget = lazy(() => import('../components/ChatWidget'));
import { ChatProvider } from '../context/ChatContext';
import { useAllSettled } from '../hooks/useApi';

const USER_SCROLL_EVENTS = ['wheel', 'touchstart', 'keydown', 'mousedown'];

const scrollToHash = (hash) => document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView();

/**
 * Scroll to the hash target after client-side navigation (e.g. /projects/x → /#about).
 *
 * Sections above the target (the hero) are skeletons until the API answers, and the
 * real content is taller, which pushes the target down. So the scroll is repeated once
 * all queries have settled, unless the visitor has started scrolling on their own.
 */
const useHashScroll = (ready) => {
    const { pathname, hash } = useLocation();
    const pending = useRef(false);

    useEffect(() => {
        if (!hash) {
            window.scrollTo(0, 0);
            return undefined;
        }
        scrollToHash(hash);
        pending.current = true;
        const cancel = () => {
            pending.current = false;
        };
        USER_SCROLL_EVENTS.forEach((type) => window.addEventListener(type, cancel, { passive: true, once: true }));
        return () => USER_SCROLL_EVENTS.forEach((type) => window.removeEventListener(type, cancel));
    }, [pathname, hash]);

    useEffect(() => {
        if (!ready || !pending.current || !hash) return undefined;
        pending.current = false;
        const frame = requestAnimationFrame(() => scrollToHash(hash));
        return () => cancelAnimationFrame(frame);
    }, [ready, hash]);
};

const PublicLayout = () => {
    const ready = useAllSettled();
    useHashScroll(ready);

    return (
        <ChatProvider>
            <div className="flex min-h-screen flex-col bg-bg">
                <SkipLink />
                <Navbar />
                <main id="main" tabIndex={-1} data-ready={ready ? '' : undefined} className="flex-1 focus:outline-none">
                    <Outlet />
                </main>
                <Footer />
                <Suspense fallback={null}>
                    <ChatWidget />
                </Suspense>
            </div>
        </ChatProvider>
    );
};

export default PublicLayout;
