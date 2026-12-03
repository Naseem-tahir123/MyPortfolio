import { cx } from './cx';

/** Loading placeholder. Size it with className (e.g. "h-4 w-40"). */
const Skeleton = ({ className, ...props }) => (
    <div aria-hidden="true" className={cx('animate-pulse rounded-sm bg-line', className)} {...props} />
);

export default Skeleton;
