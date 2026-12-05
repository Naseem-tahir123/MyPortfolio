import { Link } from 'react-router-dom';
import ErrorState from '../components/ErrorState';
import { Card, Heading, Skeleton } from '../components/ui';
import { useApi } from '../hooks/useApi';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { getAdminProjects, getAdminSkills } from '../services/adminApi';

const countDrafts = (items) => (items || []).filter((item) => item.status === 'draft').length;

const Stat = ({ label, value, loading, to }) => {
    const body = (
        <>
            <p className="text-sm text-muted">{label}</p>
            {loading ? (
                <Skeleton className="mt-2 h-9 w-16" />
            ) : (
                <p className="mt-1 font-display text-h2 font-semibold">{value}</p>
            )}
        </>
    );
    if (!to) return <Card className="p-5 md:p-6">{body}</Card>;
    return (
        <Card
            as={Link}
            to={to}
            interactive
            className="block p-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent md:p-6"
        >
            {body}
        </Card>
    );
};

/** Admin landing page: project, skill and draft counts. */
const Dashboard = () => {
    useDocumentMeta({ title: 'Dashboard · Admin' });
    const projects = useApi('admin:projects', getAdminProjects);
    const skills = useApi('admin:skills', getAdminSkills);

    const loading = projects.loading || skills.loading;
    const error = projects.error || skills.error;
    const retry = () => {
        if (projects.error) projects.retry();
        if (skills.error) skills.retry();
    };

    return (
        <>
            <Heading size="h2" as="h1">Dashboard</Heading>
            {error && !loading ? (
                <ErrorState className="mt-6" message="We could not load your content counts." onRetry={retry} />
            ) : (
                <div className="mt-6 grid gap-4 sm:grid-cols-3">
                    <Stat label="Projects" value={projects.data?.length ?? 0} loading={projects.loading} to="/admin/projects" />
                    <Stat label="Skills" value={skills.data?.length ?? 0} loading={skills.loading} to="/admin/skills" />
                    <Stat label="Drafts" value={countDrafts(projects.data) + countDrafts(skills.data)} loading={loading} />
                </div>
            )}
        </>
    );
};

export default Dashboard;
