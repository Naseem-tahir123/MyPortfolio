import { Eyebrow, Heading, Section, Skeleton, cx } from './ui';
import ErrorState from './ErrorState';
import { useSkills } from '../services/queries';
import { groupSkills } from '../lib/skills';

const SkillsSkeleton = () => (
    <div aria-hidden="true" className="border-b border-line">
        {[0, 1, 2].map((i) => (
            <div key={i} className="grid gap-4 border-t border-line py-6 md:grid-cols-[14rem_1fr] md:gap-8">
                <Skeleton className="h-6 w-32" />
                <div className="flex flex-wrap gap-2">
                    {[0, 1, 2, 3].map((j) => (
                        <Skeleton key={j} className="h-8 w-24" />
                    ))}
                </div>
            </div>
        ))}
    </div>
);

/** Core strengths first; otherwise the admin's order is kept (Array.prototype.sort is stable). */
const coreFirst = (skills) => [...skills].sort((a, b) => Number(b.is_core_strength) - Number(a.is_core_strength));

const chipBase = 'inline-flex min-h-9 items-center rounded-md border px-3 text-sm';

/**
 * Skills grouped by category, one full-width row per category (label left, chips right),
 * so uneven chip counts never leave holes. Categories are ordered by their lowest sort_order.
 */
const Skills = () => {
    const { data, error, loading, retry } = useSkills();
    const groups = groupSkills(data || []);

    return (
        <Section id="skills" reveal bordered aria-labelledby="skills-heading" aria-busy={(!data && loading) || undefined}>
            <Eyebrow>Capabilities</Eyebrow>
            <Heading id="skills-heading" size="h2" className="mt-3 mb-10">
                Skills
            </Heading>

            {!data && error ? (
                <ErrorState
                    title="Could not load skills"
                    message="The skills service did not respond. Try again in a moment."
                    onRetry={retry}
                    retrying={loading}
                />
            ) : !data ? (
                <SkillsSkeleton />
            ) : groups.length === 0 ? (
                <p className="text-muted">Skills are on their way.</p>
            ) : (
                <>
                    {data.some((skill) => skill.is_core_strength) && (
                        <p aria-hidden="true" className="-mt-4 mb-8 flex items-center gap-2 text-sm text-muted">
                            <span className={cx(chipBase, 'min-h-6 border-accent/30 bg-accent/10 px-2 text-xs font-medium text-text')}>
                                Skill
                            </span>
                            Core strength
                        </p>
                    )}
                    <div data-stagger className="border-b border-line">
                        {groups.map(({ category, skills }) => {
                            const headingId = `skills-${category.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
                            return (
                                <section
                                    key={category}
                                    aria-labelledby={headingId}
                                    className="grid gap-4 border-t border-line py-6 md:grid-cols-[14rem_1fr] md:items-baseline md:gap-8"
                                >
                                    <h3 id={headingId} className="font-display text-xl font-semibold tracking-tight text-text">
                                        {category}
                                    </h3>
                                    <ul className="flex flex-wrap gap-2">
                                        {coreFirst(skills).map((skill) => (
                                            <li key={skill.id}>
                                                <span
                                                    className={cx(
                                                        chipBase,
                                                        skill.is_core_strength
                                                            ? 'border-accent/30 bg-accent/10 font-medium text-text'
                                                            : 'border-line text-muted'
                                                    )}
                                                >
                                                    {skill.name}
                                                    {skill.is_core_strength && <span className="sr-only"> (core strength)</span>}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                </section>
                            );
                        })}
                    </div>
                </>
            )}
        </Section>
    );
};

export default Skills;
