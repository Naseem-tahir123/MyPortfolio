import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ExternalLink, PlayCircle } from 'lucide-react';
import { FiGithub } from 'react-icons/fi';
import { Button, Divider, Eyebrow, Heading, Section, Skeleton, Tag } from '../components/ui';
import ErrorState from '../components/ErrorState';
import VideoModal from '../components/VideoModal';
import { isNotFound, useProfile, useProject, useProjects } from '../services/queries';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { parseCaseStudy, toBlocks } from '../lib/parseCaseStudy';
import { isEmbeddable } from '../lib/videoEmbed';
import { safeHttpsUrl } from '../lib/links';
import { cardDescription, neighbours } from '../lib/projects';
import { projectMeta } from '../lib/seo';

const SECTIONS = [
    { key: 'problem', label: 'Problem' },
    { key: 'approach', label: 'Approach' },
    { key: 'architecture', label: 'Architecture & Guardrails' },
    { key: 'result', label: 'Result' },
];

const BULLET = /^\s*[-*]\s+/;

/** Markdown-lite body: blank-line paragraphs; a block of "- " lines becomes a list. */
const Prose = ({ text }) => (
    <div className="space-y-5 text-body text-text">
        {toBlocks(text).map((block, i) => {
            const lines = block.split('\n');
            if (lines.every((line) => BULLET.test(line))) {
                return (
                    <ul key={i} className="list-disc space-y-2 pl-5 marker:text-muted">
                        {lines.map((line, j) => (
                            <li key={j}>{line.replace(BULLET, '')}</li>
                        ))}
                    </ul>
                );
            }
            return (
                <p key={i} className="whitespace-pre-line">
                    {block}
                </p>
            );
        })}
    </div>
);

const CaseSection = ({ id, label, body }) => (
    <section aria-labelledby={id} className="grid gap-4 border-t border-line pt-8 md:grid-cols-[12rem_1fr] md:gap-10">
        <h2 id={id} className="font-mono text-label uppercase text-accent">
            {label}
        </h2>
        <div className="max-w-(--container-prose)">
            <Prose text={body} />
        </div>
    </section>
);

const outbound = 'inline-flex items-center gap-2 font-medium text-text underline-offset-4 hover:text-accent hover:underline';

const ProjectLinks = ({ project, onWatch }) => {
    const video = project.demo_video_url;
    if (!project.github_url && !project.live_url && !video) return null;

    return (
        <ul className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3" aria-label="Project links">
            {project.live_url && (
                <li>
                    <Button href={project.live_url} target="_blank" rel="noopener noreferrer">
                        <ExternalLink size={18} aria-hidden="true" />
                        Live app
                        <span className="sr-only">(opens in a new tab)</span>
                    </Button>
                </li>
            )}
            {video && (
                <li>
                    {isEmbeddable(video) ? (
                        <Button variant="secondary" onClick={onWatch}>
                            <PlayCircle size={18} aria-hidden="true" />
                            Watch demo
                        </Button>
                    ) : (
                        // Not on the embed allowlist: link out instead of framing it.
                        <Button variant="secondary" href={video} target="_blank" rel="noopener noreferrer">
                            <PlayCircle size={18} aria-hidden="true" />
                            Watch demo
                            <span className="sr-only">(opens in a new tab)</span>
                        </Button>
                    )}
                </li>
            )}
            {project.github_url && (
                <li>
                    <a href={project.github_url} target="_blank" rel="noopener noreferrer" className={outbound}>
                        <FiGithub size={18} aria-hidden="true" />
                        Source code
                        <span className="sr-only">(opens in a new tab)</span>
                    </a>
                </li>
            )}
        </ul>
    );
};

const PrevNext = ({ slug }) => {
    const { data } = useProjects();
    const { previous, next } = neighbours(data || [], slug);
    if (!previous && !next) return null;

    return (
        <nav aria-label="More case studies" className="mt-20 grid gap-4 border-t border-line pt-8 sm:grid-cols-2">
            {previous ? (
                <Link to={`/projects/${previous.slug}`} rel="prev" className="group rounded-md">
                    <span className="flex items-center gap-2 font-mono text-label uppercase text-muted">
                        <ArrowLeft size={14} aria-hidden="true" />
                        Previous
                    </span>
                    <span className="mt-2 block font-display text-h3 text-text group-hover:text-accent">{previous.title}</span>
                </Link>
            ) : (
                <span />
            )}
            {next && (
                <Link to={`/projects/${next.slug}`} rel="next" className="group rounded-md sm:text-right">
                    <span className="flex items-center gap-2 font-mono text-label uppercase text-muted sm:justify-end">
                        Next
                        <ArrowRight size={14} aria-hidden="true" />
                    </span>
                    <span className="mt-2 block font-display text-h3 text-text group-hover:text-accent">{next.title}</span>
                </Link>
            )}
        </nav>
    );
};

const BackLink = () => (
    <Link to="/projects" className="inline-flex items-center gap-2 text-muted hover:text-accent">
        <ArrowLeft size={16} aria-hidden="true" />
        All projects
    </Link>
);

const DetailSkeleton = () => (
    <div aria-hidden="true" className="mt-8">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="mt-4 h-12 w-3/4" />
        <Skeleton className="mt-6 h-5 w-full max-w-2xl" />
        <Skeleton className="mt-2 h-5 w-2/3 max-w-xl" />
        <div className="mt-6 flex gap-2">
            <Skeleton className="h-5 w-16" />
            <Skeleton className="h-5 w-20" />
            <Skeleton className="h-5 w-14" />
        </div>
        <div className="mt-16 space-y-10">
            {[0, 1, 2].map((i) => (
                <div key={i} className="space-y-2.5">
                    <Skeleton className="h-3 w-24" />
                    <Skeleton className="h-5 w-full" />
                    <Skeleton className="h-5 w-5/6" />
                </div>
            ))}
        </div>
    </div>
);

const ProjectNotFound = () => {
    useDocumentMeta({ title: 'Project not found', description: 'This project does not exist or is not published.' });
    return (
        <Section>
            <Eyebrow>404</Eyebrow>
            <Heading size="h2" as="h1" className="mt-3">
                Project not found
            </Heading>
            <p className="mt-4 text-muted">This project does not exist, has moved, or is not published yet.</p>
            <Link to="/projects" className="mt-8 inline-flex items-center gap-2 text-accent hover:underline">
                <ArrowLeft size={16} aria-hidden="true" />
                Browse all projects
            </Link>
        </Section>
    );
};

/** /projects/:slug: one case study. Unknown slugs and drafts render the 404 view. */
const ProjectDetail = () => {
    const { slug } = useParams();
    const { data: project, error, loading, retry } = useProject(slug);
    const { data: profile } = useProfile();
    const [videoOpen, setVideoOpen] = useState(false);

    useDocumentMeta(projectMeta(project, profile));

    if (isNotFound(error)) return <ProjectNotFound />;

    if (!project) {
        return (
            <Section aria-busy={!error || undefined}>
                <BackLink />
                {error ? (
                    <ErrorState
                        className="mt-8"
                        title="Could not load this case study"
                        message="The projects service did not respond. Try again in a moment."
                        onRetry={retry}
                        retrying={loading}
                    />
                ) : (
                    <>
                        <span className="sr-only" role="status">Loading case study</span>
                        <DetailSkeleton />
                    </>
                )}
            </Section>
        );
    }

    const caseStudy = parseCaseStudy(project.case_study);
    const cover = safeHttpsUrl(project.cover_image_url);

    return (
        <Section>
            <article aria-labelledby="project-title" className="animate-enter">
                <BackLink />

                <header className="mt-8">
                    <Eyebrow className="flex items-center gap-3">
                        Case study
                        {project.is_featured && <Tag accent>Featured</Tag>}
                    </Eyebrow>
                    <Heading id="project-title" size="display" as="h1" className="mt-4 max-w-4xl">
                        {project.title}
                    </Heading>
                    <p className="mt-6 max-w-(--container-prose) text-lg text-muted sm:text-xl">{cardDescription(project)}</p>

                    {project.tech_stack?.length > 0 && (
                        <ul className="mt-6 flex flex-wrap gap-2" aria-label="Tech stack">
                            {project.tech_stack.map((tech) => (
                                <li key={tech}>
                                    <Tag>{tech}</Tag>
                                </li>
                            ))}
                        </ul>
                    )}

                    <ProjectLinks project={project} onWatch={() => setVideoOpen(true)} />
                </header>

                {cover && (
                    <img
                        src={cover}
                        alt={project.title}
                        width={1280}
                        height={720}
                        loading="lazy"
                        decoding="async"
                        className="mt-10 aspect-video h-auto w-full rounded-lg border border-line object-cover"
                    />
                )}

                <Divider className="my-14" />

                <div className="space-y-12">
                    {caseStudy.intro && (
                        <div className="max-w-(--container-prose)">
                            <Prose text={caseStudy.intro} />
                        </div>
                    )}
                    {SECTIONS.filter((s) => caseStudy[s.key]).map((s) => (
                        <CaseSection key={s.key} id={`section-${s.key}`} label={s.label} body={caseStudy[s.key]} />
                    ))}
                    {caseStudy.extra
                        .filter((s) => s.body)
                        .map((s, i) => (
                            <CaseSection key={`extra-${i}`} id={`section-extra-${i}`} label={s.heading} body={s.body} />
                        ))}
                </div>

                <PrevNext slug={project.slug} />
            </article>

            <VideoModal
                isOpen={videoOpen}
                onClose={() => setVideoOpen(false)}
                videoUrl={project.demo_video_url}
                title={project.title}
            />
        </Section>
    );
};

export default ProjectDetail;
