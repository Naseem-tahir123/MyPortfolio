/**
 * Split a Markdown-lite case study into sections on `## ` headings.
 *
 * Known headings (case-insensitive) map to `problem`, `approach`, `architecture`
 * and `result`. "Architecture & Guardrails", "Results" and similar variants map to
 * the same keys. Any other heading is kept, in order, in `extra` as `{ heading, body }`.
 * Text before the first heading is returned as `intro`.
 *
 * Missing sections are empty strings, so callers can test with a plain truthiness check.
 */

export const SECTION_KEYS = ['problem', 'approach', 'architecture', 'result'];

const HEADING = /^##[ \t]+(.+?)[ \t]*#*[ \t]*$/;

const keyFor = (heading) => {
    const h = heading.trim().toLowerCase();
    if (/^problem\b/.test(h)) return 'problem';
    if (/^approach\b/.test(h)) return 'approach';
    if (/^architecture\b/.test(h)) return 'architecture';
    if (/^results?\b/.test(h)) return 'result';
    return null;
};

export const parseCaseStudy = (text) => {
    const out = { intro: '', problem: '', approach: '', architecture: '', result: '', extra: [] };
    if (typeof text !== 'string' || !text.trim()) return out;

    const blocks = [];
    let current = { heading: null, lines: [] };

    for (const line of text.replace(/\r\n?/g, '\n').split('\n')) {
        const match = line.match(HEADING);
        if (match) {
            blocks.push(current);
            current = { heading: match[1], lines: [] };
        } else {
            current.lines.push(line);
        }
    }
    blocks.push(current);

    for (const { heading, lines } of blocks) {
        const body = lines.join('\n').trim();
        if (heading === null) {
            out.intro = body;
            continue;
        }
        const key = keyFor(heading);
        if (key) {
            // A repeated known heading is appended rather than dropped.
            out[key] = out[key] ? `${out[key]}\n\n${body}` : body;
        } else {
            out.extra.push({ heading: heading.trim(), body });
        }
    }

    return out;
};

/** Split a section body into paragraphs on blank lines. */
export const toBlocks = (text = '') =>
    text
        .split(/\n\s*\n/)
        .map((p) => p.trim())
        .filter(Boolean);

/** First paragraph of a case study, used when a project has no description. */
export const summaryOf = (caseStudy) => {
    const parsed = parseCaseStudy(caseStudy);
    const source = parsed.problem || parsed.intro || parsed.approach || parsed.result || '';
    return toBlocks(source)[0] || '';
};

export default parseCaseStudy;
