import { useEffect, useRef, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { getVideoEmbed } from '../lib/videoEmbed';
import { cx } from './ui';

// Google Drive's player does not shrink its controls below roughly 380px wide: on phones the
// video is cropped and the control bar falls out of view. Narrower than this, the iframe is
// laid out at this width and scaled down to fit, so the player keeps its desktop layout.
const DRIVE_MIN_WIDTH = 400;

const isDrive = (src) => {
    try {
        return new URL(src).hostname === 'drive.google.com';
    } catch {
        return false;
    }
};

/** Width of the element in CSS px, kept current with ResizeObserver (0 until measured). */
const useElementWidth = (ref, enabled) => {
    const [width, setWidth] = useState(0);
    useEffect(() => {
        const el = ref.current;
        if (!enabled || !el || typeof ResizeObserver === 'undefined') return undefined;
        const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
        observer.observe(el);
        return () => observer.disconnect();
    }, [ref, enabled]);
    return width;
};

/**
 * Renders a demo video only when its URL is on the allowlist (lib/videoEmbed.js):
 * YouTube/Vimeo embeds in an iframe, HTTPS .mp4/.webm in <video>. Anything else
 * becomes an outbound link, so arbitrary sites are never framed.
 */
const VideoEmbed = ({ url, title, autoPlay = false, className }) => {
    const embed = getVideoEmbed(url);
    const boxRef = useRef(null);
    const scalable = embed?.kind === 'iframe' && isDrive(embed.src);
    const boxWidth = useElementWidth(boxRef, scalable);
    const scale = scalable && boxWidth > 0 && boxWidth < DRIVE_MIN_WIDTH ? boxWidth / DRIVE_MIN_WIDTH : 1;

    if (!embed) return null;

    if (embed.kind === 'link') {
        return (
            <div className={cx('flex aspect-video w-full items-center justify-center bg-surface p-6', className)}>
                <a
                    href={embed.src}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-accent underline-offset-4 hover:underline"
                >
                    Watch the demo on its site
                    <ExternalLink size={16} aria-hidden="true" />
                    <span className="sr-only">(opens in a new tab)</span>
                </a>
            </div>
        );
    }

    return (
        <div ref={boxRef} className={cx('relative aspect-video w-full overflow-hidden bg-black', className)}>
            {embed.kind === 'video' ? (
                // Demo videos are admin-supplied and have no caption files; the fallback link is the alternative.
                // eslint-disable-next-line jsx-a11y/media-has-caption
                <video src={embed.src} controls preload={autoPlay ? "auto" : "none"} autoPlay={autoPlay} playsInline className="h-full w-full object-contain">
                    <a href={embed.src}>Download the demo video</a>
                </video>
            ) : (
                <iframe
                    src={embed.src}
                    title={title ? `Demo: ${title}` : 'Project demo'}
                    className="absolute left-0 top-0 h-full w-full border-0"
                    style={
                        scale < 1
                            ? {
                                  width: DRIVE_MIN_WIDTH,
                                  height: (DRIVE_MIN_WIDTH * 9) / 16,
                                  transform: `scale(${scale})`,
                                  transformOrigin: '0 0',
                              }
                            : undefined
                    }
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allowFullScreen
                    loading="lazy"
                />
            )}
        </div>
    );
};

export default VideoEmbed;
