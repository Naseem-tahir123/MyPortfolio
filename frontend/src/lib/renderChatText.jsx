import { cloneElement } from 'react';
import { externalLinkProps, safeHttpsUrl } from './links';

/**
 * Render assistant text as React elements: paragraphs, `-`/`*` bullet lists,
 * **bold**, and links for https URLs and email addresses.
 *
 * Builds elements only (no dangerouslySetInnerHTML), so any HTML in the
 * model's reply shows up as plain text.
 */

const INLINE = /(\*\*[^*\n]+?\*\*)|(https:\/\/[^\s<>"'()]*[^\s<>"'().,;:!?])|([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/g;
const BULLET = /^\s*[-*•]\s+(.*)$/;

const renderInline = (text, key, allowBold = true) => {
    const out = [];
    let last = 0;
    let i = 0;
    for (const match of text.matchAll(INLINE)) {
        const [token, bold, url, email] = match;
        if (bold && !allowBold) continue;
        if (match.index > last) out.push(text.slice(last, match.index));
        const k = `${key}-${i++}`;
        if (bold) {
            out.push(<strong key={k}>{renderInline(token.slice(2, -2), k, false)}</strong>);
        } else if (url) {
            const href = safeHttpsUrl(url);
            out.push(href ? <a key={k} href={href} {...externalLinkProps} className="underline underline-offset-2 hover:text-accent break-all">{url}</a> : url);
        } else if (email) {
            out.push(<a key={k} href={`mailto:${email}`} className="underline underline-offset-2 hover:text-accent break-all">{email}</a>);
        }
        last = match.index + token.length;
    }
    if (last < text.length) out.push(text.slice(last));
    return out;
};

const renderLines = (lines, key) =>
    lines.flatMap((line, i) => (i === 0 ? renderInline(line, `${key}-${i}`) : [<br key={`${key}-br${i}`} />, ...renderInline(line, `${key}-${i}`)]));

/** `trailing` (e.g. a streaming caret) is placed at the end of the last paragraph, inline. */
export const renderChatText = (text, { trailing = null } = {}) => {
    const blocks = [];
    const lines = String(text ?? '').replace(/\r\n?/g, '\n').split('\n');
    let paragraph = [];
    let items = [];

    const flushParagraph = () => {
        if (paragraph.length) blocks.push(<p key={`p${blocks.length}`}>{renderLines(paragraph, `p${blocks.length}`)}</p>);
        paragraph = [];
    };
    const flushList = () => {
        if (items.length) {
            const key = `ul${blocks.length}`;
            blocks.push(
                <ul key={key} className="list-disc space-y-1 pl-4">
                    {items.map((item, i) => <li key={i}>{renderInline(item, `${key}-${i}`)}</li>)}
                </ul>,
            );
        }
        items = [];
    };

    for (const line of lines) {
        const bullet = line.match(BULLET);
        if (bullet) {
            flushParagraph();
            items.push(bullet[1]);
        } else if (!line.trim()) {
            flushParagraph();
            flushList();
        } else {
            flushList();
            paragraph.push(line.trim());
        }
    }
    flushParagraph();
    flushList();

    if (trailing) {
        const last = blocks[blocks.length - 1];
        if (last?.type === 'p') blocks[blocks.length - 1] = cloneElement(last, {}, ...[last.props.children].flat(), trailing);
        else blocks.push(<p key="trailing">{trailing}</p>);
    }
    return blocks;
};
