import { cx } from './cx';
import Container from './Container';

/** Page section with vertical rhythm. `bordered` adds a top hairline. */
const Section = ({ id, bordered = false, width = 'content', className, children, ...props }) => (
    <section
        id={id}
        className={cx('scroll-mt-20 py-(--spacing-section)', bordered && 'border-t border-line', className)}
        {...props}
    >
        <Container width={width}>{children}</Container>
    </section>
);

export default Section;
