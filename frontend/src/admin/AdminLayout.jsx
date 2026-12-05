import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { ExternalLink, FolderKanban, LayoutDashboard, LogOut, Sparkles, UserRound } from 'lucide-react';
import SkipLink from '../components/SkipLink';
import ThemeToggle from '../components/ThemeToggle';
import { Button, cx } from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import Toaster from './components/Toaster';
import { LOGIN_PATH } from './redirect';
import { clearToasts } from './toast';

const NAV = [
    { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/admin/projects', label: 'Projects', icon: FolderKanban },
    { to: '/admin/skills', label: 'Skills', icon: Sparkles },
    { to: '/admin/profile', label: 'Profile', icon: UserRound },
];

const linkClass = ({ isActive }) =>
    cx(
        'inline-flex min-h-10 items-center gap-2 rounded-md px-3 text-sm font-medium transition-colors duration-(--duration-fast) ease-standard',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
        isActive ? 'bg-accent/10 text-accent' : 'text-muted hover:bg-line/60 hover:text-text'
    );

/**
 * Admin shell: header (email, theme, logout) and navigation. The nav is a sidebar on
 * md+ and a wrapping top bar on small screens, so nothing scrolls sideways at 375 px.
 * No public navbar, footer or chat widget.
 */
const AdminLayout = () => {
    const { admin, signOut } = useAuth();
    const navigate = useNavigate();
    const [signingOut, setSigningOut] = useState(false);

    const onLogout = async () => {
        setSigningOut(true);
        await signOut(); // clears local state even if the request fails
        clearToasts();
        navigate(LOGIN_PATH, { replace: true });
    };

    return (
        <div className="flex min-h-screen flex-col">
            <SkipLink />
            <header className="flex items-center justify-between gap-3 border-b border-line bg-surface px-4 py-3 md:px-6">
                <span className="shrink-0 font-display text-lg font-semibold">Admin</span>
                <div className="flex min-w-0 items-center gap-2">
                    {admin?.email && (
                        <span className="hidden min-w-0 truncate text-sm text-muted sm:inline" title={admin.email}>
                            {admin.email}
                        </span>
                    )}
                    <ThemeToggle />
                    <Button variant="secondary" size="sm" onClick={onLogout} disabled={signingOut}>
                        <LogOut size={16} aria-hidden="true" />
                        {signingOut ? 'Logging out…' : 'Log out'}
                    </Button>
                </div>
            </header>

            <div className="flex flex-1 flex-col md:flex-row">
                <nav aria-label="Admin" className="border-b border-line bg-surface px-2 py-2 md:w-56 md:shrink-0 md:border-b-0 md:border-r md:px-3 md:py-4">
                    <ul className="flex flex-wrap gap-1 md:flex-col">
                        {NAV.map(({ to, label, icon: Icon, end }) => (
                            <li key={to}>
                                <NavLink to={to} end={end} className={linkClass}>
                                    <Icon size={16} aria-hidden="true" />
                                    {label}
                                </NavLink>
                            </li>
                        ))}
                        <li className="md:mt-4 md:border-t md:border-line md:pt-4">
                            <a href="/" className={linkClass({ isActive: false })}>
                                <ExternalLink size={16} aria-hidden="true" />
                                View site
                            </a>
                        </li>
                    </ul>
                </nav>

                <main id="main" tabIndex={-1} className="min-w-0 flex-1 px-4 py-6 focus:outline-none md:px-8 md:py-8">
                    <Outlet />
                </main>
            </div>
            <Toaster />
        </div>
    );
};

export default AdminLayout;
