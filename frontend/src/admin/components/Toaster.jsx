import { CheckCircle2, TriangleAlert, X } from 'lucide-react';
import { cx } from '../../components/ui';
import { dismissToast, useToasts } from '../toast';

const ToastCard = ({ toast }) => {
    const error = toast.kind === 'error';
    const Icon = error ? TriangleAlert : CheckCircle2;
    return (
        <div
            className={cx(
                'pointer-events-auto flex items-start gap-3 rounded-md border bg-surface px-4 py-3 text-sm shadow-card',
                error ? 'border-danger/40' : 'border-accent/40'
            )}
        >
            <Icon size={18} aria-hidden="true" className={cx('mt-0.5 shrink-0', error ? 'text-danger' : 'text-accent')} />
            <p className="min-w-0 flex-1 break-words">{toast.message}</p>
            <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="-m-1 inline-flex size-7 shrink-0 items-center justify-center rounded-sm text-muted hover:text-text focus-visible:outline-2 focus-visible:outline-accent"
                aria-label="Dismiss message"
            >
                <X size={16} aria-hidden="true" />
            </button>
        </div>
    );
};

/**
 * Admin messages. Both live regions are always in the DOM, so screen readers announce
 * content added to them: successes politely (role="status"), errors at once
 * (role="alert"). Successes fade after a few seconds; errors stay until dismissed.
 */
const Toaster = () => {
    const toasts = useToasts();
    const success = toasts.filter((t) => t.kind === 'success');
    const errors = toasts.filter((t) => t.kind === 'error');
    return (
        <div className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col gap-2 sm:left-auto sm:w-96">
            <div role="status" className="flex flex-col gap-2">
                {success.map((t) => <ToastCard key={t.id} toast={t} />)}
            </div>
            <div role="alert" className="flex flex-col gap-2">
                {errors.map((t) => <ToastCard key={t.id} toast={t} />)}
            </div>
        </div>
    );
};

export default Toaster;
