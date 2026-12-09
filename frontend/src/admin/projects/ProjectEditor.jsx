import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import ErrorState from '../../components/ErrorState';
import { Button, Card, Heading, Skeleton } from '../../components/ui';
import { getQueryData, invalidate, setQueryData, useApi } from '../../hooks/useApi';
import { useDocumentMeta } from '../../hooks/useDocumentMeta';
import { externalLinkProps } from '../../lib/links';
import { isEmbeddable } from '../../lib/videoEmbed';
import { createProject, getAdminProjects, updateProject } from '../../services/adminApi';
import { refreshPublicProjects } from '../cache';
import FormField, { CheckboxField } from '../components/FormField';
import ImageField from '../components/ImageField';
import TagInput from '../components/TagInput';
import UnsavedChangesDialog from '../components/UnsavedChangesDialog';
import { isHttpsOrEmpty, mapServerError } from '../formErrors';
import { useUnsavedChanges } from '../hooks/useUnsavedChanges';
import { toastError, toastSuccess } from '../toast';
import { PROJECTS_KEY } from './ProjectsList';
import {
    FIELDS,
    LIMITS,
    changedFields,
    emptyProject,
    fromProject,
    slugify,
    toPayload,
    validateProject,
} from './projectForm';

const fieldId = (name) => `project-${name.replace(/_/g, '-')}`;

const backLink =
    'inline-flex items-center gap-1.5 text-sm text-muted hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

const ProjectForm = ({ project }) => {
    const isNew = !project;
    const navigate = useNavigate();
    const [saved, setSaved] = useState(() => (project ? fromProject(project) : emptyProject()));
    const [savedProject, setSavedProject] = useState(project);
    const [values, setValues] = useState(saved);
    const [slugTouched, setSlugTouched] = useState(!isNew);
    const [errors, setErrors] = useState({});
    const [formError, setFormError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const formRef = useRef(null);

    const dirty = useMemo(() => JSON.stringify(values) !== JSON.stringify(saved), [values, saved]);
    const guard = useUnsavedChanges(dirty && !submitting);

    useDocumentMeta({ title: `${isNew ? 'New project' : savedProject.title} · Admin` });

    const set = (name, value) => {
        setValues((v) => ({ ...v, [name]: value }));
        if (errors[name]) setErrors(({ [name]: _removed, ...rest }) => rest);
    };

    const onTitleChange = (title) => {
        setValues((v) => ({ ...v, title, slug: isNew && !slugTouched ? slugify(title) : v.slug }));
        if (errors.title || errors.slug) setErrors(({ title: _t, slug: _s, ...rest }) => rest);
    };

    const onSlugChange = (slug) => {
        // Typing in the slug stops auto-fill; clearing it hands control back to the title.
        setSlugTouched(slug !== '');
        set('slug', slug);
    };

    const focusFirstError = (fieldErrors) => {
        const first = FIELDS.find((name) => fieldErrors[name]);
        if (first) formRef.current?.querySelector(`#${fieldId(first)}`)?.focus();
    };

    const submit = async ({ publish = false } = {}) => {
        if (submitting) return;
        const next = publish ? { ...values, status: 'published' } : values;
        const clientErrors = validateProject(next);
        if (!isNew && !next.slug.trim()) clientErrors.slug = 'Enter a slug.';
        setErrors(clientErrors);
        if (Object.keys(clientErrors).length > 0) {
            setFormError('Some fields need attention.');
            focusFirstError(clientErrors);
            return;
        }

        setFormError('');
        setSubmitting(true);
        try {
            if (isNew) {
                const created = await createProject(toPayload(next));
                // Append to the cached list; if it has not loaded yet, fetch it fresh
                // so the edit page can find the new project.
                if (getQueryData(PROJECTS_KEY)) setQueryData(PROJECTS_KEY, (list) => [...list, created]);
                else invalidate(PROJECTS_KEY);
                refreshPublicProjects();
                toastSuccess(
                    created.status === 'published'
                        ? `Created and published “${created.title}”.`
                        : `Created “${created.title}” as a draft. It is not on the public site yet.`
                );
                guard.allowNavigation();
                navigate(`/admin/projects/${created.id}`, { replace: true });
                return;
            }

            const changes = changedFields(next, saved);
            if (Object.keys(changes).length === 0) {
                setValues(next);
                toastSuccess('No changes to save.');
                setSubmitting(false);
                return;
            }
            const updated = await updateProject(project.id, changes);
            setQueryData(PROJECTS_KEY, (list) => list.map((p) => (p.id === updated.id ? updated : p)));
            refreshPublicProjects();
            const fresh = fromProject(updated);
            setSaved(fresh);
            setValues(fresh);
            setSavedProject(updated);
            const wasPublished = saved.status === 'published';
            if (updated.status === 'published' && !wasPublished) toastSuccess(`Published “${updated.title}”.`);
            else if (updated.status !== 'published' && wasPublished)
                toastSuccess(`Saved “${updated.title}” as a draft. It is no longer on the public site.`);
            else toastSuccess(`Saved “${updated.title}”.`);
        } catch (err) {
            const { fieldErrors, message } = mapServerError(err, FIELDS);
            setErrors(fieldErrors);
            setFormError(message);
            if (Object.keys(fieldErrors).length > 0) focusFirstError(fieldErrors);
            else toastError(message);
        }
        setSubmitting(false);
    };

    const onSubmit = (event) => {
        event.preventDefault();
        submit();
    };

    const demoUrl = values.demo_video_url.trim();
    const demoHint =
        demoUrl && isHttpsOrEmpty(demoUrl) && !isEmbeddable(demoUrl)
            ? 'This URL will show as a link, not a player. For an embed, use a YouTube /embed/ URL, a Vimeo player URL, or a direct .mp4 or .webm file.'
            : 'Optional. YouTube /embed/, Vimeo player, or a direct .mp4 or .webm file.';

    const isPublished = savedProject?.status === 'published';

    return (
        <>
            <Link to="/admin/projects" className={backLink}>
                <ArrowLeft size={14} aria-hidden="true" />
                All projects
            </Link>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <Heading size="h2" as="h1">
                    {isNew ? 'New project' : 'Edit project'}
                </Heading>
                {isPublished && (
                    <a
                        href={`/projects/${encodeURIComponent(savedProject.slug)}`}
                        {...externalLinkProps}
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-line bg-surface px-3 text-sm font-medium hover:border-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    >
                        <ExternalLink size={14} aria-hidden="true" />
                        View on site<span className="sr-only"> (opens in a new tab)</span>
                    </a>
                )}
            </div>
            {!isNew && !isPublished && (
                <p className="mt-2 text-muted">This project is a draft, so it is not on the public site.</p>
            )}

            <form ref={formRef} onSubmit={onSubmit} noValidate className="mt-6 max-w-3xl space-y-6">
                <Card className="space-y-5 p-5 md:p-6">
                    <FormField id={fieldId('title')} label="Title" required max={LIMITS.title} count={values.title.length} error={errors.title}>
                        {(props) => <input {...props} type="text" value={values.title} onChange={(e) => onTitleChange(e.target.value)} />}
                    </FormField>

                    <FormField
                        id={fieldId('slug')}
                        label="Slug"
                        max={LIMITS.slug}
                        count={values.slug.length}
                        error={errors.slug}
                        hint={
                            isNew
                                ? `Fills in from the title until you edit it. URL: /projects/${values.slug || '…'}`
                                : `URL: /projects/${values.slug || '…'}. Changing the title also changes the slug unless you edit it here.`
                        }
                    >
                        {(props) => (
                            <input
                                {...props}
                                type="text"
                                value={values.slug}
                                onChange={(e) => onSlugChange(e.target.value)}
                                onBlur={() => values.slug && set('slug', slugify(values.slug))}
                                autoComplete="off"
                                spellCheck={false}
                                className={`${props.className} font-mono text-sm`}
                            />
                        )}
                    </FormField>

                    <FormField
                        id={fieldId('description')}
                        label="Short description"
                        required
                        multiline
                        max={LIMITS.description}
                        count={values.description.length}
                        error={errors.description}
                        hint="Shown on project cards."
                    >
                        {(props) => <textarea {...props} rows={3} value={values.description} onChange={(e) => set('description', e.target.value)} />}
                    </FormField>

                    <FormField
                        id={fieldId('case_study')}
                        label="Case study"
                        required
                        multiline
                        max={LIMITS.case_study}
                        count={values.case_study.length}
                        error={errors.case_study}
                        hint="Markdown-lite: start sections with “## Problem”, “## Approach”, “## Architecture”, “## Result”. Separate paragraphs with a blank line."
                    >
                        {(props) => (
                            <textarea
                                {...props}
                                rows={16}
                                value={values.case_study}
                                onChange={(e) => set('case_study', e.target.value)}
                                className={`${props.className} font-mono text-sm`}
                            />
                        )}
                    </FormField>

                    <FormField
                        id={fieldId('cover_image_url')}
                        label="Cover image"
                        error={errors.cover_image_url}
                        hint="Optional. JPEG, PNG or WebP. Large images are resized automatically. Shown on the project card and page at 16:9."
                    >
                        {(props) => (
                            <ImageField
                                id={props.id}
                                describedBy={props['aria-describedby']}
                                value={values.cover_image_url}
                                onChange={(url) => set('cover_image_url', url)}
                            />
                        )}
                    </FormField>

                    <FormField
                        id={fieldId('tech_stack')}
                        label="Tech stack"
                        error={errors.tech_stack}
                        hint={`Press Enter to add. Up to ${LIMITS.techItems} items, ${values.tech_stack.length} used.`}
                    >
                        {({ className: _ignored, ...props }) => (
                            <TagInput
                                {...props}
                                value={values.tech_stack}
                                onChange={(next) => set('tech_stack', next)}
                                max={LIMITS.techItems}
                                maxLength={LIMITS.techItemLength}
                            />
                        )}
                    </FormField>
                </Card>

                <Card className="space-y-5 p-5 md:p-6">
                    <FormField id={fieldId('github_url')} label="GitHub URL" error={errors.github_url} hint="Optional. Must start with https://">
                        {(props) => <input {...props} type="url" inputMode="url" value={values.github_url} onChange={(e) => set('github_url', e.target.value)} placeholder="https://github.com/…" />}
                    </FormField>
                    <FormField id={fieldId('live_url')} label="Live URL" error={errors.live_url} hint="Optional. Must start with https://">
                        {(props) => <input {...props} type="url" inputMode="url" value={values.live_url} onChange={(e) => set('live_url', e.target.value)} placeholder="https://…" />}
                    </FormField>
                    <FormField id={fieldId('demo_video_url')} label="Demo video URL" error={errors.demo_video_url} hint={demoHint}>
                        {(props) => <input {...props} type="url" inputMode="url" value={values.demo_video_url} onChange={(e) => set('demo_video_url', e.target.value)} placeholder="https://www.youtube.com/embed/…" />}
                    </FormField>
                </Card>

                <Card className="space-y-5 p-5 md:p-6">
                    <CheckboxField
                        id={fieldId('is_featured')}
                        label="Featured"
                        hint="Featured projects are listed first on the home page."
                        checked={values.is_featured}
                        onChange={(checked) => set('is_featured', checked)}
                    />
                    <div className="grid gap-5 sm:grid-cols-2">
                        <FormField id={fieldId('status')} label="Status" error={errors.status} hint="Only published projects appear on the site.">
                            {(props) => (
                                <select {...props} value={values.status} onChange={(e) => set('status', e.target.value)}>
                                    <option value="draft">Draft</option>
                                    <option value="published">Published</option>
                                </select>
                            )}
                        </FormField>
                        <FormField
                            id={fieldId('sort_order')}
                            label="Sort order"
                            error={errors.sort_order}
                            hint={isNew ? 'Leave empty to add at the end.' : 'Lower numbers come first. The list page’s arrows are easier.'}
                        >
                            {(props) => (
                                <input {...props} type="text" inputMode="numeric" value={values.sort_order} onChange={(e) => set('sort_order', e.target.value)} />
                            )}
                        </FormField>
                    </div>
                </Card>

                {formError && (
                    <p role="alert" className="rounded-md border border-danger/30 bg-danger/5 px-3 py-2 text-sm text-danger">
                        {formError}
                    </p>
                )}

                <div className="flex flex-wrap items-center gap-3">
                    <Button type="submit" disabled={submitting}>
                        {submitting ? 'Saving…' : isNew ? 'Save' : 'Save changes'}
                    </Button>
                    {values.status !== 'published' && (
                        <Button variant="secondary" onClick={() => submit({ publish: true })} disabled={submitting}>
                            Save and publish
                        </Button>
                    )}
                    <span className="text-sm text-muted" aria-live="polite">
                        {dirty ? 'Unsaved changes' : isNew ? '' : 'All changes saved'}
                    </span>
                </div>
            </form>

            <UnsavedChangesDialog guard={guard} />
        </>
    );
};

/** /admin/projects/new and /admin/projects/:id. Loads from the admin projects list. */
const ProjectEditor = () => {
    const { id } = useParams();
    const isNew = id === undefined;
    const { data, error, loading, retry } = useApi(PROJECTS_KEY, getAdminProjects);

    if (isNew) return <ProjectForm key="new" project={null} />;

    if (!data) {
        if (error) return <ErrorState message="We could not load this project." onRetry={retry} retrying={loading} />;
        return (
            <div className="max-w-3xl space-y-4" aria-hidden="true">
                <Skeleton className="h-10 w-64" />
                <Skeleton className="h-96 w-full" />
            </div>
        );
    }

    const project = data.find((p) => String(p.id) === id);
    if (!project) {
        return (
            <>
                <Heading size="h2" as="h1">Project not found</Heading>
                <p className="mt-3 text-muted">It may have been deleted.</p>
                <Link to="/admin/projects" className={`${backLink} mt-4`}>
                    <ArrowLeft size={14} aria-hidden="true" />
                    All projects
                </Link>
            </>
        );
    }
    return <ProjectForm key={project.id} project={project} />;
};

export default ProjectEditor;
