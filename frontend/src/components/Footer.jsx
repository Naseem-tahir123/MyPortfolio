import { Container } from './ui';
import NavAnchor from './NavAnchor';
import { useProfile } from '../services/queries';

const Footer = () => {
    const { data: profile } = useProfile();
    const year = new Date().getFullYear();

    return (
        <footer className="border-t border-line bg-bg py-8">
            <Container className="flex flex-col gap-3 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
                <p>
                    © {year}
                    {profile?.name && <> {profile.name}</>}
                    {profile?.location && <> · {profile.location}</>}
                </p>
                <NavAnchor to="contact" className="font-medium text-text underline-offset-4 hover:text-accent hover:underline">
                    Get in touch
                </NavAnchor>
            </Container>
        </footer>
    );
};

export default Footer;
