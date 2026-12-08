import { ExternalLink } from 'lucide-react';
import { getVideoEmbed } from '../lib/videoEmbed';
import { cx } from './ui';

/**
 * Renders a demo video only when its URL is on the allowlist (lib/videoEmbed.js):
 * YouTube/Vimeo embeds in an iframe, HTTPS .mp4/.webm in <video>. Anything else
 * becomes an outbound link, so arbitrary sites are never framed.
 */
const VideoEmbed = ({ url, title, autoPlay = false, className }) => {
    const embed = getVideoEmbed(url);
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
        <div className={cx('relative aspect-video w-full bg-black', className)}>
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
                    className="h-full w-full border-0"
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
