import { cx } from './cx';

/** Surface with a hairline border. `interactive` adds a hover state for linked cards. */
const Card = ({ as: Tag = 'div', interactive = false, className, ...props }) => (
    <Tag
        className={cx(
            'rounded-lg border border-line bg-surface p-6 md:p-8',
            interactive &&
                'transition-[border-color,box-shadow] duration-(--duration-base) ease-standard hover:border-muted hover:shadow-card',
            className
        )}
        {...props}
    />
);

export default Card;
