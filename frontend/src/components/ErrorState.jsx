import { RotateCw } from 'lucide-react';
import { Button, cx } from './ui';

/** Shared error block for failed requests. `onRetry` shows a retry button. */
const ErrorState = ({
    title = 'Something went wrong',
    message = 'We could not load this content. Check your connection and try again.',
    onRetry,
    retrying = false,
    className,
}) => (
    <div role="alert" className={cx('rounded-lg border border-danger/30 bg-danger/5 p-6', className)}>
        <p className="font-medium text-danger">{title}</p>
        <p className="mt-1 text-muted">{message}</p>
        {onRetry && (
            <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry} disabled={retrying}>
                <RotateCw size={16} aria-hidden="true" className={retrying ? 'animate-spin' : undefined} />
                {retrying ? 'Retrying…' : 'Try again'}
            </Button>
        )}
    </div>
);

export default ErrorState;
