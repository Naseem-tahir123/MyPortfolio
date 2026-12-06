import { cardDescription } from './projects';
import { safeHttpsUrl } from './links';

export const SITE_URL = (import.meta.env?.VITE_SITE_URL || 'https://naseemtahir-ai.vercel.app').replace(/\/+$/, '');
export const DEFAULT_IMAGE = '/og/default.png';
export const DESCRIPTION_MAX = 160;

/** Collapse whitespace and cut to `max` characters on a word boundary, adding an ellipsis. */
export const truncate = (text, max = DESCRIPTION_MAX) => {
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    if (clean.length <= max) return clean;
    const cut = clean.slice(0, max - 1);
    const space = cut.lastIndexOf(' ');
    return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s.,;:-]+$/, '')}…`;
};

export const absoluteUrl = (path = '/') => (/^https?:\/\//.test(path) ? path : `${SITE_URL}${path.startsWith('/') ? '' : '/'}${path}`);

const jobTitle = 'AI Engineer';

export const homeMeta = (profile) => {
    const name = profile?.name || 'Naseem Tahir';
    return {
        title: `${name} — AI Engineer (LLMs, RAG, FastAPI)`,
        description: truncate(profile?.tagline) || undefined,
        path: '/',
        type: 'website',
        jsonLd: personJsonLd(profile),
    };
};

export const projectsIndexMeta = (profile) => ({
    title: `Projects${profile?.name ? ` · ${profile.name}` : ''}`,
    description: profile?.name
        ? `Case studies of AI and software projects built by ${profile.name}.`
        : 'Case studies of AI and software projects.',
    path: '/projects',
    type: 'website',
});

export const projectMeta = (project, profile) => {
    if (!project) return {};
    return {
        title: `${project.title} · Case study${profile?.name ? ` · ${profile.name}` : ''}`,
        description: truncate(cardDescription(project)),
        path: `/projects/${project.slug}`,
        type: 'article',
        jsonLd: projectJsonLd(project, profile),
    };
};

export const adminMeta = () => ({ robots: 'noindex' });

/** schema.org Person. Only https links go into sameAs. */
export function personJsonLd(profile) {
    if (!profile) return undefined;
    const sameAs = [profile.linkedin_url, profile.github_url].map(safeHttpsUrl).filter(Boolean);
    return {
        '@context': 'https://schema.org',
        '@type': 'Person',
        name: profile.name,
        jobTitle,
        url: SITE_URL,
        ...(profile.email ? { email: `mailto:${profile.email}` } : {}),
        ...(sameAs.length ? { sameAs } : {}),
    };
}

/** SoftwareSourceCode when there is a repository, otherwise CreativeWork. */
export function projectJsonLd(project, profile) {
    const repo = safeHttpsUrl(project.github_url);
    return {
        '@context': 'https://schema.org',
        '@type': repo ? 'SoftwareSourceCode' : 'CreativeWork',
        name: project.title,
        description: truncate(cardDescription(project), 300),
        url: absoluteUrl(`/projects/${project.slug}`),
        ...(repo ? { codeRepositoryUrl: repo } : {}),
        ...(project.tech_stack?.length ? { keywords: project.tech_stack.join(', ') } : {}),
        ...(profile?.name ? { author: { '@type': 'Person', name: profile.name } } : {}),
    };
}
