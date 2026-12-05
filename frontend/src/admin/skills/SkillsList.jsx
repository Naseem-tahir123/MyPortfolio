import { useCallback, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Pencil, Trash2 } from 'lucide-react';
import ErrorState from '../../components/ErrorState';
import { Card, Heading, Skeleton, cx } from '../../components/ui';
import { setQueryData, useApi } from '../../hooks/useApi';
import { useDocumentMeta } from '../../hooks/useDocumentMeta';
import { groupSkills } from '../../lib/skills';
import { deleteSkill, getAdminSkills, reorderSkills, updateSkill } from '../../services/adminApi';
import { refreshPublicSkills } from '../cache';
import ConfirmDialog from '../components/ConfirmDialog';
import IconButton from '../components/IconButton';
import StatusBadge from '../components/StatusBadge';
import UnsavedChangesDialog from '../components/UnsavedChangesDialog';
import { errorMessage } from '../formErrors';
import { useUnsavedChanges } from '../hooks/useUnsavedChanges';
import { moveItem, withSortOrder } from '../reorder';
import { toastError, toastSuccess } from '../toast';
import SkillEditor from './SkillEditor';

export const SKILLS_KEY = 'admin:skills';

const smallButton =
    'inline-flex min-h-10 items-center gap-1.5 rounded-md border border-line bg-surface px-3 text-sm font-medium hover:border-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50';

const slugId = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-');

/** Skills grouped by category, in public order. Add, edit inline, reorder within a category, delete. */
const SkillsList = () => {
    useDocumentMeta({ title: 'Skills · Admin' });
    const { data, error, loading, retry } = useApi(SKILLS_KEY, getAdminSkills);
    const skills = useMemo(() => data ?? [], [data]);
    const groups = useMemo(() => groupSkills(skills), [skills]);
    const categories = useMemo(() => groups.map((g) => g.category), [groups]);

    const [editingId, setEditingId] = useState(null);
    const [busy, setBusy] = useState(false);
    const [pendingDelete, setPendingDelete] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const [addDirty, setAddDirty] = useState(false);
    const [editDirty, setEditDirty] = useState(false);
    const headingRef = useRef(null);
    const listRef = useRef(null);

    const guard = useUnsavedChanges(addDirty || editDirty);
    const onAddDirty = useCallback((d) => setAddDirty(d), []);
    const onEditDirty = useCallback((d) => setEditDirty(d), []);

    const focusInRow = (id, selector) => {
        requestAnimationFrame(() => {
            listRef.current?.querySelector(`[data-skill-id="${id}"] ${selector}`)?.focus();
        });
    };

    const focusMoveButton = (id, direction) => {
        requestAnimationFrame(() => {
            const row = listRef.current?.querySelector(`[data-skill-id="${id}"]`);
            if (!row) return;
            const pressed = row.querySelector(`[data-move="${direction}"]`);
            const other = row.querySelector(`[data-move="${-direction}"]`);
            (pressed && !pressed.disabled ? pressed : other)?.focus();
        });
    };

    const onSaved = (skill, { created }) => {
        if (created) {
            setQueryData(SKILLS_KEY, (list) => [...list, skill]);
            toastSuccess(
                skill.status === 'published'
                    ? `Added “${skill.name}” to ${skill.category}.`
                    : `Added “${skill.name}” as a draft. It is not on the site yet.`
            );
        } else {
            setQueryData(SKILLS_KEY, (list) => list.map((s) => (s.id === skill.id ? skill : s)));
            setEditingId(null);
            toastSuccess(`Saved “${skill.name}”.`);
            focusInRow(skill.id, '[data-action="edit"]');
        }
        refreshPublicSkills();
    };

    const move = async (groupIndex, index, direction) => {
        if (busy) return;
        const group = groups[groupIndex];
        const reordered = moveItem(group.skills, index, direction);
        if (!reordered) return;
        const moved = group.skills[index];
        // Flatten groups in display order: sort_order stays contiguous per category,
        // so category order on the site does not change.
        const flat = groups.flatMap((g, i) => (i === groupIndex ? reordered : g.skills));
        const previous = skills;

        setBusy(true);
        setQueryData(SKILLS_KEY, withSortOrder(flat));
        focusMoveButton(moved.id, direction);
        try {
            await reorderSkills(flat.map((s) => s.id));
            refreshPublicSkills();
            toastSuccess(`Moved “${moved.name}” to position ${index + direction + 1} of ${reordered.length} in ${group.category}.`);
        } catch (err) {
            setQueryData(SKILLS_KEY, previous);
            focusMoveButton(moved.id, -direction);
            toastError(`Could not reorder: ${errorMessage(err)}`);
        } finally {
            setBusy(false);
        }
    };

    const toggleCore = async (skill) => {
        if (busy) return;
        setBusy(true);
        try {
            const updated = await updateSkill(skill.id, { is_core_strength: !skill.is_core_strength });
            setQueryData(SKILLS_KEY, (list) => list.map((s) => (s.id === updated.id ? updated : s)));
            refreshPublicSkills();
            toastSuccess(`${updated.name} is ${updated.is_core_strength ? 'now' : 'no longer'} a core strength.`);
        } catch (err) {
            toastError(`Could not update “${skill.name}”: ${errorMessage(err)}`);
        } finally {
            setBusy(false);
        }
    };

    const confirmDelete = async () => {
        const skill = pendingDelete;
        if (!skill) return;
        setDeleting(true);
        try {
            await deleteSkill(skill.id);
            setQueryData(SKILLS_KEY, (list) => list.filter((s) => s.id !== skill.id));
            refreshPublicSkills();
            toastSuccess(`Deleted “${skill.name}”.`);
        } catch (err) {
            toastError(`Could not delete “${skill.name}”: ${errorMessage(err)}`);
        } finally {
            setDeleting(false);
            setPendingDelete(null);
        }
    };

    return (
        <>
            <Heading size="h2" as="h1" ref={headingRef} tabIndex={-1} className="focus:outline-none">
                Skills
            </Heading>
            <p className="mt-2 text-muted">
                Categories appear on the site in the order shown here. Arrows reorder skills within a category.
            </p>

            <Card className="mt-6 p-5 md:p-6">
                <h2 className="text-base font-semibold">Add a skill</h2>
                <div className="mt-4">
                    <SkillEditor idPrefix="skill-new" categories={categories} onSaved={onSaved} onDirtyChange={onAddDirty} />
                </div>
            </Card>

            {error && !data ? (
                <ErrorState className="mt-6" message="We could not load your skills." onRetry={retry} retrying={loading} />
            ) : loading && !data ? (
                <div className="mt-6 space-y-3" aria-hidden="true">
                    {[0, 1].map((i) => <Skeleton key={i} className="h-40 w-full" />)}
                </div>
            ) : groups.length === 0 ? (
                <p className="mt-6 text-muted">No skills yet. Add your first one above.</p>
            ) : (
                <div ref={listRef} className="mt-8 space-y-8">
                    {groups.map((group, groupIndex) => {
                        const headingId = `skills-cat-${slugId(group.category)}`;
                        return (
                            <section key={group.category} aria-labelledby={headingId}>
                                <h2 id={headingId} className="font-display text-h3 font-semibold">
                                    {group.category}
                                    <span className="ml-2 font-sans text-sm font-normal text-muted">
                                        {group.skills.length} {group.skills.length === 1 ? 'skill' : 'skills'}
                                    </span>
                                </h2>
                                <ol className="mt-3 divide-y divide-line rounded-lg border border-line bg-surface">
                                    {group.skills.map((skill, index) => (
                                        <li key={skill.id} data-skill-id={skill.id} className="p-3 md:p-4">
                                            {editingId === skill.id ? (
                                                <SkillEditor
                                                    idPrefix={`skill-${skill.id}`}
                                                    skill={skill}
                                                    categories={categories}
                                                    onSaved={onSaved}
                                                    onDirtyChange={onEditDirty}
                                                    onCancel={() => {
                                                        setEditingId(null);
                                                        focusInRow(skill.id, '[data-action="edit"]');
                                                    }}
                                                />
                                            ) : (
                                                <div className="flex flex-wrap items-center gap-3">
                                                    <div className="flex gap-1.5" role="group" aria-label={`Reorder ${skill.name}`}>
                                                        <IconButton
                                                            label={`Move ${skill.name} up`}
                                                            data-move={-1}
                                                            disabled={index === 0 || busy}
                                                            onClick={() => move(groupIndex, index, -1)}
                                                        >
                                                            <ArrowUp size={16} aria-hidden="true" />
                                                        </IconButton>
                                                        <IconButton
                                                            label={`Move ${skill.name} down`}
                                                            data-move={1}
                                                            disabled={index === group.skills.length - 1 || busy}
                                                            onClick={() => move(groupIndex, index, 1)}
                                                        >
                                                            <ArrowDown size={16} aria-hidden="true" />
                                                        </IconButton>
                                                    </div>
                                                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                                                        <span className="min-w-0 break-words font-medium">{skill.name}</span>
                                                        {skill.status !== 'published' && <StatusBadge status={skill.status} />}
                                                    </div>
                                                    <div className="flex flex-wrap gap-2">
                                                        <button
                                                            type="button"
                                                            aria-pressed={skill.is_core_strength}
                                                            aria-label={`Core strength: ${skill.name}`}
                                                            onClick={() => toggleCore(skill)}
                                                            disabled={busy}
                                                            className={cx(smallButton, skill.is_core_strength && 'border-accent/60 bg-accent/10 text-accent')}
                                                        >
                                                            {skill.is_core_strength ? 'Core ✓' : 'Core'}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            data-action="edit"
                                                            className={smallButton}
                                                            onClick={() => setEditingId(skill.id)}
                                                            aria-label={`Edit ${skill.name}`}
                                                        >
                                                            <Pencil size={14} aria-hidden="true" />
                                                            Edit
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className={cx(smallButton, 'text-danger hover:border-danger')}
                                                            onClick={() => setPendingDelete(skill)}
                                                            aria-label={`Delete ${skill.name}`}
                                                        >
                                                            <Trash2 size={14} aria-hidden="true" />
                                                            Delete
                                                        </button>
                                                    </div>
                                                </div>
                                            )}
                                        </li>
                                    ))}
                                </ol>
                            </section>
                        );
                    })}
                </div>
            )}

            <ConfirmDialog
                open={Boolean(pendingDelete)}
                title="Delete this skill?"
                message={pendingDelete ? `“${pendingDelete.name}” will be removed from the dashboard and the public site.` : ''}
                confirmLabel="Delete skill"
                busy={deleting}
                onConfirm={confirmDelete}
                onCancel={() => setPendingDelete(null)}
                returnFocusTo={() => headingRef.current}
            />
            <UnsavedChangesDialog guard={guard} />
        </>
    );
};

export default SkillsList;
