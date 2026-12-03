import { Terminal, ArrowRight, Bot } from 'lucide-react';

const Hero = () => {
    return (
        <section className="relative flex min-h-screen items-center justify-center overflow-hidden px-5 pb-12 pt-24 sm:px-6">
            <div className="relative mx-auto max-w-4xl space-y-7 text-center md:space-y-8">

                {/* Availability / Status Badge */}
                <div className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-1.5 text-xs font-medium text-text shadow-sm">
                    <span className="w-2 h-2 rounded-full bg-accent animate-pulse"></span>
                    Building Production-Ready AI Systems
                </div>

                {/* Main Headline */}
                <h1 className="text-4xl font-extrabold tracking-[-0.045em] text-text sm:text-5xl md:text-7xl">
                    Hi, I'm <span className="text-accent">Naseem Tahir</span>
                </h1>

                {/* Value Proposition (Positioning from Phase 1) */}
                <p className="mx-auto max-w-2xl text-lg leading-relaxed text-muted sm:text-xl md:text-2xl">
                    Applied AI Engineer specializing in <span className="text-text font-semibold">LLMs, Hybrid RAG</span>, and secure <span className="text-text font-semibold">FastAPI backends</span>. I turn AI research into real-world software.
                </p>

                {/* Call To Action Buttons */}
                <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
                    <a href="#projects" className="flex items-center gap-2 rounded-lg bg-accent px-6 py-3.5 font-bold text-on-accent transition-colors duration-(--duration-fast) ease-standard hover:bg-accent/85 sm:px-7">
                        <Terminal size={20} />
                        View Projects
                    </a>

                    <button className="flex items-center gap-2 rounded-lg border border-line bg-surface/70 px-6 py-3.5 font-semibold text-text transition-colors duration-(--duration-fast) ease-standard hover:border-accent/50 hover:bg-surface sm:px-7">
                        <Bot size={20} className="text-accent" />
                        Chat with my Resume
                    </button>
                </div>

                {/* Small Tech Stack indicator */}
                <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 pt-8 text-xs font-medium text-muted sm:pt-10 sm:text-sm">
                    <p>Powered by:</p>
                    <div className="flex gap-4">
                        <span>FastAPI</span>
                        <span>•</span>
                        <span>PostgreSQL (pgvector)</span>
                        <span>•</span>
                        <span>React</span>
                    </div>
                </div>

            </div>
        </section>
    );
};

export default Hero;
