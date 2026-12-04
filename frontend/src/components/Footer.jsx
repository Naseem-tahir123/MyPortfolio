import { Mail } from 'lucide-react';
import { FiGithub, FiLinkedin } from 'react-icons/fi';
import { Container, Eyebrow, Skeleton } from './ui';
import { useProfile } from '../services/queries';

const Footer = () => {
    const { data: profile, loading } = useProfile();

    const links = profile
        ? [
              profile.email && { href: `mailto:${profile.email}`, label: profile.email, Icon: Mail },
              profile.github_url && { href: profile.github_url, label: 'GitHub', Icon: FiGithub, external: true },
              profile.linkedin_url && { href: profile.linkedin_url, label: 'LinkedIn', Icon: FiLinkedin, external: true },
          ].filter(Boolean)
        : [];

    return (
        // id="contact" is the target of the navbar's Contact link.
        <footer id="contact" className="scroll-mt-20 border-t border-line bg-bg py-12">
            <Container className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
                <div>
                    <Eyebrow>Contact</Eyebrow>
                    {loading && !profile ? (
                        <div aria-hidden="true" className="mt-4 flex flex-wrap gap-6">
                            <Skeleton className="h-5 w-52" />
                            <Skeleton className="h-5 w-20" />
                            <Skeleton className="h-5 w-20" />
                        </div>
                    ) : (
                        <ul className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
                            {links.map(({ href, label, Icon, external }) => (
                                <li key={label}>
                                    <a
                                        href={href}
                                        {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}
                                        className="inline-flex items-center gap-2 text-text transition-colors duration-(--duration-fast) ease-standard hover:text-accent"
                                    >
                                        <Icon size={18} aria-hidden="true" />
                                        {label}
                                    </a>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>

                <p className="text-sm text-muted">
                    {profile ? `© ${new Date().getFullYear()} ${profile.name}` : `© ${new Date().getFullYear()}`}
                    {profile?.location && <> · {profile.location}</>}
                </p>
            </Container>
        </footer>
    );
};

export default Footer;
