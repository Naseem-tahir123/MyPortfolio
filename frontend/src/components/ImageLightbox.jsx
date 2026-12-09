import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

/** Full-size image dialog. Esc, the close button or a click outside the image closes it. */
const ImageLightbox = ({ isOpen, onClose, src, alt, width, height }) => {
    const closeRef = useRef(null);
    const titleId = useId();

    useEffect(() => {
        if (!isOpen) return undefined;

        const trigger = document.activeElement;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        closeRef.current?.focus();

        const onKeyDown = (event) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                onClose();
            } else if (event.key === 'Tab') {
                // The close button is the only control, so keep focus on it.
                event.preventDefault();
                closeRef.current?.focus();
            }
        };

        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('keydown', onKeyDown);
            document.body.style.overflow = previousOverflow;
            if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
        };
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    // Portalled to <body> so no transformed or clipped ancestor can box the overlay in.
    return createPortal(
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="fixed inset-0 z-60 flex animate-enter items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
        >
            <span id={titleId} className="sr-only">
                {alt} (enlarged image)
            </span>
            {/* Clicking the backdrop closes the dialog; it is a button so it is named, but Tab skips it. */}
            <button type="button" onClick={onClose} aria-label="Close image" tabIndex={-1} className="absolute inset-0 h-full w-full cursor-zoom-out" />
            <img
                src={src}
                alt={alt}
                width={width}
                height={height}
                decoding="async"
                className="relative h-auto max-h-[calc(100dvh-2rem)] w-auto max-w-[calc(100vw-2rem)] rounded-lg object-contain shadow-2xl"
            />
            <button
                ref={closeRef}
                type="button"
                onClick={onClose}
                aria-label="Close image"
                className="absolute right-4 top-4 inline-flex h-11 w-11 items-center justify-center rounded-lg bg-black/60 text-white transition-colors hover:bg-black/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
                <X size={22} aria-hidden="true" />
            </button>
        </div>,
        document.body
    );
};

export default ImageLightbox;
