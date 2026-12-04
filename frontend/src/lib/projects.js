import { summaryOf } from './parseCaseStudy';

/** Featured first, then the rest; each group keeps API order (sort_order). */
export const featuredFirst = (projects = []) => [
    ...projects.filter((p) => p.is_featured),
    ...projects.filter((p) => !p.is_featured),
];

/** Card text: the description, or the case study's first paragraph if it is blank. */
export const cardDescription = (project) =>
    project?.description?.trim() || summaryOf(project?.case_study) || 'Read the case study.';

/** Unique tech tags across projects, in first-seen order. */
export const allTags = (projects = []) => {
    const seen = new Map();
    for (const p of projects) {
        for (const tag of p.tech_stack || []) {
            const key = tag.toLowerCase();
            if (!seen.has(key)) seen.set(key, tag);
        }
    }
    return [...seen.values()];
};

export const hasTag = (project, tag) =>
    (project.tech_stack || []).some((t) => t.toLowerCase() === tag.toLowerCase());

/** Neighbours of `slug` in the (sort_order) list. */
export const neighbours = (projects = [], slug) => {
    const i = projects.findIndex((p) => p.slug === slug);
    if (i === -1) return { previous: null, next: null };
    return { previous: projects[i - 1] || null, next: projects[i + 1] || null };
};
