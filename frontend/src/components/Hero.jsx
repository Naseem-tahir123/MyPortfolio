import { ArrowRight, Sparkles } from 'lucide-react';
import { Button, Container, Eyebrow, Heading, Skeleton } from './ui';
import ErrorState from './ErrorState';
import HeroParticles from './HeroParticles';
import RotatingText from './RotatingText';
import { useProfile, useSkills } from '../services/queries';
import { useChat } from '../context/ChatContext';

// The shell keeps one height for loading, error and loaded states so content
// arriving does not shift the page. 4rem = sticky navbar height.
const Shell = ({ children, busy = false, background = null }) => (
    <section
        aria-labelledby="hero-heading"
        aria-busy={busy || undefined}
        className="relative isolate flex min-h-[calc(100svh-4rem)] items-center overflow-hidden py-16"
    >
        {background}
        <Container>
            <div className="max-w-4xl">{children}</div>
        </Container>
    </section>
);

const HeroSkeleton = () => (
    <div aria-hidden="true">
        <Skeleton className="h-4 w-44" />
        <div className="mt-6 space-y-3">
            <Skeleton className="h-[clamp(2.75rem,6vw,5.5rem)] w-full max-w-3xl" />
            <Skeleton className="h-[clamp(2.75rem,6vw,5.5rem)] w-3/4 max-w-2xl" />
        </div>
        <div className="mt-8 max-w-2xl space-y-2.5">
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-5 w-5/6" />
        </div>
        <div className="mt-10 flex flex-wrap gap-3">
            <Skeleton className="h-12 w-40 rounded-md" />
            <Skeleton className="h-12 w-40 rounded-md" />
        </div>
    </div>
);

// Used until enough skills are marked as core strengths in the admin.
const FALLBACK_FOCUS = ['production RAG systems', 'LLM guardrails', 'secure FastAPI backends'];

const Hero = () => {
    const { data: profile, error, retry } = useProfile();
    const { data: skills } = useSkills();
    const core = (skills || []).filter((s) => s.is_core_strength).map((s) => s.name);
    const focus = core.length >= 3 ? core.slice(0, 6) : FALLBACK_FOCUS;
    const { openChat } = useChat();

    if (!profile && error) {
        return (
            <Shell>
                <span id="hero-heading" className="sr-only">Introduction</span>
                <ErrorState
                    title="Could not load this page"
                    message="The profile service did not respond. Try again in a moment."
                    onRetry={retry}
                />
            </Shell>
        );
    }

    if (!profile) {
        return (
            <Shell busy>
                <span id="hero-heading" className="sr-only">Loading introduction</span>
                <HeroSkeleton />
            </Shell>
        );
    }

    return (
        <Shell background={<HeroParticles />}>
            <div className="animate-enter">
                <Eyebrow className="flex items-center gap-2">
                    {profile.available_for_work ? (
                        <>
                            <span className="h-2 w-2 rounded-full bg-accent" aria-hidden="true" />
                            Available for new work
                        </>
                    ) : (
                        <span className="text-muted">{profile.name} · {profile.location}</span>
                    )}
                </Eyebrow>

                <Heading id="hero-heading" size="display" className="mt-6">
                    {profile.headline}
                </Heading>

                <p className="mt-6 font-mono text-base text-muted sm:text-lg">
                    <span className="text-text">Focused on</span>{' '}
                    <RotatingText words={focus} className="inline-flex items-baseline text-accent" />
                </p>

                <p className="mt-6 max-w-2xl text-lg text-muted sm:text-xl">{profile.tagline}</p>

                <div className="mt-10 flex flex-wrap gap-3">
                    <Button href="#projects" size="lg">
                        View projects
                        <ArrowRight size={18} aria-hidden="true" />
                    </Button>
                    <Button href="#about" size="lg" variant="secondary">
                        Read about me
                    </Button>
                    <Button size="lg" variant="ghost" onClick={(e) => openChat(e.currentTarget)}>
                        <Sparkles size={18} aria-hidden="true" />
                        Ask my AI
                    </Button>
                </div>
            </div>
        </Shell>
    );
};

export default Hero;
