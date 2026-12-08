import { useState } from 'react';
import { Maximize2 } from 'lucide-react';
import ImageLightbox from './ImageLightbox';
import { cx } from './ui';

export const DETAIL_COVER_WIDTH = 1280;
export const DETAIL_COVER_HEIGHT = 720;

/**
 * Project page cover. It is the page's main image, so it loads eagerly with high
 * priority and fades in. Click or press Enter to open it full size.
 */
const CoverImage = ({ src, alt, className }) => {
    const [open, setOpen] = useState(false);

    return (
        <>
            <button
                type="button"
                onClick={() => setOpen(true)}
                aria-label={`Enlarge image: ${alt}`}
                className={cx(
                    'group relative block w-full animate-enter cursor-zoom-in overflow-hidden rounded-lg border border-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                    className
                )}
            >
                <img
                    src={src}
                    alt=""
                    width={DETAIL_COVER_WIDTH}
                    height={DETAIL_COVER_HEIGHT}
                    fetchPriority="high"
                    decoding="async"
                    className="aspect-video h-auto w-full object-cover transition-transform duration-500 ease-standard group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                />
                <span
                    aria-hidden="true"
                    className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1.5 text-xs font-medium text-white opacity-100 transition-opacity duration-(--duration-base) sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-visible:opacity-100"
                >
                    <Maximize2 size={14} />
                    Enlarge
                </span>
            </button>
            <ImageLightbox
                isOpen={open}
                onClose={() => setOpen(false)}
                src={src}
                alt={alt}
                width={DETAIL_COVER_WIDTH}
                height={DETAIL_COVER_HEIGHT}
            />
        </>
    );
};

export default CoverImage;
