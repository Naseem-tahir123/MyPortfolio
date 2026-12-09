import { FileText, Mail } from 'lucide-react';
import { FiGithub, FiLinkedin } from 'react-icons/fi';
import { Button, Eyebrow, Heading, Section, Skeleton } from './ui';
import { useProfile } from '../services/queries';
import { externalLinkProps, safeHttpsUrl } from '../lib/links';

const ContactSkeleton = () => (
    <div aria-hidden="true">
        <Skeleton className="h-5 w-full max-w-md" />
        <div className="mt-8 flex flex-wrap gap-3">
            <Skeleton className="h-12 w-64 rounded-md" />
            <Skeleton className="h-12 w-32 rounded-md" />
            <Skeleton className="h-12 w-32 rounded-md" />
        </div>
    </div>
);

/** Contact section: mailto CTA, LinkedIn, GitHub and an optional resume link. Target of the navbar's #contact. */
const Contact = () => {
    const { data: profile } = useProfile();

    // Only https:// links are rendered; anything else (javascript:, data:, blank) is dropped.
    const links = profile
        ? [
              { href: safeHttpsUrl(profile.linkedin_url), label: 'LinkedIn', Icon: FiLinkedin },
              { href: safeHttpsUrl(profile.github_url), label: 'GitHub', Icon: FiGithub },
              { href: safeHttpsUrl(profile.resume_url), label: 'Resume', Icon: FileText },
          ].filter((link) => link.href)
        : [];

    return (
        // Profile errors are reported once, by the Hero; this section keeps its skeleton until retry succeeds.
        <Section id="contact" reveal bordered aria-labelledby="contact-heading" aria-busy={!profile || undefined}>
            <Eyebrow>Contact</Eyebrow>
            <Heading id="contact-heading" size="h2" className="mt-3 mb-6">
                Let&apos;s talk
            </Heading>

            {!profile ? (
                <ContactSkeleton />
            ) : (
                <>
                    <p className="max-w-(--container-prose) text-body text-muted">
                        {profile.available_for_work
                            ? 'I am open to new work. Email is the fastest way to reach me.'
                            : 'I am not taking on new work right now, but I am happy to hear from you.'}
                    </p>

                    <div className="mt-8 flex flex-wrap items-center gap-3">
                        {profile.email && (
                            <Button href={`mailto:${profile.email}`} size="lg" className="break-all">
                                <Mail size={18} aria-hidden="true" />
                                Email {profile.email}
                            </Button>
                        )}
                        {links.map(({ href, label, Icon }) => (
                            <Button key={label} variant="secondary" size="lg" href={href} {...externalLinkProps}>
                                <Icon size={18} aria-hidden="true" />
                                {label}
                                <span className="sr-only"> (opens in a new tab)</span>
                            </Button>
                        ))}
                    </div>
                </>
            )}
        </Section>
    );
};

export default Contact;
