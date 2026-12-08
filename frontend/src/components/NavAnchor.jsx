import { Link, useLocation } from 'react-router-dom';

/**
 * Link to a section on the home page. On `/` it is a plain hash link (native scroll);
 * on other routes it navigates to `/#id` and PublicLayout scrolls to the section.
 */
const NavAnchor = ({ to, ...props }) => {
    const { pathname } = useLocation();
    // Content arrives through `props.children`.
    // eslint-disable-next-line jsx-a11y/anchor-has-content
    if (pathname === '/') return <a href={`#${to}`} {...props} />;
    return <Link to={`/#${to}`} {...props} />;
};

export default NavAnchor;
