// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

vi.mock('../services/api', () => ({ askAI: vi.fn() }));
vi.mock('../services/queries', () => ({
    useProfile: () => ({ data: { name: 'Naseem Tahir' } }),
}));

const { askAI } = await import('../services/api');
const { ChatProvider, useChat } = await import('../context/ChatContext');
const { default: ChatWidget } = await import('./ChatWidget');

// Stands in for the hero CTA: any button that opens the widget through context.
const HeroButton = () => {
    const { openChat } = useChat();
    return <button type="button" onClick={(e) => openChat(e.currentTarget)}>Ask my AI</button>;
};

const renderWidget = () =>
    render(
        <ChatProvider>
            <HeroButton />
            <ChatWidget />
        </ChatProvider>,
    );

const flush = () => act(async () => {});

beforeEach(() => askAI.mockReset());
afterEach(cleanup);

describe('ChatWidget', () => {
    it('opens from the hero button and moves focus to the labelled input', () => {
        renderWidget();
        expect(screen.queryByRole('dialog')).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'Ask my AI' }));

        const dialog = screen.getByRole('dialog', { name: "Naseem's AI assistant" });
        expect(dialog).toBeTruthy();
        expect(document.activeElement).toBe(screen.getByLabelText('Your question'));
    });

    it('closes on Escape and returns focus to the trigger', () => {
        renderWidget();
        const trigger = screen.getByRole('button', { name: 'Ask my AI' });
        trigger.focus();
        fireEvent.click(trigger);

        fireEvent.keyDown(screen.getByLabelText('Your question'), { key: 'Escape' });

        expect(screen.queryByRole('dialog')).toBeNull();
        expect(document.activeElement).toBe(trigger);
    });

    it('returns focus to the floating toggle when opened from it', () => {
        renderWidget();
        const toggle = screen.getByRole('button', { name: /chat with ai/i });
        fireEvent.click(toggle);
        fireEvent.click(screen.getByRole('button', { name: 'Close chat' }));
        expect(document.activeElement).toBe(toggle);
    });

    it('renders replies inside a polite live region and sends history', async () => {
        askAI.mockResolvedValueOnce({ answer: 'He built Arca AI.' });
        renderWidget();
        fireEvent.click(screen.getByRole('button', { name: 'Ask my AI' }));

        const log = screen.getByRole('log');
        expect(log.getAttribute('aria-live')).toBe('polite');

        fireEvent.change(screen.getByLabelText('Your question'), { target: { value: 'What did he build?' } });
        fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
        await flush();

        expect(askAI).toHaveBeenCalledWith('What did he build?', []);
        expect(log.textContent).toContain('He built Arca AI.');

        askAI.mockResolvedValueOnce({ answer: 'FastAPI.' });
        fireEvent.change(screen.getByLabelText('Your question'), { target: { value: 'Backend?' } });
        fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
        await flush();

        expect(askAI).toHaveBeenLastCalledWith('Backend?', [
            { role: 'user', content: 'What did he build?' },
            { role: 'assistant', content: 'He built Arca AI.' },
        ]);
    });

    it('shows an error with a retry that resends the same question', async () => {
        askAI.mockRejectedValueOnce({ response: { status: 429, headers: { 'retry-after': '120' } } });
        renderWidget();
        fireEvent.click(screen.getByRole('button', { name: 'Ask my AI' }));
        fireEvent.change(screen.getByLabelText('Your question'), { target: { value: 'Hi' } });
        fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
        await flush();

        expect(screen.getByRole('log').textContent).toMatch(/try again in 2 minutes/);

        askAI.mockResolvedValueOnce({ answer: 'Hello!' });
        fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
        await flush();

        expect(askAI).toHaveBeenLastCalledWith('Hi', []);
        expect(screen.getByRole('log').textContent).toContain('Hello!');
        expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
    });
});
