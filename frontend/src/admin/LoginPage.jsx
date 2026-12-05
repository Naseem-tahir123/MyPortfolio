import { useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Button, Card, Heading } from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { loginErrorMessage, redirectTarget } from './redirect';

const inputClass =
    'mt-1.5 block w-full min-h-11 rounded-md border border-line bg-surface px-3 text-base text-text placeholder:text-muted focus:border-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40';

const LoginPage = () => {
    useDocumentMeta({ title: 'Sign in · Admin' });
    const { status, checkSession, signIn } = useAuth();
    const location = useLocation();
    const navigate = useNavigate();
    const target = redirectTarget(location.state?.from);

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const passwordRef = useRef(null);

    // Already logged in (e.g. opened /admin/login in a new tab)? Skip the form.
    useEffect(() => {
        if (status === 'idle') checkSession();
    }, [status, checkSession]);

    if (status === 'authenticated' && !submitting) return <Navigate to={target} replace />;

    const onSubmit = async (event) => {
        event.preventDefault();
        if (submitting) return;
        setSubmitting(true);
        setError('');
        try {
            await signIn(email.trim(), password);
            navigate(target, { replace: true });
        } catch (err) {
            setError(loginErrorMessage(err));
            setPassword('');
            setSubmitting(false);
            passwordRef.current?.focus();
        }
    };

    return (
        <main id="main" className="flex min-h-screen items-center justify-center px-4 py-12">
            <Card className="w-full max-w-sm">
                <Heading size="h3" as="h1">Admin sign in</Heading>
                <form className="mt-6 space-y-4" onSubmit={onSubmit}>
                    <div>
                        <label htmlFor="login-email" className="text-sm font-medium">Email</label>
                        <input
                            id="login-email"
                            type="email"
                            name="email"
                            autoComplete="username"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className={inputClass}
                            aria-describedby={error ? 'login-error' : undefined}
                        />
                    </div>
                    <div>
                        <label htmlFor="login-password" className="text-sm font-medium">Password</label>
                        <input
                            id="login-password"
                            ref={passwordRef}
                            type="password"
                            name="password"
                            autoComplete="current-password"
                            required
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className={inputClass}
                            aria-describedby={error ? 'login-error' : undefined}
                        />
                    </div>
                    {error && (
                        <p id="login-error" role="alert" className="rounded-md border border-danger/30 bg-danger/5 px-3 py-2 text-sm text-danger">
                            {error}
                        </p>
                    )}
                    <Button type="submit" className="w-full" disabled={submitting}>
                        {submitting ? 'Signing in…' : 'Sign in'}
                    </Button>
                </form>
            </Card>
        </main>
    );
};

export default LoginPage;
