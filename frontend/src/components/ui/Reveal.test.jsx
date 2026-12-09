// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import Reveal from './Reveal';

let trigger;

beforeEach(() => {
    vi.stubGlobal(
        'IntersectionObserver',
        class {
            constructor(callback) {
                trigger = (isIntersecting) => callback([{ isIntersecting }]);
            }
            observe() {}
            disconnect() {}
        }
    );
    window.matchMedia = () => ({ matches: false });
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const below = () => vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ top: window.innerHeight + 500 });

describe('Reveal', () => {
    it('hides content that starts below the fold, then shows it on entry', () => {
        below();
        render(<Reveal><p>Hello</p></Reveal>);
        const wrapper = screen.getByText('Hello').parentElement;
        expect(wrapper.className).toContain('opacity-0');

        act(() => trigger(true));
        expect(wrapper.className).not.toContain('opacity-0');
    });

    it('leaves content that is already in view visible', () => {
        vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ top: 100 });
        render(<Reveal><p>Hello</p></Reveal>);
        expect(screen.getByText('Hello').parentElement.className).not.toContain('opacity-0');
    });

    it('never hides content for reduced motion', () => {
        below();
        window.matchMedia = () => ({ matches: true });
        render(<Reveal><p>Hello</p></Reveal>);
        expect(screen.getByText('Hello').parentElement.className).not.toContain('opacity-0');
    });
});
