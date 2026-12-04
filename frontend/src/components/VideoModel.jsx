import { useEffect } from 'react';
import { X } from 'lucide-react';
import VideoEmbed from './VideoEmbed';

const VideoModal = ({ isOpen, onClose, videoUrl, title }) => {
    // Close the modal when the Escape key is pressed
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') onClose();
        };
        if (isOpen) {
            window.addEventListener('keydown', handleKeyDown);
            document.body.style.overflow = 'hidden'; // Lock background scrolling
        }
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            document.body.style.overflow = 'unset';
        };
    }, [isOpen, onClose]);

    if (!isOpen || !videoUrl) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">

            {/* Close the modal when clicking the background */}
            <div className="absolute inset-0" onClick={onClose} />

            <div className="relative w-full max-w-4xl bg-surface border border-line rounded-2xl overflow-hidden shadow-2xl z-10">

                {/* Modal Top Bar */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-line bg-bg/70">
                    <h3 className="text-sm font-semibold text-text truncate max-w-[80%]">
                        Demo: {title}
                    </h3>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close video"
                        className="p-1 rounded-lg text-muted hover:text-text hover:bg-line transition-colors"
                    >
                        <X size={20} aria-hidden="true" />
                    </button>
                </div>

                {/* Player: only allowlisted hosts are embedded (see VideoEmbed). */}
                <VideoEmbed url={videoUrl} title={title} autoPlay />

            </div>
        </div>
    );
};

export default VideoModal;

