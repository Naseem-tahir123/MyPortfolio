import { describe, expect, it } from 'vitest';
import { parseCaseStudy, summaryOf, toBlocks } from './parseCaseStudy';

const WELL_FORMED = `## Problem
Support agents spent hours searching docs.

## Approach
Built a RAG pipeline over the knowledge base.

Second paragraph of approach.

## Architecture
FastAPI, pgvector, Groq.

## Result
Median answer time fell from 9 minutes to 40 seconds.`;

describe('parseCaseStudy', () => {
    it('returns the four sections for a well-formed input', () => {
        const out = parseCaseStudy(WELL_FORMED);
        expect(out.problem).toBe('Support agents spent hours searching docs.');
        expect(out.approach).toBe('Built a RAG pipeline over the knowledge base.\n\nSecond paragraph of approach.');
        expect(out.architecture).toBe('FastAPI, pgvector, Groq.');
        expect(out.result).toBe('Median answer time fell from 9 minutes to 40 seconds.');
        expect(out.extra).toEqual([]);
        expect(out.intro).toBe('');
    });

    it('keeps unknown headings in extra, in order', () => {
        const out = parseCaseStudy(`## Problem\nP\n## Lessons learned\nL1\n## Result\nR\n## Next steps\nN`);
        expect(out.problem).toBe('P');
        expect(out.result).toBe('R');
        expect(out.extra).toEqual([
            { heading: 'Lessons learned', body: 'L1' },
            { heading: 'Next steps', body: 'N' },
        ]);
    });

    it('matches headings case-insensitively and accepts common variants', () => {
        const out = parseCaseStudy(
            `## PROBLEM\na\n## approach\nb\n## Architecture & Guardrails\nc\n## Results\nd`
        );
        expect(out).toMatchObject({ problem: 'a', approach: 'b', architecture: 'c', result: 'd' });
        expect(out.extra).toEqual([]);
    });

    it('handles CRLF line endings and trailing closing hashes', () => {
        const out = parseCaseStudy('## Problem ##\r\nline one\r\n\r\n## Result\r\nline two\r\n');
        expect(out.problem).toBe('line one');
        expect(out.result).toBe('line two');
    });

    it('keeps text before the first heading as intro', () => {
        const out = parseCaseStudy('Short lead-in.\n\n## Problem\nP');
        expect(out.intro).toBe('Short lead-in.');
        expect(out.problem).toBe('P');
    });

    it('does not treat ### or #heading-without-space as a section heading', () => {
        const out = parseCaseStudy('## Problem\n### Detail\n#hashtag\nbody');
        expect(out.problem).toBe('### Detail\n#hashtag\nbody');
        expect(out.extra).toEqual([]);
    });

    it('appends a repeated known heading instead of dropping it', () => {
        const out = parseCaseStudy('## Problem\nfirst\n## Problem\nsecond');
        expect(out.problem).toBe('first\n\nsecond');
    });

    it('returns empty sections for empty or non-string input', () => {
        for (const input of ['', '   ', null, undefined, 42]) {
            expect(parseCaseStudy(input)).toEqual({
                intro: '',
                problem: '',
                approach: '',
                architecture: '',
                result: '',
                extra: [],
            });
        }
    });

    it('puts plain text without headings in intro', () => {
        const out = parseCaseStudy('Just a paragraph.');
        expect(out.intro).toBe('Just a paragraph.');
        expect(out.problem).toBe('');
    });
});

describe('toBlocks', () => {
    it('splits on blank lines and drops empties', () => {
        expect(toBlocks('a\nb\n\n\n c \n  \nd')).toEqual(['a\nb', 'c', 'd']);
    });
});

describe('summaryOf', () => {
    it('uses the first paragraph of the problem section', () => {
        expect(summaryOf('## Problem\nFirst.\n\nSecond.\n## Result\nR')).toBe('First.');
    });

    it('falls back to intro when there is no problem section', () => {
        expect(summaryOf('Lead.\n\n## Result\nR')).toBe('Lead.');
    });

    it('returns an empty string for empty input', () => {
        expect(summaryOf('')).toBe('');
    });
});
