import { Terminal, Heart } from 'lucide-react';

const Footer = () => {
    return (
        <footer id="contact" className="bg-bg border-t border-line py-12 px-6">
            <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">

                {/* Left: Branding */}
                <div className="flex items-center gap-2 text-muted text-sm">
                    <Terminal size={18} className="text-accent" />
                    <span>Crafted by <strong className="text-text">Naseem Tahir</strong></span>
                </div>

                {/* Center: Tech Stack Attribution */}
                <div className="text-xs text-muted">
                    Built with <span className="text-accent font-medium">FastAPI</span> + <span className="text-accent font-medium">PostgreSQL</span> + <span className="text-accent font-medium">React</span>
                </div>

                {/* Right: Direct Contact */}
                <div className="text-xs text-muted flex items-center gap-4">
                    <a href="mailto:naseemtahir507@gmail.com" className="hover:text-accent transition-colors">
                        naseemtahir507@gmail.com
                    </a>
                    <span>•</span>
                    <span>Islamabad, Pakistan</span>
                </div>

            </div>
        </footer>
    );
};

export default Footer;