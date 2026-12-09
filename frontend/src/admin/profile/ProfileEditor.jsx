import { useMemo, useRef, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import ErrorState from '../../components/ErrorState';
import { Button, Card, Heading, Skeleton } from '../../components/ui';
import { setQueryData, useApi } from '../../hooks/useApi';
import { useDocumentMeta } from '../../hooks/useDocumentMeta';
import { externalLinkProps } from '../../lib/links';
import { getAdminProfile, updateProfile } from '../../services/adminApi';
import { refreshPublicProfile } from '../cache';
import FormField, { CheckboxField } from '../components/FormField';
import ImageField from '../components/ImageField';
import UnsavedChangesDialog from '../components/UnsavedChangesDialog';
import { isHttpsOrEmpty, mapServerError } from '../formErrors';
import { useUnsavedChanges } from '../hooks/useUnsavedChanges';
import { toastError, toastSuccess } from '../toast';

export const PROFILE_KEY = 'admin:profile';

/** Fields and limits from ProfileUpdate (backend/app/schemas/profile.py). */
const TEXT_FIELDS = [
    { name: 'name', label: 'Name', max: 100, required: true },
    { name: 'headline', label: 'Headline', max: 200, required: true, hint: 'The large line in the hero.' },
    { name: 'tagline', label: 'Tagline', max: 1_000, required: true, multiline: true, rows: 3, hint: 'Short intro under the headline.' },
    {
        name: 'about',
        label: 'About',
        max: 20_000,
        required: true,
        multiline: true,
        rows: 12,
        hint: 'Separate paragraphs with a blank line.',
    },
    { name: 'location', label: 'Location', max: 100, required: true },
    { name: 'email', label: 'Email', max: 254, required: true, type: 'email', hint: 'Shown in the contact section.' },
    { name: 'phone', label: 'Phone', max: 40, type: 'tel', hint: 'Optional.' },
];

const URL_FIELDS = [
    { name: 'linkedin_url', label: 'LinkedIn URL', max: 250 },
    { name: 'github_url', label: 'GitHub URL', max: 250 },
    { name: 'resume_url', label: 'Resume URL', max: 500, hint: 'Optional. Leave empty to hide the resume link.' },
];

const ALL_FIELDS = [...TEXT_FIELDS, ...URL_FIELDS].map((f) => f.name).concat('photo_url', 'available_for_work');
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const fieldId = (name) => `profile-${name.replace(/_/g, '-')}`;

const fromProfile = (profile) => ({
    ...Object.fromEntries([...TEXT_FIELDS, ...URL_FIELDS].map(({ name }) => [name, profile[name] ?? ''])),
    photo_url: profile.photo_url ?? '',
    available_for_work: Boolean(profile.available_for_work),
});

export const validateProfile = (values) => {
    const errors = {};
    for (const { name, label, max, required } of TEXT_FIELDS) {
        const value = values[name].trim();
        if (required && !value) errors[name] = `Enter your ${label.toLowerCase()}.`;
        else if (value.length > max) errors[name] = `Keep this to ${max.toLocaleString()} characters or fewer.`;
    }
    if (!errors.email && !EMAIL_RE.test(values.email.trim())) errors.email = 'Enter a valid email address.';
    for (const { name, max } of URL_FIELDS) {
        const value = values[name].trim();
        if (!isHttpsOrEmpty(value)) errors[name] = 'Use a full URL that starts with https://, or leave it empty.';
        else if (value.length > max) errors[name] = `Keep the URL to ${max} characters or fewer.`;
    }
    return errors;
};

const toPayload = (values) => {
    const body = { available_for_work: values.available_for_work, photo_url: values.photo_url.trim() || null };
    for (const { name } of TEXT_FIELDS) body[name] = values[name].trim();
    body.phone = body.phone || null;
    for (const { name } of URL_FIELDS) body[name] = values[name].trim() || null;
    return body;
};

const ProfileForm = ({ profile }) => {
    const [saved, setSaved] = useState(() => fromProfile(profile));
    const [values, setValues] = useState(saved);
    const [errors, setErrors] = useState({});
    const [formError, setFormError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const formRef = useRef(null);

    const dirty = useMemo(() => JSON.stringify(values) !== JSON.stringify(saved), [values, saved]);
    const guard = useUnsavedChanges(dirty && !submitting);

    const set = (name, value) => {
        setValues((v) => ({ ...v, [name]: value }));
        if (errors[name]) setErrors(({ [name]: _removed, ...rest }) => rest);
    };

    const focusFirstError = (fieldErrors) => {
        const first = ALL_FIELDS.find((name) => fieldErrors[name]);
        if (first) formRef.current?.querySelector(`#${fieldId(first)}`)?.focus();
    };

    const onSubmit = async (event) => {
        event.preventDefault();
        if (submitting) return;
        const clientErrors = validateProfile(values);
        setErrors(clientErrors);
        if (Object.keys(clientErrors).length > 0) {
            setFormError('Some fields need attention.');
            focusFirstError(clientErrors);
            return;
        }
        setFormError('');
        setSubmitting(true);
        try {
            const updated = await updateProfile(toPayload(values));
            setQueryData(PROFILE_KEY, updated);
            refreshPublicProfile();
            const fresh = fromProfile(updated);
            setSaved(fresh);
            setValues(fresh);
            toastSuccess('Profile saved. The home page shows the change on its next load.');
        } catch (err) {
            const { fieldErrors, message } = mapServerError(err, ALL_FIELDS);
            setErrors(fieldErrors);
            setFormError(message);
            if (Object.keys(fieldErrors).length > 0) focusFirstError(fieldErrors);
            else toastError(message);
        }
        setSubmitting(false);
    };

    const renderField = ({ name, label, max, required, multiline, rows, type = 'text', hint }) => (
        <FormField
            key={name}
            id={fieldId(name)}
            label={label}
            required={required}
            multiline={multiline}
            max={max}
            count={values[name].length}
            error={errors[name]}
            hint={hint}
        >
            {(props) =>
                multiline ? (
                    <textarea {...props} rows={rows} value={values[name]} onChange={(e) => set(name, e.target.value)} />
                ) : (
                    <input {...props} type={type} value={values[name]} onChange={(e) => set(name, e.target.value)} />
                )
            }
        </FormField>
    );

    return (
        <form ref={formRef} onSubmit={onSubmit} noValidate className="mt-6 max-w-3xl space-y-6">
            <Card className="space-y-5 p-5 md:p-6">
                <h2 className="text-base font-semibold">Hero and about</h2>
                {TEXT_FIELDS.slice(0, 4).map(renderField)}
                <FormField
                    id={fieldId('photo_url')}
                    label="Photo"
                    error={errors.photo_url}
                    hint="Optional. JPEG, PNG or WebP. Large images are resized automatically. Shown in the About section."
                >
                    {(props) => (
                        <ImageField
                            id={props.id}
                            describedBy={props['aria-describedby']}
                            value={values.photo_url}
                            onChange={(url) => set('photo_url', url)}
                            previewWidth={160}
                            previewHeight={160}
                        />
                    )}
                </FormField>
            </Card>
            <Card className="space-y-5 p-5 md:p-6">
                <h2 className="text-base font-semibold">Contact and links</h2>
                {TEXT_FIELDS.slice(4).map(renderField)}
                {URL_FIELDS.map((f) => renderField({ ...f, type: 'url', hint: f.hint ?? 'Must start with https://' }))}
                <CheckboxField
                    id={fieldId('available_for_work')}
                    label="Available for work"
                    hint="Shows an availability note on the site."
                    checked={values.available_for_work}
                    onChange={(checked) => set('available_for_work', checked)}
                />
            </Card>

            {formError && (
                <p role="alert" className="rounded-md border border-danger/30 bg-danger/5 px-3 py-2 text-sm text-danger">
                    {formError}
                </p>
            )}
            <div className="flex flex-wrap items-center gap-3">
                <Button type="submit" disabled={submitting}>
                    {submitting ? 'Saving…' : 'Save profile'}
                </Button>
                <span className="text-sm text-muted" aria-live="polite">
                    {dirty ? 'Unsaved changes' : 'All changes saved'}
                </span>
            </div>
            <UnsavedChangesDialog guard={guard} />
        </form>
    );
};

/** /admin/profile: the singleton profile behind the hero, about and contact sections. */
const ProfileEditor = () => {
    useDocumentMeta({ title: 'Profile · Admin' });
    const { data, error, loading, retry } = useApi(PROFILE_KEY, getAdminProfile);

    return (
        <>
            <div className="flex flex-wrap items-center justify-between gap-3">
                <Heading size="h2" as="h1">Profile</Heading>
                <a
                    href="/"
                    {...externalLinkProps}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-line bg-surface px-3 text-sm font-medium hover:border-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                    <ExternalLink size={14} aria-hidden="true" />
                    View on site<span className="sr-only"> (opens in a new tab)</span>
                </a>
            </div>
            {data ? (
                <ProfileForm profile={data} />
            ) : error ? (
                <ErrorState className="mt-6" message="We could not load your profile." onRetry={retry} retrying={loading} />
            ) : (
                <div className="mt-6 max-w-3xl space-y-4" aria-hidden="true">
                    <Skeleton className="h-96 w-full" />
                </div>
            )}
        </>
    );
};

export default ProfileEditor;
