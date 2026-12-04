import { Outlet } from 'react-router-dom';

/**
 * Placeholder admin shell (spec 06). No public navbar, footer or chat widget.
 * Spec 09 replaces this with the real layout (auth guard, sidebar, logout).
 */
const AdminLayout = () => (
    <div className="min-h-screen bg-bg">
        <main id="main" tabIndex={-1} className="focus:outline-none">
            <Outlet />
        </main>
    </div>
);

export default AdminLayout;
