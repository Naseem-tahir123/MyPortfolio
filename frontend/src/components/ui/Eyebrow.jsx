import { cx } from './cx';

/** Mono uppercase label shown above headings. */
const Eyebrow = ({ as: Tag = 'p', accent = true, className, ...props }) => (
    <Tag
        className={cx(
            'font-mono text-label uppercase',
            accent ? 'text-accent' : 'text-muted',
            className
        )}
        {...props}
    />
);

export default Eyebrow;
