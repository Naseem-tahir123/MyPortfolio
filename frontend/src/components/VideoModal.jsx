import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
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

    // Portalled to <body> so no transformed or clipped ancestor can box the overlay in.
    return createPortal(
        <div className="fixed inset-0 z-60 flex animate-enter items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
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
                // Width is capped so header + 16:9 player always fit the viewport height with margin.
                style={{ width: 'min(100%, 64rem, calc((100dvh - 7rem) * 16 / 9))' }}
                className="relative z-10 overflow-hidden rounded-xl border border-white/10 bg-neutral-950 shadow-2xl"
            >
                <div className="flex items-center justify-between gap-3 border-b border-white/10 py-1 pl-5 pr-2 text-white">
                    <h2 id={titleId} className="min-w-0 truncate text-sm font-semibold">
                        Demo: {title}
                    </h2>
                    <div className="flex shrink-0 items-center gap-2">
                        <kbd aria-hidden="true" className="hidden rounded border border-white/20 px-1.5 py-0.5 font-mono text-xs text-white/60 sm:inline">
                            Esc
                        </kbd>
                        <button
                            ref={closeRef}
                            type="button"
                            onClick={onClose}
                            aria-label="Close video"
                            className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-white/70 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                        >
                            <X size={20} aria-hidden="true" />
                        </button>
                    </div>
                </div>

                {/* Player: only allowlisted hosts are embedded (see VideoEmbed). The dialog mounts on click,
                    so no demo media is requested before "Watch demo" is pressed. */}
                <VideoEmbed url={videoUrl} title={title} autoPlay />
            </div>
        </div>,
        document.body
    );
};

export default VideoModal;
