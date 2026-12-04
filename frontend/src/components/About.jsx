import { Eyebrow, Heading, Section, Skeleton } from './ui';
import { useProfile } from '../services/queries';

/** Split text into paragraphs on blank lines. */
export const toParagraphs = (text = '') =>
    text
        .split(/\r?\n\s*\r?\n/)
        .map((p) => p.trim())
        .filter(Boolean);

const AboutSkeleton = () => (
    <div aria-hidden="true" className="grid gap-12 md:grid-cols-[2fr_1fr]">
        <div className="space-y-6">
            {[0, 1].map((i) => (
                <div key={i} className="space-y-2.5">
                    <Skeleton className="h-5 w-full" />
                    <Skeleton className="h-5 w-full" />
                    <Skeleton className="h-5 w-2/3" />
                </div>
            ))}
        </div>
        <div className="space-y-5">
            {[0, 1, 2].map((i) => (
                <div key={i} className="space-y-2">
                    <Skeleton className="h-3 w-20" />
                    <Skeleton className="h-5 w-40" />
                </div>
            ))}
        </div>
    </div>
);

const About = () => {
    const { data: profile } = useProfile();

    // Error is reported once, by the Hero; the section keeps its skeleton until retry succeeds.
    const facts = profile
        ? [
              { label: 'Role', value: profile.headline },
              { label: 'Based in', value: profile.location },
              {
                  label: 'Availability',
                  value: profile.available_for_work ? 'Open to new work' : 'Not taking new work right now',
              },
          ].filter((f) => f.value)
        : [];

    return (
        <Section id="about" bordered aria-labelledby="about-heading" aria-busy={!profile || undefined}>
            <Eyebrow>About</Eyebrow>
            <Heading id="about-heading" size="h2" className="mt-3 mb-10">
                {profile ? `About ${profile.name.split(' ')[0]}` : 'About'}
            </Heading>

            {!profile ? (
                <AboutSkeleton />
            ) : (
                <div className="grid gap-12 md:grid-cols-[2fr_1fr]">
                    <div className="max-w-(--container-prose) space-y-6 text-body text-text">
                        {toParagraphs(profile.about).map((paragraph, i) => (
                            <p key={i}>{paragraph}</p>
                        ))}
                    </div>

                    <dl className="space-y-5 border-t border-line pt-6 md:border-l md:border-t-0 md:pl-8 md:pt-0">
                        {facts.map((fact) => (
                            <div key={fact.label}>
                                <dt className="font-mono text-label uppercase text-muted">{fact.label}</dt>
                                <dd className="mt-1 text-text">{fact.value}</dd>
                            </div>
                        ))}
                    </dl>
                </div>
            )}
        </Section>
    );
};

export default About;
