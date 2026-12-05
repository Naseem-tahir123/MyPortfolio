import { useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import ErrorState from '../components/ErrorState';
import { useAuth } from '../hooks/useAuth';
import { LOGIN_PATH } from './redirect';

/**
 * Route guard for /admin/*. Checks the session with GET /auth/me once, then renders
 * `children` (or the nested route). With no session it redirects to the login page,
 * remembering the requested location so login can send the user back.
 */
const RequireAuth = ({ children }) => {
    const { status, checkSession } = useAuth();
    const location = useLocation();

    useEffect(() => {
        if (status === 'idle') checkSession();
    }, [status, checkSession]);

    if (status === 'authenticated') return children ?? <Outlet />;

    if (status === 'anonymous') {
        return <Navigate to={LOGIN_PATH} replace state={{ from: location }} />;
    }

    if (status === 'error') {
        return (
            <main id="main" className="mx-auto max-w-lg px-4 py-16">
                <ErrorState
                    title="Could not reach the server"
                    message="We could not check your session. Check your connection and try again."
                    onRetry={checkSession}
                />
            </main>
        );
    }

    return (
        <p role="status" className="px-4 py-16 text-center text-muted">
            Checking your session…
        </p>
    );
};

export default RequireAuth;
