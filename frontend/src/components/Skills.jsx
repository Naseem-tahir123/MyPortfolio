import { useState, useEffect } from 'react';
import { getSkills } from '../services/api';
import { Code2, Loader } from 'lucide-react';

const Skills = () => {
    // 1. Define the component's state
    const [skills, setSkills] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    // 2. Make an API call when the component loads using useEffect
    useEffect(() => {
        const fetchData = async () => {
            try {
                const data = await getSkills();
                setSkills(data);
                setLoading(false);
            } catch (err) {
                console.error("API Error:", err);
                setError("Failed to load skills. Please ensure backend is running.");
                setLoading(false);
            }
        };

        fetchData();
    }, []); // An empty array [] means this runs only once when the component mounts

    return (
        <section id="skills" className="scroll-mt-16 border-t border-line bg-bg px-5 py-16 sm:px-6 md:py-20">
            <div className="max-w-6xl mx-auto">

                {/* Section Header */}
                <div className="mb-9 flex items-end justify-between gap-5 md:mb-10">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-accent/20 bg-accent/10"><Code2 className="text-accent" size={20} /></div>
                        <div>
                            <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-accent">Capabilities</p>
                            <h2 className="text-2xl font-bold tracking-tight text-text md:text-3xl">Technical Arsenal</h2>
                        </div>
                    </div>
                    <p className="hidden max-w-xs text-right text-sm leading-relaxed text-muted sm:block">A focused stack for reliable AI products.</p>
                </div>

                {/* Loading & Error States */}
                {loading && (
                    <div className="flex items-center justify-center py-10 text-accent">
                        <Loader className="animate-spin" size={40} />
                    </div>
                )}

                {error && (
                    <div className="text-danger bg-danger/10 p-4 rounded-lg border border-danger/20">
                        {error}
                    </div>
                )}

                {/* Skills Grid Display */}
                {!loading && !error && (
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                        {skills.map((skill) => (
                            <div
                                key={skill.id}
                                // Highlight core strengths with a different design
                                className={`group relative overflow-hidden rounded-xl border px-4 py-3.5 transition-all duration-(--duration-base) ease-standard hover:-translate-y-0.5 hover:shadow-card ${skill.is_core_strength
                                        ? 'border-accent/25 bg-accent/[0.06] hover:border-accent/55'
                                        : 'border-line bg-surface/55 hover:border-line hover:bg-surface'
                                    }`}
                            >
                                <div className="pointer-events-none absolute inset-x-0 top-0 h-px origin-left scale-x-0 bg-accent/80 transition-transform duration-(--duration-base) ease-standard group-hover:scale-x-100" />
                                <div className="flex items-center justify-between gap-3">
                                    <h3 className="text-[15px] font-semibold tracking-tight text-text transition-colors group-hover:text-accent">{skill.name}</h3>
                                    {skill.is_core_strength && (
                                        <span className="shrink-0 rounded-full border border-accent/15 bg-accent/10 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-[0.1em] text-accent">
                                            Core Strength
                                        </span>
                                    )}
                                </div>
                                <p className="mt-1.5 text-[11px] font-medium text-muted transition-colors group-hover:text-muted">{skill.category}</p>
                            </div>
                        ))}
                    </div>
                )}

            </div>
        </section>
    );
};

export default Skills;

