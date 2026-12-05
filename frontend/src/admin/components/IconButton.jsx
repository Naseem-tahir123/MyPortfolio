import { cx } from '../../components/ui';

/** Square icon-only button. `label` is the accessible name (and tooltip). */
const IconButton = ({ label, className, children, ...props }) => (
    <button
        type="button"
        aria-label={label}
        title={label}
        className={cx(
            'inline-flex size-10 items-center justify-center rounded-md border border-line bg-surface text-text transition-colors duration-(--duration-fast) ease-standard',
            'hover:border-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
            'disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-line',
            className
        )}
        {...props}
    >
        {children}
    </button>
);

export default IconButton;
