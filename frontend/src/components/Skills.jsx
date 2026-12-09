import { Card, Eyebrow, Heading, Section, Skeleton, cx } from './ui';
import ErrorState from './ErrorState';
import { useSkills } from '../services/queries';
import { groupSkills } from '../lib/skills';

const SkillsSkeleton = () => (
    <div aria-hidden="true" className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
            <Card key={i}>
                <Skeleton className="h-6 w-32" />
                <div className="mt-5 flex flex-wrap gap-2">
                    {[0, 1, 2, 3].map((j) => (
                        <Skeleton key={j} className="h-6 w-20" />
                    ))}
                </div>
            </Card>
        ))}
    </div>
);

/** Skills grouped by category; categories ordered by their lowest sort_order. */
const Skills = () => {
    const { data, error, loading, retry } = useSkills();
    const groups = groupSkills(data || []);

    return (
        <Section id="skills" bordered aria-labelledby="skills-heading" aria-busy={(!data && loading) || undefined}>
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
                            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                            Core strength
                        </p>
                    )}
                    <div className="grid items-start gap-6 md:grid-cols-2 lg:grid-cols-3">
                        {groups.map(({ category, skills }) => {
                            const headingId = `skills-${category.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
                            return (
                                <Card
                                    as="section"
                                    key={category}
                                    aria-labelledby={headingId}
                                    className="animate-enter p-6 transition-[border-color,box-shadow] duration-(--duration-base) ease-standard hover:border-muted hover:shadow-card md:p-6"
                                >
                                    <Heading id={headingId} size="h3">
                                        {category}
                                    </Heading>
                                    <ul className="mt-5 flex flex-wrap gap-2">
                                        {skills.map((skill) => (
                                            <li key={skill.id}>
                                                <span
                                                    className={cx(
                                                        'inline-flex items-center gap-2 rounded-sm border px-2.5 py-1 text-sm text-text transition-colors duration-(--duration-fast) ease-standard hover:border-accent',
                                                        skill.is_core_strength ? 'border-accent/40 bg-accent/5' : 'border-line'
                                                    )}
                                                >
                                                    {skill.name}
                                                    {skill.is_core_strength && (
                                                        <>
                                                            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-accent" />
                                                            <span className="sr-only">(core strength)</span>
                                                        </>
                                                    )}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                </Card>
                            );
                        })}
                    </div>
                </>
            )}
        </Section>
    );
};

export default Skills;
