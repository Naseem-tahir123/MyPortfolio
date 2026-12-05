import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '../../components/ui';
import { createSkill, updateSkill } from '../../services/adminApi';
import FormField, { CheckboxField } from '../components/FormField';
import { mapServerError } from '../formErrors';

export const SKILL_LIMITS = { name: 50, category: 50 };
const SKILL_FIELDS = ['name', 'category', 'is_core_strength', 'status'];

const fromSkill = (skill) => ({
    name: skill?.name ?? '',
    category: skill?.category ?? '',
    is_core_strength: Boolean(skill?.is_core_strength),
    published: skill ? skill.status === 'published' : true,
});

export const validateSkill = (values) => {
    const errors = {};
    const name = values.name.trim();
    const category = values.category.trim();
    if (!name) errors.name = 'Enter a skill name.';
    else if (name.length > SKILL_LIMITS.name) errors.name = `Keep the name to ${SKILL_LIMITS.name} characters or fewer.`;
    if (!category) errors.category = 'Enter a category.';
    else if (category.length > SKILL_LIMITS.category)
        errors.category = `Keep the category to ${SKILL_LIMITS.category} characters or fewer.`;
    return errors;
};

/**
 * Add form (no `skill`) or inline edit form for one skill. New skills default to
 * published so they show on the site straight away.
 */
const SkillEditor = ({ skill, categories = [], onSaved, onCancel, onDirtyChange, idPrefix }) => {
    const isNew = !skill;
    const initial = useMemo(() => fromSkill(skill), [skill]);
    const [values, setValues] = useState(initial);
    const [errors, setErrors] = useState({});
    const [formError, setFormError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const nameRef = useRef(null);
    const categoryRef = useRef(null);
    const listId = `${idPrefix}-categories`;

    const dirty = JSON.stringify(values) !== JSON.stringify(initial);
    useEffect(() => {
        onDirtyChange?.(dirty);
    }, [dirty, onDirtyChange]);
    useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);

    // Inline edit: move focus into the form when it opens.
    useEffect(() => {
        if (!isNew) nameRef.current?.focus();
    }, [isNew]);

    const set = (name, value) => {
        setValues((v) => ({ ...v, [name]: value }));
        if (errors[name]) setErrors(({ [name]: _removed, ...rest }) => rest);
    };

    const onSubmit = async (event) => {
        event.preventDefault();
        if (submitting) return;
        const clientErrors = validateSkill(values);
        setErrors(clientErrors);
        if (clientErrors.name) return nameRef.current?.focus();
        if (clientErrors.category) return categoryRef.current?.focus();

        const body = {
            name: values.name.trim(),
            category: values.category.trim(),
            is_core_strength: values.is_core_strength,
            status: values.published ? 'published' : 'draft',
        };
        setFormError('');
        setSubmitting(true);
        try {
            let result;
            if (isNew) {
                result = await createSkill(body);
            } else {
                const changes = Object.fromEntries(
                    Object.entries(body).filter(([key, value]) => value !== (key === 'status' ? skill.status : skill[key]))
                );
                result = Object.keys(changes).length ? await updateSkill(skill.id, changes) : skill;
            }
            setSubmitting(false);
            if (isNew) {
                setValues(fromSkill(null));
                nameRef.current?.focus();
            }
            onSaved?.(result, { created: isNew });
        } catch (err) {
            const { fieldErrors, message } = mapServerError(err, SKILL_FIELDS);
            setErrors(fieldErrors);
            setFormError(message);
            setSubmitting(false);
            if (fieldErrors.name) nameRef.current?.focus();
            else if (fieldErrors.category) categoryRef.current?.focus();
        }
    };

    return (
        <form onSubmit={onSubmit} noValidate aria-label={isNew ? 'Add a skill' : `Edit ${skill.name}`}>
            <div className="grid gap-4 sm:grid-cols-2">
                <FormField id={`${idPrefix}-name`} label="Name" required max={SKILL_LIMITS.name} count={values.name.length} error={errors.name}>
                    {(props) => <input {...props} ref={nameRef} type="text" value={values.name} onChange={(e) => set('name', e.target.value)} autoComplete="off" />}
                </FormField>
                <FormField
                    id={`${idPrefix}-category`}
                    label="Category"
                    required
                    max={SKILL_LIMITS.category}
                    count={values.category.length}
                    error={errors.category}
                    hint={categories.length ? 'Pick an existing category or type a new one.' : undefined}
                >
                    {(props) => (
                        <input
                            {...props}
                            ref={categoryRef}
                            type="text"
                            list={listId}
                            value={values.category}
                            onChange={(e) => set('category', e.target.value)}
                            autoComplete="off"
                        />
                    )}
                </FormField>
                <datalist id={listId}>
                    {categories.map((c) => <option key={c} value={c} />)}
                </datalist>
            </div>
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-3">
                <CheckboxField
                    id={`${idPrefix}-core`}
                    label="Core strength"
                    checked={values.is_core_strength}
                    onChange={(checked) => set('is_core_strength', checked)}
                />
                <CheckboxField
                    id={`${idPrefix}-published`}
                    label="Published"
                    hint="Unpublished skills stay off the site."
                    checked={values.published}
                    onChange={(checked) => set('published', checked)}
                />
            </div>
            {formError && (
                <p role="alert" className="mt-4 rounded-md border border-danger/30 bg-danger/5 px-3 py-2 text-sm text-danger">
                    {formError}
                </p>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
                <Button type="submit" size="sm" disabled={submitting}>
                    {submitting ? 'Saving…' : isNew ? 'Add skill' : 'Save'}
                </Button>
                {onCancel && (
                    <Button variant="secondary" size="sm" onClick={onCancel} disabled={submitting}>
                        Cancel
                    </Button>
                )}
            </div>
        </form>
    );
};

export default SkillEditor;
