// @vitest-environment jsdom
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import ImageField from './ImageField';
import { uploadImage } from '../../services/adminApi';

vi.mock('../../services/adminApi', () => ({ uploadImage: vi.fn() }));

const Harness = ({ initial = '' }) => {
    const [url, setUrl] = useState(initial);
    return (
        <>
            <ImageField id="cover" value={url} onChange={setUrl} />
            <output data-testid="value">{url}</output>
        </>
    );
};

const pick = (file) => fireEvent.change(document.getElementById('cover'), { target: { files: [file] } });
const png = (size = 10) => new File([new Uint8Array(size)], 'a.png', { type: 'image/png' });

describe('ImageField', () => {
    afterEach(() => {
        cleanup();
        vi.clearAllMocks();
    });

    it('uploads the chosen file and shows a preview', async () => {
        uploadImage.mockResolvedValue('https://blob.example/a.png');
        render(<Harness />);
        pick(png());

        await waitFor(() => expect(screen.getByTestId('value').textContent).toBe('https://blob.example/a.png'));
        const img = screen.getByAltText('Preview');
        expect(img.getAttribute('src')).toBe('https://blob.example/a.png');
        expect(img.getAttribute('width')).toBe('320');
        expect(screen.getByRole('button', { name: 'Replace image' })).toBeTruthy();
    });

    it('rejects a wrong type without calling the API', () => {
        render(<Harness />);
        pick(new File(['<svg/>'], 'a.svg', { type: 'image/svg+xml' }));

        expect(screen.getByRole('alert').textContent).toMatch(/JPEG, PNG or WebP/);
        expect(uploadImage).not.toHaveBeenCalled();
    });

    it('shows the server message when the upload fails', async () => {
        uploadImage.mockRejectedValue({ response: { status: 413, data: { detail: 'Image must be 3 MB or smaller' } } });
        render(<Harness />);
        pick(png());

        expect((await screen.findByRole('alert')).textContent).toContain('3 MB');
        expect(screen.getByTestId('value').textContent).toBe('');
    });

    it('clears the value with Remove', () => {
        render(<Harness initial="https://blob.example/a.png" />);
        fireEvent.click(screen.getByRole('button', { name: 'Remove' }));

        expect(screen.getByTestId('value').textContent).toBe('');
        expect(screen.queryByAltText('Preview')).toBeNull();
    });
});
