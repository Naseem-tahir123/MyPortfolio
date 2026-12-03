import { cx } from './cx';

/** Hairline rule. Decorative by default; pass `decorative={false}` for a semantic separator. */
const Divider = ({ decorative = true, className, ...props }) => (
    <hr
        className={cx('border-0 border-t border-line', className)}
        aria-hidden={decorative || undefined}
        {...props}
    />
);

export default Divider;
