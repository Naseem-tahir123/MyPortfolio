import { cx } from './cx';

const base =
    'inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors duration-(--duration-fast) ease-standard disabled:cursor-not-allowed disabled:opacity-50';

const variants = {
    primary: 'bg-accent text-on-accent hover:bg-accent/85',
    secondary: 'border border-line bg-surface text-text hover:border-text',
    ghost: 'text-text hover:bg-line/60',
};

const sizes = {
    sm: 'min-h-9 px-3 text-sm',
    md: 'min-h-11 px-5 text-base',
    lg: 'min-h-12 px-6 text-body',
};

/** Renders <a> when `href` is given, otherwise <button type="button">. */
const Button = ({ variant = 'primary', size = 'md', href, className, type, ...props }) => {
    const classes = cx(base, variants[variant], sizes[size], className);
    // Content arrives through `props.children`.
    // eslint-disable-next-line jsx-a11y/anchor-has-content
    if (href) return <a href={href} className={classes} {...props} />;
    return <button type={type || 'button'} className={classes} {...props} />;
};

export default Button;
