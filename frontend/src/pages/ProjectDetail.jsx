import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Eyebrow, Heading, Section } from '../components/ui';

/** Placeholder for /projects/:slug. Spec 07 fills in the case-study content. */
const ProjectDetail = () => {
    const { slug } = useParams();
    return (
        <Section>
            <Eyebrow>Case study</Eyebrow>
            <Heading size="h2" as="h1" className="mt-3">{slug}</Heading>
            <p className="mt-4 text-muted">The full case study is on its way.</p>
            <Link to="/#projects" className="mt-8 inline-flex items-center gap-2 text-accent hover:underline">
                <ArrowLeft size={16} aria-hidden="true" />
                Back to projects
            </Link>
        </Section>
    );
};

export default ProjectDetail;
