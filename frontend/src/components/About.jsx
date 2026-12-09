import { ArrowRight, FileText } from 'lucide-react';
import NavAnchor from './NavAnchor';
import { Button, Eyebrow, Heading, Section, Skeleton, cx } from './ui';
import { externalLinkProps, safeHttpsUrl } from '../lib/links';
import { useProfile } from '../services/queries';

/** Split text into paragraphs on blank lines. */
export const toParagraphs = (text = '') =>
    text
        .split(/\r?\n\s*\r?\n/)
        .map((p) => p.trim())
        .filter(Boolean);

const AboutSkeleton = () => (
    <div aria-hidden="true" className="grid items-start gap-10 md:grid-cols-[15rem_1fr] md:gap-14">
        <Skeleton className="aspect-4/5 w-40 rounded-xl md:w-full" />
        <div>
            <div className="space-y-6">
                {[0, 1].map((i) => (
                    <div key={i} className="space-y-2.5">
                        <Skeleton className="h-5 w-full" />
                        <Skeleton className="h-5 w-full" />
                        <Skeleton className="h-5 w-2/3" />
                    </div>
                ))}
            </div>
            <div className="mt-10 grid gap-6 border-t border-line pt-6 sm:grid-cols-3">
                {[0, 1, 2].map((i) => (
                    <div key={i} className="space-y-2">
                        <Skeleton className="h-3 w-20" />
                        <Skeleton className="h-5 w-36" />
                    </div>
                ))}
            </div>
        </div>
    </div>
);

const About = () => {
    const { data: profile } = useProfile();
    const photo = profile ? safeHttpsUrl(profile.photo_url) : null;
    const resume = profile ? safeHttpsUrl(profile.resume_url) : null;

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
        <Section id="about" reveal bordered aria-labelledby="about-heading" aria-busy={!profile || undefined}>
            <Eyebrow>About</Eyebrow>
            <Heading id="about-heading" size="h2" className="mt-3 mb-10">
                {profile ? `About ${profile.name.split(' ')[0]}` : 'About'}
            </Heading>

            {!profile ? (
                <AboutSkeleton />
            ) : (
                // Photo left, story right; the facts sit in a row under the text, so neither
                // column runs far past the other.
                <div className={cx('grid items-start gap-10', photo && 'md:grid-cols-[15rem_1fr] md:gap-14')}>
                    {photo && (
                        <img
                            src={photo}
                            alt={profile.name}
                            width={240}
                            height={300}
                            loading="lazy"
                            decoding="async"
                            className="aspect-4/5 h-auto w-40 rounded-xl border border-line object-cover object-top shadow-card md:w-full"
                        />
                    )}

                    <div>
                        <div className="max-w-(--container-prose) space-y-6 text-body text-text">
                            {toParagraphs(profile.about).map((paragraph, i) => (
                                <p key={i}>{paragraph}</p>
                            ))}
                        </div>

                        <dl data-stagger className="mt-10 grid gap-6 border-t border-line pt-6 sm:grid-cols-3">
                            {facts.map((fact) => (
                                <div key={fact.label}>
                                    <dt className="font-mono text-label uppercase text-muted">{fact.label}</dt>
                                    <dd className="mt-1 text-text">{fact.value}</dd>
                                </div>
                            ))}
                        </dl>

                        <div className="mt-8 flex flex-wrap items-center gap-3">
                            <NavAnchor
                                to="contact"
                                className="inline-flex min-h-11 items-center gap-2 rounded-md bg-accent px-5 font-medium text-on-accent transition-colors duration-(--duration-fast) ease-standard hover:bg-accent/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                            >
                                Get in touch
                                <ArrowRight size={16} aria-hidden="true" />
                            </NavAnchor>
                            {resume && (
                                <Button variant="secondary" href={resume} {...externalLinkProps}>
                                    <FileText size={16} aria-hidden="true" />
                                    Resume<span className="sr-only"> (opens in a new tab)</span>
                                </Button>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </Section>
    );
};

export default About;
