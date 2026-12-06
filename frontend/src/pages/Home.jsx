import Hero from '../components/Hero';
import About from '../components/About';
import Skills from '../components/Skills';
import Projects from '../components/Projects';
import Contact from '../components/Contact';
import { useProfile } from '../services/queries';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { homeMeta } from '../lib/seo';

// <main> comes from PublicLayout.
const Home = () => {
    const { data: profile } = useProfile();
    useDocumentMeta(profile ? homeMeta(profile) : { path: '/' });

    return (
        <>
            <Hero />
            <About />
            <Skills />
            <Projects />
            <Contact />
        </>
    );
};

export default Home;
