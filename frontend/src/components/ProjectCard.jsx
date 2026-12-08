import { Link } from 'react-router-dom';
import { ArrowUpRight, ImageOff } from 'lucide-react';
import { Card, Heading, Skeleton, Tag, cx } from './ui';
import { safeHttpsUrl } from '../lib/links';
import { cardDescription } from '../lib/projects';

const MAX_TAGS = 5;
export const COVER_WIDTH = 640;
export const COVER_HEIGHT = 320;

/**
 * Editorial project card. The title link is stretched over the whole card, so the
 * card is one tab stop and its accessible name is the project title.
 */
const ProjectCard = ({ project, headingLevel = 'h3', className }) => {
    const tags = project.tech_stack || [];
    const shown = tags.slice(0, MAX_TAGS);
    const hidden = tags.length - shown.length;
    const cover = safeHttpsUrl(project.cover_image_url);

    return (
        <Card
            as="article"
            interactive
            className={cx(
                'group relative flex h-full flex-col focus-within:border-muted focus-within:shadow-card',
                className
            )}
        >
            <div className="-mx-6 -mt-6 mb-5 overflow-hidden rounded-t-lg md:-mx-8 md:-mt-8 md:mb-6">
                {cover ? (
                    <img
                        src={cover}
                        alt={project.title}
                        width={COVER_WIDTH}
                        height={COVER_HEIGHT}
                        loading="lazy"
                        decoding="async"
                        className="aspect-2/1 h-auto w-full object-cover object-top transition-transform duration-500 ease-standard group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                    />
                ) : (
                    <div aria-hidden="true" className="flex aspect-2/1 w-full items-center justify-center bg-line/40 text-muted transition-colors duration-(--duration-base) group-hover:bg-line/60">
                        <ImageOff size={28} />
                    </div>
                )}
            </div>

            {project.is_featured && (
                <Tag accent className="mb-4 self-start">
                    Featured
                </Tag>
            )}

            <Heading size="h3" as={headingLevel} className="flex items-start justify-between gap-4">
                <Link
                    to={`/projects/${project.slug}`}
                    className="rounded-sm after:absolute after:inset-0 after:rounded-lg after:content-[''] group-hover:text-accent focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-accent"
                >
                    {project.title}
                </Link>
                <ArrowUpRight
                    size={20}
                    aria-hidden="true"
                    className="mt-1 shrink-0 text-muted transition-transform duration-(--duration-fast) ease-standard group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent"
                />
            </Heading>

            <p className="mt-3 line-clamp-3 text-muted">{cardDescription(project)}</p>

            {shown.length > 0 && (
                <ul className="mt-auto flex flex-wrap gap-2 pt-6" aria-label="Tech stack">
                    {shown.map((tech) => (
                        <li key={tech}>
                            <Tag>{tech}</Tag>
                        </li>
                    ))}
                    {hidden > 0 && (
                        <li>
                            <Tag aria-label={`${hidden} more`}>+{hidden}</Tag>
                        </li>
                    )}
                </ul>
            )}
        </Card>
    );
};

export const ProjectCardSkeleton = () => (
    <div aria-hidden="true" className="rounded-lg border border-line bg-surface p-6 md:p-8">
        <Skeleton className="h-7 w-2/3" />
        <div className="mt-4 space-y-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
        </div>
        <div className="mt-8 flex gap-2">
            <Skeleton className="h-5 w-16" />
            <Skeleton className="h-5 w-20" />
            <Skeleton className="h-5 w-14" />
        </div>
    </div>
);

export default ProjectCard;
