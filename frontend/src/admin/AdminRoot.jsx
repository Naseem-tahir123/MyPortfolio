import { Outlet } from 'react-router-dom';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { adminMeta } from '../lib/seo';

/** Wraps every /admin route (login included): no public chrome, never indexed. */
const AdminRoot = () => {
    useDocumentMeta(adminMeta());
    return (
        <div className="min-h-screen bg-bg text-text">
            <Outlet />
        </div>
    );
};

export default AdminRoot;
