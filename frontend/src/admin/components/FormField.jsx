import { cx } from '../../components/ui';

export const inputClass =
    'block w-full min-h-11 rounded-md border bg-surface px-3 text-base text-text placeholder:text-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40';

export const textareaClass = cx(inputClass, 'py-2 leading-relaxed');

/** Border colour for a control: red when invalid. */
export const controlBorder = (invalid) => (invalid ? 'border-danger focus:border-danger' : 'border-line focus:border-accent');

/**
 * Label, control, hint, live character counter and inline error for one form field.
 *
 * The control is a render prop that receives the wiring it needs
 * (`id`, `aria-describedby`, `aria-invalid`, `className`):
 *
 *   <FormField id="title" label="Title" max={100} count={title.length} error={errors.title}>
 *     {(props) => <input {...props} value={title} onChange={...} />}
 *   </FormField>
 */
const FormField = ({ id, label, hint, error, count, max, required = false, multiline = false, className, children }) => {
    const hintId = hint ? `${id}-hint` : null;
    const countId = max ? `${id}-count` : null;
    const errorId = error ? `${id}-error` : null;
    const describedBy = [errorId, hintId, countId].filter(Boolean).join(' ') || undefined;
    const over = max && count > max;

    return (
        <div className={className}>
            <div className="flex items-baseline justify-between gap-3">
                <label htmlFor={id} className="text-sm font-medium">
                    {label}
                    {required && <span className="text-muted"> (required)</span>}
                </label>
                {max ? (
                    <span id={countId} className={cx('shrink-0 font-mono text-xs tabular-nums', over ? 'text-danger' : 'text-muted')}>
                        <span className="sr-only">Characters used: </span>
                        {count ?? 0} / {max}
                    </span>
                ) : null}
            </div>
            <div className="mt-1.5">
                {children({
                    id,
                    'aria-describedby': describedBy,
                    'aria-invalid': error ? true : undefined,
                    className: cx(multiline ? textareaClass : inputClass, controlBorder(Boolean(error))),
                })}
            </div>
            {hint && (
                <p id={hintId} className="mt-1.5 text-sm text-muted">
                    {hint}
                </p>
            )}
            {error && (
                <p id={errorId} className="mt-1.5 text-sm text-danger">
                    {error}
                </p>
            )}
        </div>
    );
};

/** Checkbox with label and optional hint, styled to match FormField. */
export const CheckboxField = ({ id, label, hint, checked, onChange, className }) => (
    <div className={cx('flex items-start gap-3', className)}>
        <input
            id={id}
            type="checkbox"
            checked={checked}
            onChange={(e) => onChange(e.target.checked)}
            aria-describedby={hint ? `${id}-hint` : undefined}
            className="mt-0.5 size-5 shrink-0 accent-(--color-accent) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        />
        <div>
            <label htmlFor={id} className="text-sm font-medium">
                {label}
            </label>
            {hint && (
                <p id={`${id}-hint`} className="text-sm text-muted">
                    {hint}
                </p>
            )}
        </div>
    </div>
);

export default FormField;
