import { isHttpsOrEmpty } from '../formErrors';

/** Limits from the API schemas (backend/app/schemas/project.py, services/content.py). */
export const LIMITS = {
    title: 100,
    slug: 120,
    description: 500,
    case_study: 50_000,
    url: 250,
    techItems: 12,
    techItemLength: 40,
};

export const FIELDS = [
    'title',
    'slug',
    'description',
    'case_study',
    'tech_stack',
    'github_url',
    'live_url',
    'demo_video_url',
    'cover_image_url',
    'is_featured',
    'status',
    'sort_order',
];

export const URL_FIELDS = ['github_url', 'live_url', 'demo_video_url'];

export const CASE_STUDY_TEMPLATE = `## Problem


## Approach


## Architecture


## Result
`;

/** Mirrors the server's slugify: 'Arca AI: Hybrid RAG!' → 'arca-ai-hybrid-rag'. */
export const slugify = (text) =>
    String(text ?? '')
        .normalize('NFKD')
        // eslint-disable-next-line no-control-regex -- intentionally matches everything outside ASCII
        .replace(/[^\x00-\x7f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 100)
        .replace(/-+$/, '');

export const emptyProject = () => ({
    title: '',
    slug: '',
    description: '',
    case_study: CASE_STUDY_TEMPLATE,
    tech_stack: [],
    github_url: '',
    live_url: '',
    demo_video_url: '',
    cover_image_url: '',
    is_featured: false,
    status: 'draft',
    sort_order: '',
});

/** API project → form values (nulls become empty strings). */
export const fromProject = (project) => ({
    title: project.title ?? '',
    slug: project.slug ?? '',
    description: project.description ?? '',
    case_study: project.case_study ?? '',
    tech_stack: [...(project.tech_stack ?? [])],
    github_url: project.github_url ?? '',
    live_url: project.live_url ?? '',
    demo_video_url: project.demo_video_url ?? '',
    cover_image_url: project.cover_image_url ?? '',
    is_featured: Boolean(project.is_featured),
    status: project.status === 'published' ? 'published' : 'draft',
    sort_order: project.sort_order == null ? '' : String(project.sort_order),
});

/** Form values → request body. Empty URLs are sent as null; blank sort order is left out. */
export const toPayload = (values) => {
    const body = {
        title: values.title.trim(),
        slug: values.slug.trim(),
        description: values.description.trim(),
        case_study: values.case_study.trim(),
        tech_stack: values.tech_stack,
        is_featured: values.is_featured,
        status: values.status,
    };
    for (const field of URL_FIELDS) body[field] = values[field].trim() || null;
    body.cover_image_url = values.cover_image_url.trim() || null; // '' (Remove) clears the cover
    if (String(values.sort_order).trim() !== '') body.sort_order = Number(values.sort_order);
    if (!body.slug) delete body.slug; // new project: the server generates it
    return body;
};

/** Only the fields that differ from `initial`, for a PATCH. */
export const changedFields = (values, initial) => {
    const next = toPayload(values);
    const before = toPayload(initial);
    return Object.fromEntries(
        Object.entries(next).filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(before[key]))
    );
};

/** Client-side checks that mirror the server rules. Returns { field: message }. */
export const validateProject = (values) => {
    const errors = {};
    const title = values.title.trim();
    if (!title) errors.title = 'Enter a title.';
    else if (title.length > LIMITS.title) errors.title = `Keep the title to ${LIMITS.title} characters or fewer.`;

    if (values.slug.trim().length > LIMITS.slug) errors.slug = `Keep the slug to ${LIMITS.slug} characters or fewer.`;

    const description = values.description.trim();
    if (!description) errors.description = 'Enter a short description.';
    else if (description.length > LIMITS.description)
        errors.description = `Keep the description to ${LIMITS.description} characters or fewer.`;

    const caseStudy = values.case_study.trim();
    if (!caseStudy) errors.case_study = 'Write the case study (start from the ## Problem template).';
    else if (caseStudy.length > LIMITS.case_study)
        errors.case_study = `Keep the case study to ${LIMITS.case_study.toLocaleString()} characters or fewer.`;

    if (values.tech_stack.length > LIMITS.techItems) errors.tech_stack = `Use at most ${LIMITS.techItems} items.`;
    else if (values.tech_stack.some((t) => t.length > LIMITS.techItemLength))
        errors.tech_stack = `Each item can be at most ${LIMITS.techItemLength} characters.`;

    for (const field of URL_FIELDS) {
        const value = values[field].trim();
        if (!isHttpsOrEmpty(value)) errors[field] = 'Use a full URL that starts with https://, or leave it empty.';
        else if (value.length > LIMITS.url) errors[field] = `Keep the URL to ${LIMITS.url} characters or fewer.`;
    }

    const order = String(values.sort_order).trim();
    if (order !== '' && !(/^\d+$/.test(order) && Number(order) <= 1_000_000)) {
        errors.sort_order = 'Use a whole number from 0 to 1,000,000, or leave it empty.';
    }
    return errors;
};
