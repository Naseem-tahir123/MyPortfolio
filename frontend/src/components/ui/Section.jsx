import { cx } from './cx';
import Container from './Container';
import Reveal from './Reveal';

/** Page section with vertical rhythm. `bordered` adds a top hairline. `reveal` fades the content in on first scroll into view. `scroll-mt-16` matches the 4rem sticky header, so the hairline lands under the header's own border instead of leaving a second rule. */
const Section = ({ id, bordered = false, reveal = false, width = 'content', className, children, ...props }) => (
    <section
        id={id}
        className={cx('scroll-mt-16 py-(--spacing-section)', bordered && 'border-t border-line', className)}
        {...props}
    >
        <Container width={width}>{reveal ? <Reveal>{children}</Reveal> : children}</Container>
    </section>
);

export default Section;
