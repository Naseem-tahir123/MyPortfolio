import { cx } from './cx';

/** Small mono label for tech stack, categories and status. */
const Tag = ({ as: Element = 'span', accent = false, className, ...props }) => (
    <Element
        className={cx(
            'inline-flex items-center rounded-sm border px-2 py-0.5 font-mono text-label',
            accent ? 'border-accent/40 text-accent' : 'border-line text-muted',
            className
        )}
        {...props}
    />
);

export default Tag;
