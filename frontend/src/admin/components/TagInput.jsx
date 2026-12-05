import { useState } from 'react';
import { X } from 'lucide-react';
import { cx } from '../../components/ui';
import { controlBorder } from './FormField';

/** Case-insensitive duplicate check, matching the server's dedupe rule. */
export const hasTag = (tags, value) => {
    const key = value.trim().toLowerCase();
    return tags.some((tag) => tag.toLowerCase() === key);
};

/**
 * Tag list editor (tech stack).
 *
 * - Enter (or a comma) adds the typed value. Duplicates (ignoring case), blanks,
 *   values over `maxLength` and anything past `max` items are rejected with a message.
 * - Backspace in the empty input removes the last tag; every tag has a remove button.
 *
 * `id`, `aria-describedby` and `aria-invalid` go on the text input, so it works with
 * FormField's render prop.
 */
const TagInput = ({
    id,
    value = [],
    onChange,
    max = 12,
    maxLength = 40,
    placeholder = 'Type and press Enter',
    className,
    'aria-describedby': describedBy,
    'aria-invalid': invalid,
}) => {
    const [draft, setDraft] = useState('');
    const [message, setMessage] = useState('');
    const messageId = `${id}-tag-message`;

    const add = (raw) => {
        const tag = raw.trim();
        if (!tag) return false;
        if (hasTag(value, tag)) {
            setMessage(`“${tag}” is already in the list.`);
            return false;
        }
        if (tag.length > maxLength) {
            setMessage(`Each item can be at most ${maxLength} characters.`);
            return false;
        }
        if (value.length >= max) {
            setMessage(`You can add at most ${max} items.`);
            return false;
        }
        onChange([...value, tag]);
        setDraft('');
        setMessage(`Added ${tag}.`);
        return true;
    };

    const remove = (index) => {
        const tag = value[index];
        onChange(value.filter((_, i) => i !== index));
        setMessage(`Removed ${tag}.`);
    };

    const onKeyDown = (event) => {
        if (event.key === 'Enter' || event.key === ',') {
            event.preventDefault(); // never submit the form from here
            add(draft);
        } else if (event.key === 'Backspace' && draft === '' && value.length > 0) {
            event.preventDefault();
            remove(value.length - 1);
        }
    };

    return (
        <div className={className}>
            <div
                className={cx(
                    'flex min-h-11 flex-wrap items-center gap-1.5 rounded-md border bg-surface px-2 py-1.5 focus-within:ring-2 focus-within:ring-accent/40',
                    controlBorder(Boolean(invalid))
                )}
            >
                {value.length > 0 && (
                    <ul className="contents" aria-label="Added items">
                        {value.map((tag, index) => (
                            <li key={tag} className="inline-flex items-center gap-1 rounded-sm border border-line bg-bg py-0.5 pl-2 pr-0.5 font-mono text-xs">
                                {tag}
                                <button
                                    type="button"
                                    onClick={() => remove(index)}
                                    className="inline-flex size-6 items-center justify-center rounded-sm text-muted hover:text-text focus-visible:outline-2 focus-visible:outline-accent"
                                    aria-label={`Remove ${tag}`}
                                >
                                    <X size={14} aria-hidden="true" />
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
                <input
                    id={id}
                    type="text"
                    value={draft}
                    onChange={(e) => {
                        setDraft(e.target.value);
                        if (message) setMessage('');
                    }}
                    onKeyDown={onKeyDown}
                    placeholder={value.length >= max ? '' : placeholder}
                    aria-describedby={[messageId, describedBy].filter(Boolean).join(' ')}
                    aria-invalid={invalid}
                    autoComplete="off"
                    className="min-h-8 min-w-32 flex-1 bg-transparent px-1 text-base text-text placeholder:text-muted focus:outline-none"
                />
            </div>
            <p id={messageId} aria-live="polite" className="mt-1 min-h-5 text-sm text-muted">
                {message}
            </p>
        </div>
    );
};

export default TagInput;
