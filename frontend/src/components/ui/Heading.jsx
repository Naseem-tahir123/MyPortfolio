import { cx } from './cx';

const sizes = {
    display: 'text-display font-semibold',
    h2: 'text-h2 font-semibold',
    h3: 'text-h3 font-semibold',
};

const defaultTag = { display: 'h1', h2: 'h2', h3: 'h3' };

/** Display-font heading. `size` sets the look; `as` sets the element. */
const Heading = ({ size = 'h2', as, className, ...props }) => {
    const Tag = as || defaultTag[size];
    return <Tag className={cx('font-display text-text', sizes[size], className)} {...props} />;
};

export default Heading;
