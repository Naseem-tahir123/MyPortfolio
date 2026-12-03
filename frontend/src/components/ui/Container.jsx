import { cx } from './cx';

const widths = {
    content: 'max-w-(--container-content)',
    prose: 'max-w-(--container-prose)',
};

const Container = ({ as: Tag = 'div', width = 'content', className, ...props }) => (
    <Tag className={cx('mx-auto w-full px-5 sm:px-8', widths[width], className)} {...props} />
);

export default Container;
