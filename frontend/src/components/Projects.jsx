import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Eyebrow, Heading, Section } from './ui';
import ErrorState from './ErrorState';
import ProjectCard, { ProjectCardSkeleton } from './ProjectCard';
import { useProjects } from '../services/queries';
import { featuredFirst } from '../lib/projects';

const HOME_LIMIT = 4;

/** Home page section: featured projects first, up to four cards, then a link to /projects. */
const Projects = () => {
    const { data, error, loading, retry } = useProjects();
    const projects = featuredFirst(data || []).slice(0, HOME_LIMIT);
    const total = data?.length ?? 0;

    return (
        <Section id="projects" reveal bordered aria-labelledby="projects-heading" aria-busy={(!data && loading) || undefined}>
            <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
                <div>
                    <Eyebrow>Selected work</Eyebrow>
                    <Heading id="projects-heading" size="h2" className="mt-3">
                        Case studies
                    </Heading>
                </div>
                {total > 0 && (
                    <Link
                        to="/projects"
                        className="inline-flex items-center gap-2 font-medium text-accent underline-offset-4 hover:underline"
                    >
                        All projects{total > HOME_LIMIT ? ` (${total})` : ''}
                        <ArrowRight size={16} aria-hidden="true" />
                    </Link>
                )}
            </div>

            {!data && error ? (
                <ErrorState
                    title="Could not load projects"
                    message="The projects service did not respond. Try again in a moment."
                    onRetry={retry}
                    retrying={loading}
                />
            ) : !data ? (
                <div className="grid gap-6 md:grid-cols-2">
                    {Array.from({ length: HOME_LIMIT }, (_, i) => (
                        <ProjectCardSkeleton key={i} />
                    ))}
                </div>
            ) : projects.length === 0 ? (
                <p className="text-muted">Case studies are on their way.</p>
            ) : (
                <ul data-stagger className="grid gap-6 md:grid-cols-2">
                    {projects.map((project) => (
                        <li key={project.id} className="animate-enter">
                            <ProjectCard project={project} />
                        </li>
                    ))}
                </ul>
            )}
        </Section>
    );
};

export default Projects;
