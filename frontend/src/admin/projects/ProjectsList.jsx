import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, ExternalLink, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import ErrorState from '../../components/ErrorState';
import { Card, Heading, Skeleton } from '../../components/ui';
import { setQueryData, useApi } from '../../hooks/useApi';
import { useDocumentMeta } from '../../hooks/useDocumentMeta';
import { externalLinkProps } from '../../lib/links';
import { deleteProject, getAdminProjects, reorderProjects } from '../../services/adminApi';
import { refreshPublicProjects } from '../cache';
import ConfirmDialog from '../components/ConfirmDialog';
import IconButton from '../components/IconButton';
import StatusBadge from '../components/StatusBadge';
import { errorMessage } from '../formErrors';
import { moveItem, withSortOrder } from '../reorder';
import { toastError, toastSuccess } from '../toast';

export const PROJECTS_KEY = 'admin:projects';

// Layout only. Colors live in the variants below and are never stacked on one
// element: Tailwind resolves two utilities for the same property by stylesheet
// order, not class order, so `bg-surface bg-accent` would not give bg-accent.
const buttonBase =
    'inline-flex min-h-10 items-center gap-1.5 rounded-md border px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';
const linkButton = `${buttonBase} border-line bg-surface text-text hover:border-text`;
const primaryButton = `${buttonBase} border-accent bg-accent text-on-accent hover:bg-accent/85`;
const dangerButton = `${buttonBase} border-line bg-surface text-danger hover:border-danger`;

/** All projects (drafts included) with reorder, edit, view and delete. */
const ProjectsList = () => {
    useDocumentMeta({ title: 'Projects · Admin' });
    const { data, error, loading, retry } = useApi(PROJECTS_KEY, getAdminProjects);
    const projects = data ?? [];

    const [reordering, setReordering] = useState(false);
    const [pendingDelete, setPendingDelete] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const headingRef = useRef(null);
    const listRef = useRef(null);

    const focusMoveButton = (id, direction) => {
        // After the DOM update: keep focus on the moved row. If the pressed button is
        // now disabled (row reached the top or bottom), use the other one.
        requestAnimationFrame(() => {
            const row = listRef.current?.querySelector(`[data-project-id="${id}"]`);
            if (!row) return;
            const pressed = row.querySelector(`[data-move="${direction}"]`);
            const other = row.querySelector(`[data-move="${-direction}"]`);
            (pressed && !pressed.disabled ? pressed : other)?.focus();
        });
    };

    const move = async (index, direction) => {
        if (reordering) return;
        const previous = projects;
        const next = moveItem(previous, index, direction);
        if (!next) return;
        const moved = previous[index];

        setReordering(true);
        setQueryData(PROJECTS_KEY, withSortOrder(next));
        focusMoveButton(moved.id, direction);
        try {
            await reorderProjects(next.map((p) => p.id));
            refreshPublicProjects();
            toastSuccess(`Moved “${moved.title}” to position ${index + direction + 1} of ${next.length}.`);
        } catch (err) {
            setQueryData(PROJECTS_KEY, previous); // revert
            focusMoveButton(moved.id, -direction);
            toastError(`Could not reorder: ${errorMessage(err)}`);
        } finally {
            setReordering(false);
        }
    };

    const confirmDelete = async () => {
        const project = pendingDelete;
        if (!project) return;
        setDeleting(true);
        try {
            await deleteProject(project.id);
            setQueryData(PROJECTS_KEY, (list) => list.filter((p) => p.id !== project.id));
            refreshPublicProjects();
            toastSuccess(`Deleted “${project.title}”.`);
        } catch (err) {
            toastError(`Could not delete “${project.title}”: ${errorMessage(err)}`);
        } finally {
            setDeleting(false);
            setPendingDelete(null);
        }
    };

    return (
        <>
            <div className="flex flex-wrap items-center justify-between gap-3">
                <Heading size="h2" as="h1" ref={headingRef} tabIndex={-1} className="focus:outline-none">
                    Projects
                </Heading>
                <Link to="/admin/projects/new" className={primaryButton}>
                    <Plus size={16} aria-hidden="true" />
                    New project
                </Link>
            </div>
            <p className="mt-2 text-muted">
                Order here is the order on the public site. Only published projects are shown there.
            </p>

            {error && !data ? (
                <ErrorState className="mt-6" message="We could not load your projects." onRetry={retry} retrying={loading} />
            ) : loading && !data ? (
                <div className="mt-6 space-y-3" aria-hidden="true">
                    {[0, 1, 2].map((i) => <Skeleton key={i} className="h-24 w-full" />)}
                </div>
            ) : projects.length === 0 ? (
                <Card className="mt-6">
                    <p className="text-muted">No projects yet.</p>
                    <Link to="/admin/projects/new" className={`${linkButton} mt-4`}>
                        <Plus size={16} aria-hidden="true" />
                        Create your first project
                    </Link>
                </Card>
            ) : (
                <ol ref={listRef} className="mt-6 space-y-3" aria-label="Projects in display order">
                    {projects.map((project, index) => (
                        <li key={project.id} data-project-id={project.id}>
                            <Card className="flex flex-col gap-4 p-4 md:flex-row md:items-center md:p-5">
                                <div className="flex shrink-0 gap-1.5 md:flex-col" role="group" aria-label={`Reorder ${project.title}`}>
                                    <IconButton
                                        label={`Move ${project.title} up`}
                                        data-move={-1}
                                        disabled={index === 0 || reordering}
                                        onClick={() => move(index, -1)}
                                    >
                                        <ArrowUp size={16} aria-hidden="true" />
                                    </IconButton>
                                    <IconButton
                                        label={`Move ${project.title} down`}
                                        data-move={1}
                                        disabled={index === projects.length - 1 || reordering}
                                        onClick={() => move(index, 1)}
                                    >
                                        <ArrowDown size={16} aria-hidden="true" />
                                    </IconButton>
                                </div>

                                <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-mono text-xs text-muted tabular-nums" aria-hidden="true">
                                            {index + 1}.
                                        </span>
                                        <Link
                                            to={`/admin/projects/${project.id}`}
                                            className="min-w-0 break-words font-medium hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                                        >
                                            {project.title}
                                        </Link>
                                        <StatusBadge status={project.status} />
                                        {project.is_featured && (
                                            <span className="inline-flex items-center gap-1 font-mono text-label uppercase text-muted">
                                                <Star size={12} aria-hidden="true" />
                                                Featured
                                            </span>
                                        )}
                                    </div>
                                    <p className="mt-1 truncate font-mono text-xs text-muted">/projects/{project.slug}</p>
                                    <p className="mt-1 line-clamp-2 text-sm text-muted">{project.description}</p>
                                </div>

                                <div className="flex shrink-0 flex-wrap gap-2">
                                    <Link to={`/admin/projects/${project.id}`} className={linkButton} aria-label={`Edit ${project.title}`}>
                                        <Pencil size={14} aria-hidden="true" />
                                        Edit
                                    </Link>
                                    {project.status === 'published' && (
                                        <a
                                            href={`/projects/${encodeURIComponent(project.slug)}`}
                                            {...externalLinkProps}
                                            className={linkButton}
                                            aria-label={`View ${project.title} on site (opens in a new tab)`}
                                        >
                                            <ExternalLink size={14} aria-hidden="true" />
                                            View on site
                                        </a>
                                    )}
                                    <button
                                        type="button"
                                        className={dangerButton}
                                        onClick={() => setPendingDelete(project)}
                                        aria-label={`Delete ${project.title}`}
                                    >
                                        <Trash2 size={14} aria-hidden="true" />
                                        Delete
                                    </button>
                                </div>
                            </Card>
                        </li>
                    ))}
                </ol>
            )}

            <ConfirmDialog
                open={Boolean(pendingDelete)}
                title="Delete this project?"
                message={pendingDelete ? `“${pendingDelete.title}” will be removed from the dashboard and the public site. This cannot be undone.` : ''}
                confirmLabel="Delete project"
                busy={deleting}
                onConfirm={confirmDelete}
                onCancel={() => setPendingDelete(null)}
                returnFocusTo={() => headingRef.current}
            />
        </>
    );
};

export default ProjectsList;
