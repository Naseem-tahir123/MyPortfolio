import { Link } from 'react-router-dom';
import { Eyebrow, Heading, Section } from '../components/ui';
import { useDocumentMeta } from '../hooks/useDocumentMeta';

const NotFound = () => {
    useDocumentMeta({ title: 'Page not found', robots: 'noindex' });
    return (
    <Section>
        <Eyebrow>404</Eyebrow>
        <Heading size="h2" as="h1" className="mt-3">Page not found</Heading>
        <p className="mt-4 text-muted">The page you are looking for does not exist or has moved.</p>
        <Link to="/" className="mt-8 inline-block text-accent hover:underline">Go to the home page</Link>
    </Section>
    );
};

export default NotFound;
