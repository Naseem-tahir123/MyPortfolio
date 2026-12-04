import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import SkipLink from '../components/SkipLink';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import ChatWidget from '../components/ChatWidget';

/** Scroll to the hash target after client-side navigation (e.g. /projects/x → /#about). */
const useHashScroll = () => {
    const { pathname, hash } = useLocation();
    useEffect(() => {
        if (!hash) {
            window.scrollTo(0, 0);
            return;
        }
        const el = document.getElementById(decodeURIComponent(hash.slice(1)));
        el?.scrollIntoView();
    }, [pathname, hash]);
};

const PublicLayout = () => {
    useHashScroll();

    return (
        <div className="flex min-h-screen flex-col bg-bg">
            <SkipLink />
            <Navbar />
            <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
                <Outlet />
            </main>
            <Footer />
            <ChatWidget />
        </div>
    );
};

export default PublicLayout;
