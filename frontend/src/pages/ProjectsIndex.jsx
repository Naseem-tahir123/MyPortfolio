import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Eyebrow, Heading, Section, cx } from '../components/ui';
import ErrorState from '../components/ErrorState';
import ProjectCard, { ProjectCardSkeleton } from '../components/ProjectCard';
import { useProjects, useProfile } from '../services/queries';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { allTags, hasTag } from '../lib/projects';

const chip =
    'inline-flex min-h-9 items-center rounded-sm border px-3 font-mono text-label transition-colors duration-(--duration-fast) ease-standard';

/** /projects: every published project in sort_order, with a client-side tag filter in ?tag=. */
const ProjectsIndex = () => {
    const { data, error, loading, retry } = useProjects();
    const { data: profile } = useProfile();
    const [params, setParams] = useSearchParams();
    const activeTag = params.get('tag') || '';

    const tags = useMemo(() => allTags(data || []), [data]);
    const visible = useMemo(
        () => (data || []).filter((p) => !activeTag || hasTag(p, activeTag)),
        [data, activeTag]
    );

    useDocumentMeta({
        title: `Projects${profile?.name ? ` · ${profile.name}` : ''}`,
        description: profile?.name
            ? `Case studies of AI and software projects built by ${profile.name}.`
            : 'Case studies of AI and software projects.',
    });

    const selectTag = (tag) => {
        const next = new URLSearchParams(params);
        if (!tag || tag.toLowerCase() === activeTag.toLowerCase()) next.delete('tag');
        else next.set('tag', tag);
        setParams(next, { replace: true });
    };

    const isActive = (tag) => (tag ? tag.toLowerCase() === activeTag.toLowerCase() : !activeTag);

    return (
        <Section aria-labelledby="projects-index-heading" aria-busy={(!data && loading) || undefined}>
            <Eyebrow>Work</Eyebrow>
            <Heading id="projects-index-heading" size="h2" as="h1" className="mt-3">
                All projects
            </Heading>
            <p className="mt-4 max-w-(--container-prose) text-muted">
                Each project is written up as a case study: the problem, the approach, the architecture and the result.
            </p>

            {tags.length > 0 && (
                <div className="mt-10">
                    <p id="tag-filter-label" className="font-mono text-label uppercase text-muted">
                        Filter by technology
                    </p>
                    <ul aria-labelledby="tag-filter-label" className="mt-3 flex flex-wrap gap-2">
                        {['', ...tags].map((tag) => (
                            <li key={tag || '__all'}>
                                <button
                                    type="button"
                                    aria-pressed={isActive(tag)}
                                    onClick={() => selectTag(tag)}
                                    className={cx(
                                        chip,
                                        isActive(tag)
                                            ? 'border-accent bg-accent text-on-accent'
                                            : 'border-line text-muted hover:border-text hover:text-text'
                                    )}
                                >
                                    {tag || 'All'}
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            <div className="mt-10">
                {!data && error ? (
                    <ErrorState
                        title="Could not load projects"
                        message="The projects service did not respond. Try again in a moment."
                        onRetry={retry}
                        retrying={loading}
                    />
                ) : !data ? (
                    <div className="grid gap-6 md:grid-cols-2">
                        {[0, 1, 2, 3].map((i) => (
                            <ProjectCardSkeleton key={i} />
                        ))}
                    </div>
                ) : (
                    <>
                        <p className="sr-only" role="status">
                            {activeTag
                                ? `${visible.length} ${visible.length === 1 ? 'project' : 'projects'} tagged ${activeTag}`
                                : `${visible.length} projects`}
                        </p>
                        {visible.length === 0 ? (
                            <p className="text-muted">
                                {activeTag ? (
                                    <>
                                        No projects use {activeTag}.{' '}
                                        <button type="button" className="text-accent hover:underline" onClick={() => selectTag('')}>
                                            Show all projects
                                        </button>
                                    </>
                                ) : (
                                    'Case studies are on their way.'
                                )}
                            </p>
                        ) : (
                            <ul className="grid gap-6 md:grid-cols-2">
                                {visible.map((project) => (
                                    <li key={project.id}>
                                        <ProjectCard project={project} headingLevel="h2" />
                                    </li>
                                ))}
                            </ul>
                        )}
                    </>
                )}
            </div>
        </Section>
    );
};

export default ProjectsIndex;
