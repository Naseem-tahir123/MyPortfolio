import { Heading } from '../components/ui';
import { useDocumentMeta } from '../hooks/useDocumentMeta';

/** Stand-in for admin sections that spec 10 builds (projects, skills, profile). */
const ComingSoon = ({ title = 'Not built yet', message = 'This section is not built yet.' }) => {
    useDocumentMeta({ title: `${title} · Admin` });
    return (
        <>
            <Heading size="h2" as="h1">{title}</Heading>
            <p className="mt-3 text-muted">{message}</p>
        </>
    );
};

export default ComingSoon;
