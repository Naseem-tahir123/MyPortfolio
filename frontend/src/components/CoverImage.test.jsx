// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import CoverImage from './CoverImage';

const SRC = 'https://blob.example/c.png';

describe('CoverImage', () => {
    afterEach(cleanup);

    it('loads eagerly with high priority and explicit dimensions', () => {
        const { container } = render(<CoverImage src={SRC} alt="Arca AI" />);
        const img = container.querySelector('img');

        expect(img.getAttribute('loading')).toBeNull();
        expect(img.getAttribute('fetchpriority')).toBe('high');
        expect(img.getAttribute('width')).toBe('1280');
        expect(img.getAttribute('height')).toBe('720');
    });

    it('opens the full-size dialog on click and closes it with Escape', () => {
        render(<CoverImage src={SRC} alt="Arca AI" />);
        expect(screen.queryByRole('dialog')).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'Enlarge image: Arca AI' }));
        expect(screen.getByRole('dialog')).toBeTruthy();
        expect(screen.getByAltText('Arca AI').getAttribute('src')).toBe(SRC);

        fireEvent.keyDown(document, { key: 'Escape' });
        expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('closes with the close button and restores page scrolling', () => {
        render(<CoverImage src={SRC} alt="Arca AI" />);
        fireEvent.click(screen.getByRole('button', { name: 'Enlarge image: Arca AI' }));
        expect(document.body.style.overflow).toBe('hidden');

        fireEvent.click(screen.getAllByRole('button', { name: 'Close image' })[1]);
        expect(screen.queryByRole('dialog')).toBeNull();
        expect(document.body.style.overflow).not.toBe('hidden');
    });
});
