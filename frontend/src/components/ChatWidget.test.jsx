// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

vi.mock('../services/chatApi', () => ({ streamChat: vi.fn() }));
vi.mock('../services/queries', () => ({
    useProfile: () => ({ data: { name: 'Naseem Tahir' } }),
}));

const { streamChat } = await import('../services/chatApi');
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
const frame = () => act(() => new Promise((resolve) => requestAnimationFrame(() => resolve())));

const open = () => fireEvent.click(screen.getByRole('button', { name: 'Ask my AI' }));
const ask = (text) => {
    fireEvent.change(screen.getByLabelText('Your question'), { target: { value: text } });
    fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
};
const log = () => screen.getByRole('log');
const status = () => screen.getByRole('status');

const answers = (answer) => async () => ({ answer, finish_reason: 'stop' });
const fails = (err) => async () => {
    throw err;
};

// A stream the test drives by hand: control().delta('x'), .finish('answer'), .fail(err).
const controlledStream = () => {
    let state;
    streamChat.mockImplementationOnce((args) => new Promise((resolve, reject) => {
        state = { args, resolve, reject };
        args.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
    }));
    return () => ({
        args: state.args,
        delta: (text) => state.args.onDelta(text),
        finish: (answer) => state.resolve({ answer, finish_reason: 'stop' }),
        fail: (err) => state.reject(err),
    });
};

beforeEach(() => {
    streamChat.mockReset();
    sessionStorage.clear();
});
afterEach(cleanup);

describe('ChatWidget', () => {
    it('opens from the hero button and moves focus to the labelled input', () => {
        renderWidget();
        expect(screen.queryByRole('dialog')).toBeNull();

        open();

        expect(screen.getByRole('dialog', { name: "Naseem's AI assistant" })).toBeTruthy();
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

    it('sends history and announces each finished reply once, outside a silent log', async () => {
        streamChat.mockImplementationOnce(answers('He built Arca AI.'));
        renderWidget();
        open();

        expect(log().getAttribute('aria-live')).toBe('off');
        expect(log().getAttribute('aria-relevant')).toBeNull();

        ask('What did he build?');
        await flush();

        expect(streamChat).toHaveBeenCalledWith(expect.objectContaining({ question: 'What did he build?', history: [] }));
        expect(log().textContent).toContain('He built Arca AI.');
        expect(status().textContent).toBe('Assistant replied: He built Arca AI.');

        streamChat.mockImplementationOnce(answers('FastAPI.'));
        ask('Backend?');
        await flush();

        expect(streamChat).toHaveBeenLastCalledWith(expect.objectContaining({
            question: 'Backend?',
            history: [
                { role: 'user', content: 'What did he build?' },
                { role: 'assistant', content: 'He built Arca AI.' },
            ],
        }));
    });

    it('formats assistant replies but keeps user text plain', async () => {
        streamChat.mockImplementationOnce(answers('He uses **FastAPI**. See https://example.com'));
        renderWidget();
        open();
        ask('Tell me **more**');
        await flush();

        expect(log().querySelector('strong').textContent).toBe('FastAPI');
        expect(log().querySelectorAll('strong')).toHaveLength(1);
        expect(log().querySelector('a').getAttribute('href')).toBe('https://example.com/');
        expect(log().textContent).toContain('Tell me **more**');
    });

    it('shows streamed text as it arrives, then replaces it with the final answer', async () => {
        const control = controlledStream();
        renderWidget();
        open();
        ask('Hi');
        await flush();

        expect(log().textContent).toContain('Thinking');
        control().delta('Hello ');
        control().delta('there');
        await frame();

        expect(log().textContent).toContain('Hello there');
        expect(log().textContent).not.toContain('Thinking');
        expect(log().querySelector('[aria-busy="true"]')).toBeTruthy();
        expect(status().textContent).toBe('');

        await act(async () => control().finish('Hello there!'));

        expect(log().textContent).toContain('Hello there!');
        expect(log().querySelector('[aria-busy="true"]')).toBeNull();
        expect(status().textContent).toBe('Assistant replied: Hello there!');
    });

    it('stop keeps the partial reply, marks it stopped and sends it as history', async () => {
        const control = controlledStream();
        renderWidget();
        open();
        ask('Tell me everything');
        await flush();
        control().delta('He has built');
        await frame();

        fireEvent.click(screen.getByRole('button', { name: 'Stop generating' }));
        await flush();

        expect(control().args.signal.aborted).toBe(true);
        expect(log().textContent).toContain('He has built');
        expect(log().textContent).toContain('Stopped');

        streamChat.mockImplementationOnce(answers('Sure.'));
        ask('Go on');
        await flush();
        expect(streamChat).toHaveBeenLastCalledWith(expect.objectContaining({
            history: [
                { role: 'user', content: 'Tell me everything' },
                { role: 'assistant', content: 'He has built' },
            ],
        }));
    });

    it('stop before any text drops the question and puts it back in the input', async () => {
        controlledStream();
        renderWidget();
        open();
        ask('Never mind');
        await flush();

        fireEvent.click(screen.getByRole('button', { name: 'Stop generating' }));
        await flush();

        expect(log().textContent).not.toContain('Never mind');
        expect(screen.getByLabelText('Your question').value).toBe('Never mind');
    });

    it('shows an error with a retry that resends the same question', async () => {
        streamChat.mockImplementationOnce(fails({ response: { status: 429, headers: { 'retry-after': '120' } } }));
        renderWidget();
        open();
        ask('Hi');
        await flush();

        expect(log().textContent).toMatch(/try again in 2 minutes/);
        expect(status().textContent).toMatch(/try again in 2 minutes/);

        streamChat.mockImplementationOnce(answers('Hello!'));
        fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
        await flush();

        expect(streamChat).toHaveBeenLastCalledWith(expect.objectContaining({ question: 'Hi', history: [] }));
        expect(log().textContent).toContain('Hello!');
        expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
    });

    it('keeps partial text on a mid-stream error and drops it on retry', async () => {
        const control = controlledStream();
        renderWidget();
        open();
        ask('Projects?');
        await flush();
        control().delta('Arca AI is');
        await frame();
        await act(async () => control().fail({ response: { status: 502, headers: {} } }));

        expect(log().textContent).toContain('Arca AI is');
        expect(log().textContent).toMatch(/could not answer/);

        streamChat.mockImplementationOnce(answers('Arca AI is an HR chatbot.'));
        fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
        await flush();

        expect(streamChat).toHaveBeenLastCalledWith(expect.objectContaining({ question: 'Projects?', history: [] }));
        expect(log().textContent).toContain('Arca AI is an HR chatbot.');
        expect(log().textContent.match(/Arca AI is/g)).toHaveLength(1);
    });

    it('drops a failed question from history when a new question is sent', async () => {
        streamChat.mockImplementationOnce(answers('Hello!'));
        renderWidget();
        open();
        ask('Hi');
        await flush();

        streamChat.mockImplementationOnce(fails(new Error('Network Error')));
        ask('Lost question');
        await flush();
        expect(log().textContent).toMatch(/connection/);

        streamChat.mockImplementationOnce(answers('Skills!'));
        ask('Skills?');
        await flush();

        expect(streamChat).toHaveBeenLastCalledWith(expect.objectContaining({
            question: 'Skills?',
            history: [
                { role: 'user', content: 'Hi' },
                { role: 'assistant', content: 'Hello!' },
            ],
        }));
        expect(log().textContent).not.toContain('Lost question');
    });

    it('restores finished turns after a reload and clears them on New conversation', async () => {
        streamChat.mockImplementationOnce(answers('Hello!'));
        renderWidget();
        open();
        ask('Hi');
        await flush();
        streamChat.mockImplementationOnce(fails(new Error('Network Error')));
        ask('Failed one');
        await flush();
        cleanup();

        // Simulated reload: a fresh mount reads sessionStorage.
        renderWidget();
        open();
        expect(log().textContent).toContain('Hello!');
        expect(log().textContent).not.toContain('Failed one');
        expect(screen.queryByRole('button', { name: 'What are the core skills?' })).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'Start a new conversation' }));

        expect(log().textContent).not.toContain('Hello!');
        expect(screen.getByRole('button', { name: 'What are the core skills?' })).toBeTruthy();
        expect(document.activeElement).toBe(screen.getByLabelText('Your question'));
        expect(sessionStorage.getItem('chat:v1')).toBeNull();
    });

    it('works when sessionStorage throws', async () => {
        const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
            throw new Error('blocked');
        });
        const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
            throw new Error('blocked');
        });
        try {
            streamChat.mockImplementationOnce(answers('Still works.'));
            renderWidget();
            open();
            ask('Hi');
            await flush();
            expect(log().textContent).toContain('Still works.');
        } finally {
            getItem.mockRestore();
            setItem.mockRestore();
        }
    });

    it('disables New conversation while a reply is streaming', async () => {
        controlledStream();
        renderWidget();
        open();
        ask('Hi');
        await flush();
        expect(screen.getByRole('button', { name: 'Start a new conversation' }).disabled).toBe(true);
    });

    it('does not pull the view down after the visitor scrolls up', async () => {
        const control = controlledStream();
        renderWidget();
        open();
        ask('Hi');
        await flush();

        const el = log();
        let top = 0;
        Object.defineProperty(el, 'scrollHeight', { configurable: true, get: () => 1000 });
        Object.defineProperty(el, 'clientHeight', { configurable: true, get: () => 300 });
        Object.defineProperty(el, 'scrollTop', { configurable: true, get: () => top, set: (v) => { top = v; } });
        fireEvent.scroll(el);

        control().delta('More text');
        await frame();
        expect(top).toBe(0);

        fireEvent.click(screen.getByRole('button', { name: 'Jump to latest' }));
        expect(top).toBe(1000);
        expect(screen.queryByRole('button', { name: 'Jump to latest' })).toBeNull();
    });
});
