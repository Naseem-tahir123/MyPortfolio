// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { renderChatText } from './renderChatText';

const renderText = (text) => render(<div data-testid="out">{renderChatText(text)}</div>).getByTestId('out');

afterEach(cleanup);

describe('renderChatText', () => {
    it('renders bold, paragraphs and bullet lists', () => {
        const out = renderText('He builds **RAG systems**.\n\nStack:\n- FastAPI\n* React');
        expect(out.querySelector('strong').textContent).toBe('RAG systems');
        expect(out.querySelectorAll('p')).toHaveLength(2);
        expect([...out.querySelectorAll('li')].map((li) => li.textContent)).toEqual(['FastAPI', 'React']);
    });

    it('links https URLs safely and emails with mailto, without trailing punctuation', () => {
        const out = renderText('See https://github.com/example/repo. Or email me@example.com.');
        const [web, mail] = out.querySelectorAll('a');
        expect(web.getAttribute('href')).toBe('https://github.com/example/repo');
        expect(web.getAttribute('rel')).toBe('noopener noreferrer');
        expect(web.getAttribute('target')).toBe('_blank');
        expect(mail.getAttribute('href')).toBe('mailto:me@example.com');
    });

    it('does not link other schemes', () => {
        const out = renderText('javascript:alert(1) and http://insecure.example');
        expect(out.querySelector('a')).toBeNull();
    });

    it('renders HTML in a reply as plain text', () => {
        const out = renderText('<script>alert(1)</script><img src=x onerror=alert(1)>');
        expect(out.querySelector('script')).toBeNull();
        expect(out.querySelector('img')).toBeNull();
        expect(out.textContent).toBe('<script>alert(1)</script><img src=x onerror=alert(1)>');
    });

    it('places a trailing node inline at the end of the last paragraph', () => {
        const out = render(<div data-testid="t">{renderChatText('One\n\nTwo **bold**', { trailing: <i key="c">|</i> })}</div>).getByTestId('t');
        const paragraphs = out.querySelectorAll('p');
        expect(paragraphs).toHaveLength(2);
        expect(paragraphs[1].lastChild.tagName).toBe('I');

        const list = render(<div data-testid="l">{renderChatText('- item', { trailing: <i key="c">|</i> })}</div>).getByTestId('l');
        expect(list.querySelector('p > i')).toBeTruthy();
    });

    it('keeps single line breaks inside a paragraph', () => {
        const out = renderText('Line one\nLine two');
        expect(out.querySelectorAll('br')).toHaveLength(1);
    });
});
