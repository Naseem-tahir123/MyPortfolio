// @vitest-environment jsdom
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import TagInput, { hasTag } from './TagInput';

const Harness = ({ initial = [], max }) => {
    const [tags, setTags] = useState(initial);
    return (
        <>
            <label htmlFor="tech">Tech</label>
            <TagInput id="tech" value={tags} onChange={setTags} max={max} />
            <output data-testid="value">{JSON.stringify(tags)}</output>
        </>
    );
};

const input = () => screen.getByLabelText('Tech');
const value = () => JSON.parse(screen.getByTestId('value').textContent);
const type = (text) => {
    fireEvent.change(input(), { target: { value: text } });
    fireEvent.keyDown(input(), { key: 'Enter' });
};

describe('TagInput', () => {
    afterEach(cleanup);

    it('adds a trimmed tag on Enter and clears the input', () => {
        render(<Harness />);
        type('  React ');
        expect(value()).toEqual(['React']);
        expect(input().value).toBe('');
        type('FastAPI');
        expect(value()).toEqual(['React', 'FastAPI']);
    });

    it('does not submit the surrounding form on Enter', () => {
        let submitted = false;
        render(
            <form onSubmit={(e) => { e.preventDefault(); submitted = true; }}>
                <Harness />
            </form>
        );
        type('React');
        expect(submitted).toBe(false);
    });

    it('rejects duplicates ignoring case and says why', () => {
        render(<Harness initial={['React']} />);
        type('react');
        expect(value()).toEqual(['React']);
        expect(screen.getByText(/already in the list/i)).toBeTruthy();
        expect(input().value).toBe('react'); // kept so it can be corrected
    });

    it('ignores blanks and stops at the item limit', () => {
        render(<Harness initial={['a', 'b']} max={2} />);
        type('   ');
        expect(value()).toEqual(['a', 'b']);
        type('c');
        expect(value()).toEqual(['a', 'b']);
        expect(screen.getByText(/at most 2 items/i)).toBeTruthy();
    });

    it('removes the last tag on Backspace in the empty input', () => {
        render(<Harness initial={['React', 'Vite']} />);
        fireEvent.keyDown(input(), { key: 'Backspace' });
        expect(value()).toEqual(['React']);
    });

    it('does not remove a tag on Backspace while typing', () => {
        render(<Harness initial={['React']} />);
        fireEvent.change(input(), { target: { value: 'Vi' } });
        fireEvent.keyDown(input(), { key: 'Backspace' });
        expect(value()).toEqual(['React']);
    });

    it('removes a specific tag with its remove button', () => {
        render(<Harness initial={['React', 'Vite', 'Tailwind']} />);
        fireEvent.click(screen.getByRole('button', { name: 'Remove Vite' }));
        expect(value()).toEqual(['React', 'Tailwind']);
    });

    it('hasTag compares case-insensitively and trims', () => {
        expect(hasTag(['FastAPI'], ' fastapi ')).toBe(true);
        expect(hasTag(['FastAPI'], 'Fast')).toBe(false);
    });
});
