import { cx } from '../../components/ui';

/** Draft / Published label. Text, not colour alone, carries the state. */
const StatusBadge = ({ status, className }) => {
    const published = status === 'published';
    return (
        <span
            className={cx(
                'inline-flex items-center rounded-sm border px-2 py-0.5 font-mono text-label uppercase',
                published ? 'border-accent/40 text-accent' : 'border-line text-muted',
                className
            )}
        >
            {published ? 'Published' : 'Draft'}
        </span>
    );
};

export default StatusBadge;
