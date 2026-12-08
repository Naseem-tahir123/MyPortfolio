import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import VideoEmbed from './VideoEmbed';

const FOCUSABLE = 'a[href], button:not([disabled]), iframe, video[controls], [tabindex]:not([tabindex="-1"])';

const VideoModal = ({ isOpen, onClose, videoUrl, title }) => {
    const dialogRef = useRef(null);
    const closeRef = useRef(null);
    const titleId = useId();
    const open = isOpen && Boolean(videoUrl);

    useEffect(() => {
        if (!open) return undefined;

        const trigger = document.activeElement;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden'; // Lock background scrolling
        closeRef.current?.focus();

        const onKeyDown = (event) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                onClose();
                return;
            }
            if (event.key !== 'Tab') return;

            // Keep Tab inside the dialog.
            const items = [...(dialogRef.current?.querySelectorAll(FOCUSABLE) ?? [])];
            if (items.length === 0) return;
            const first = items[0];
            const last = items[items.length - 1];
            const active = document.activeElement;

            if (event.shiftKey && (active === first || !dialogRef.current.contains(active))) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && (active === last || !dialogRef.current.contains(active))) {
                event.preventDefault();
                first.focus();
            }
        };

        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('keydown', onKeyDown);
            document.body.style.overflow = previousOverflow;
            if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
        };
    }, [open, onClose]);

    if (!open) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            {/* Clicking the backdrop closes the dialog; it is a button so it is reachable and named. */}
            <button
                type="button"
                onClick={onClose}
                aria-label="Close video"
                tabIndex={-1}
                className="absolute inset-0 h-full w-full cursor-default"
            />

            <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                className="relative w-full max-w-4xl bg-surface border border-line rounded-2xl overflow-hidden shadow-2xl z-10"
            >
                <div className="flex items-center justify-between px-6 py-4 border-b border-line bg-bg/70">
                    <h2 id={titleId} className="text-sm font-semibold text-text truncate max-w-[80%]">
                        Demo: {title}
                    </h2>
                    <button
                        ref={closeRef}
                        type="button"
                        onClick={onClose}
                        aria-label="Close video"
                        className="p-1 rounded-lg text-muted hover:text-text hover:bg-line transition-colors"
                    >
                        <X size={20} aria-hidden="true" />
                    </button>
                </div>

                {/* Player: only allowlisted hosts are embedded (see VideoEmbed). The dialog mounts on click,
                    so no demo media is requested before "Watch demo" is pressed. */}
                <VideoEmbed url={videoUrl} title={title} autoPlay />
            </div>
        </div>
    );
};

export default VideoModal;
