import Hero from '../components/Hero';
import About from '../components/About';
import Skills from '../components/Skills';
import Projects from '../components/Projects';
import Contact from '../components/Contact';

// <main> comes from PublicLayout.
const Home = () => (
    <>
        <Hero />
        <About />
        <Skills />
        <Projects />
        <Contact />
    </>
);

export default Home;
