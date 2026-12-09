import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Bot, X, Send, Sparkles, Loader2, RotateCcw, Square, ArrowDown, MessageSquarePlus } from 'lucide-react';
import { streamChat } from '../services/chatApi';
import { useProfile } from '../services/queries';
import { useChat } from '../context/ChatContext';
import { chatErrorMessage, isAbortError } from '../lib/chatErrors';
import { HISTORY_MAX_ITEMS, QUESTION_MAX_LENGTH, STORED_MESSAGES_MAX } from '../lib/chatLimits';
import { renderChatText } from '../lib/renderChatText';

// Auto-scroll follows new text only while the log is this close to the bottom.
const STICK_THRESHOLD_PX = 48;

const firstName = (name) => name?.trim().split(/\s+/)[0] || '';

let idCounter = 0;
const newId = () => `m${Date.now().toString(36)}-${(idCounter++).toString(36)}`;

const nextFrame = (cb) =>
    typeof window.requestAnimationFrame === 'function' ? window.requestAnimationFrame(cb) : window.setTimeout(cb, 16);
const cancelFrame = (handle) =>
    typeof window.cancelAnimationFrame === 'function' ? window.cancelAnimationFrame(handle) : window.clearTimeout(handle);

const caret = (
    <span
        key="caret"
        aria-hidden="true"
        className="ml-0.5 inline-block h-3.5 w-1.5 translate-y-0.5 bg-accent animate-pulse motion-reduce:animate-none"
    />
);

const isAnswered =(msg) => msg?.role === 'assistant' && (msg.status === 'done' || (msg.status === 'stopped' && msg.content.trim()));

/**
 * The conversation without the failed or unanswered turns: each user message
 * followed by a finished (or stopped, non-empty) assistant reply. This is what
 * goes back as history, so the model never sees two user turns in a row.
 */
const completedTurns = (messages) => {
    const out = [];
    for (let i = 0; i < messages.length; i += 1) {
        const msg = messages[i];
        if (msg.role === 'user' && isAnswered(messages[i + 1])) {
            out.push(msg, messages[i + 1]);
            i += 1;
        }
    }
    return out;
};

const toHistory = (messages) => messages.slice(-HISTORY_MAX_ITEMS).map(({ role, content }) => ({ role, content }));

// Per-tab storage only: never shared or sent anywhere. Every access is guarded,
// because storage can be blocked or throw (private windows, disabled site data).
const STORAGE_KEY = 'chat:v1';

function loadMessages() {
    try {
        const parsed = JSON.parse(window.sessionStorage.getItem(STORAGE_KEY) || '[]');
        if (!Array.isArray(parsed)) return [];
        const valid = parsed
            .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
            .map(({ role, content, status }) => ({ id: newId(), role, content, status: status === 'stopped' ? 'stopped' : 'done' }));
        return completedTurns(valid).slice(-STORED_MESSAGES_MAX);
    } catch {
        return [];
    }
}

function saveMessages(messages) {
    try {
        if (messages.length) {
            const stored = messages.map(({ role, content, status }) => ({ role, content, status }));
            window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
        } else {
            window.sessionStorage.removeItem(STORAGE_KEY);
        }
    } catch {
        // Storage unavailable: the conversation simply won't survive a reload.
    }
}

const upsertAssistant =(messages, id, fields) =>
    messages.some((m) => m.id === id)
        ? messages.map((m) => (m.id === id ? { ...m, ...fields } : m))
        : [...messages, { id, role: 'assistant', ...fields }];

const ChatWidget = () => {
    const { isOpen, openChat, closeChat, returnFocusRef } = useChat();
    const { data: profile } = useProfile();
    const name = firstName(profile?.name);

    const [input, setInput] = useState('');
    // After scrolling past the hero, the launcher shrinks to an icon so it covers less content.
    const [compact, setCompact] = useState(false);
    // idle → waiting (request sent, nothing streamed yet) → streaming → idle.
    const [phase, setPhase] = useState('idle');
    // [{ id, role, content, status }]; assistant status is streaming | done | stopped | error.
    const [messages, setMessages] = useState(loadMessages);
    // { message, question, base } for the last failed send; retry resends question with base as history.
    const [error, setError] = useState(null);
    // Read once by screen readers when a reply finishes (or fails); streamed chunks are not announced.
    const [announcement, setAnnouncement] = useState('');
    const [atBottom, setAtBottom] = useState(true);

    const titleId = useId();
    const inputId = useId();
    const inputRef = useRef(null);
    const toggleRef = useRef(null);
    const logRef = useRef(null);
    const stickRef = useRef(true);
    const wasOpen = useRef(false);
    const controllerRef = useRef(null);
    const frameRef = useRef(0);

    const busy = phase !== 'idle';

    // Focus moves into the dialog on open and back to the trigger on close.
    useEffect(() => {
        if (isOpen) {
            inputRef.current?.focus();
            stickRef.current = true;
            setAtBottom(true);
        } else if (wasOpen.current) {
            const target = returnFocusRef.current;
            (target?.isConnected ? target : toggleRef.current)?.focus();
        }
        wasOpen.current = isOpen;
    }, [isOpen, returnFocusRef]);

    const scrollToBottom = useCallback(() => {
        const log = logRef.current;
        if (log) log.scrollTop = log.scrollHeight;
    }, []);

    useEffect(() => {
        if (isOpen && stickRef.current) scrollToBottom();
    }, [messages, phase, error, isOpen, scrollToBottom]);

    const handleLogScroll = () => {
        const log = logRef.current;
        if (!log) return;
        const near = log.scrollHeight - log.scrollTop - log.clientHeight <= STICK_THRESHOLD_PX;
        stickRef.current = near;
        setAtBottom(near);
    };

    const jumpToLatest = () => {
        stickRef.current = true;
        setAtBottom(true);
        scrollToBottom();
    };

    // Keep finished turns for this tab, so a reload restores the conversation.
    useEffect(() => {
        if (phase === 'idle') saveMessages(completedTurns(messages).slice(-STORED_MESSAGES_MAX));
    }, [messages, phase]);

    // Abort a running stream and drop a pending frame when the widget unmounts.
    useEffect(() => () => {
        controllerRef.current?.abort();
        cancelFrame(frameRef.current);
    }, []);

    const run = async (question, base) => {
        const userMsg = { id: newId(), role: 'user', content: question, status: 'done' };
        const replyId = newId();
        const controller = new AbortController();
        controllerRef.current = controller;
        stickRef.current = true;
        setAtBottom(true);
        setMessages([...base, userMsg]);
        setError(null);
        setAnnouncement('');
        setPhase('waiting');

        // Chunks collect here and reach state at most once per animation frame.
        let text = '';
        const flush = () => {
            frameRef.current = 0;
            const current = text;
            setMessages((prev) => upsertAssistant(prev, replyId, { content: current, status: 'streaming' }));
            // Swap "Thinking…" for the streaming bubble in the same render.
            setPhase('streaming');
        };
        const stopFrames = () => {
            cancelFrame(frameRef.current);
            frameRef.current = 0;
        };

        try {
            const result = await streamChat({
                question,
                history: toHistory(base),
                signal: controller.signal,
                onDelta: (chunk) => {
                    text += chunk;
                    if (!frameRef.current) frameRef.current = nextFrame(flush);
                },
            });
            stopFrames();
            setMessages((prev) => upsertAssistant(prev, replyId, { content: result.answer, status: 'done' }));
            setAnnouncement(`Assistant replied: ${result.answer}`);
        } catch (err) {
            stopFrames();
            if (isAbortError(err)) {
                if (text.trim()) {
                    setMessages((prev) => upsertAssistant(prev, replyId, { content: text, status: 'stopped' }));
                    setAnnouncement('Stopped.');
                } else {
                    // Nothing came back: drop the question too, and give it back to the input.
                    setMessages((prev) => prev.filter((m) => m.id !== userMsg.id && m.id !== replyId));
                    setInput((current) => current || question);
                }
            } else {
                const message = chatErrorMessage(err);
                if (text.trim()) {
                    setMessages((prev) => upsertAssistant(prev, replyId, { content: text, status: 'error' }));
                }
                setError({ message, question, base });
                setAnnouncement(message);
            }
        } finally {
            if (controllerRef.current === controller) controllerRef.current = null;
            setPhase('idle');
        }
    };

    const handleSend = (value) => {
        const question = (value ?? input).trim();
        if (!question || busy) return;
        setInput('');
        // A failed or unanswered turn is dropped, so history never has two user turns in a row.
        run(question, completedTurns(messages));
        inputRef.current?.focus();
    };

    const handleRetry = () => {
        if (!error || busy) return;
        // Resend with the history from before the failed question; any partial reply is dropped.
        run(error.question, error.base);
        inputRef.current?.focus();
    };

    const handleStop = () => {
        controllerRef.current?.abort();
        inputRef.current?.focus();
    };

    const handleNewConversation = () => {
        if (busy) return;
        setMessages([]);
        setError(null);
        setAnnouncement('');
        setInput('');
        inputRef.current?.focus();
    };

    const handleKeyDown = (e) => {
        if (e.key === 'Escape') {
            e.stopPropagation();
            closeChat();
        }
    };

    useEffect(() => {
        const onScroll = () => setCompact(window.scrollY > 400);
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
    }, []);

    const suggestions = [
        name ? `What has ${name} built?` : 'What projects are featured?',
        'What are the core skills?',
        name ? `Why hire ${name}?` : 'Why hire this engineer?',
    ];
    const greeting = name
        ? `Hi! I'm ${name}'s AI assistant. Ask me about projects, skills or experience.`
        : "Hi! I'm this portfolio's AI assistant. Ask me about projects, skills or experience.";
    const remaining = QUESTION_MAX_LENGTH - input.length;

    return (
        <div className="fixed bottom-4 right-4 z-50 sm:bottom-6 sm:right-6">
            {/* Stays mounted (hidden while open) so focus can return to the same node. */}
            <button
                ref={toggleRef}
                type="button"
                hidden={isOpen}
                onClick={(e) => openChat(e.currentTarget)}
                className={`group relative flex items-center rounded-full bg-accent py-3 font-bold text-on-accent transition-all duration-(--duration-base) ease-standard hover:scale-105 hover:bg-accent/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${compact ? 'gap-0 px-3.5 hover:gap-2 hover:px-5 focus-visible:gap-2 focus-visible:px-5' : 'gap-2 px-5'}`}
            >
                <Bot size={22} aria-hidden="true" />
                <span
                    className={
                        compact
                            ? 'max-w-0 overflow-hidden whitespace-nowrap opacity-0 transition-all duration-(--duration-base) ease-standard group-hover:max-w-40 group-hover:opacity-100 group-focus-visible:max-w-40 group-focus-visible:opacity-100'
                            : ''
                    }
                >
                    Chat with AI
                </span>
                <span className={compact ? 'absolute right-2 top-2 flex h-2 w-2 group-hover:static group-focus-visible:static' : 'relative flex h-2 w-2'} aria-hidden="true">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-bg opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-bg"></span>
                </span>
            </button>

            {/* Announces each finished reply once; lives outside the log so streamed chunks stay silent. */}
            <p role="status" className="sr-only">{announcement}</p>

            {isOpen && (
                // Non-modal on purpose: the page stays usable and Tab moves on past the dialog.
                // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Escape-to-close handler only
                <div
                    role="dialog"
                    aria-labelledby={titleId}
                    onKeyDown={handleKeyDown}
                    className="w-[calc(100vw-2rem)] max-w-[400px] h-[min(520px,calc(100svh-2rem))] supports-[height:100dvh]:h-[min(520px,calc(100dvh-2rem))] bg-surface border border-line rounded-2xl shadow-2xl flex flex-col overflow-hidden"
                >
                    {/* Header */}
                    <div className="bg-bg/80 px-4 py-3 border-b border-line flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <div className="p-1.5 rounded-lg bg-accent/10 text-accent border border-accent/20" aria-hidden="true">
                                <Sparkles size={18} />
                            </div>
                            <div>
                                <h2 id={titleId} className="text-sm font-bold text-text leading-tight">
                                    {name ? `${name}'s AI assistant` : 'AI assistant'}
                                </h2>
                                <p className="text-xs text-accent flex items-center gap-1">
                                    <span className="w-1.5 h-1.5 rounded-full bg-accent inline-block" aria-hidden="true"></span>
                                    Answers from this site's profile and projects
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-1">
                            {(messages.length > 0 || error) && (
                                <button
                                    type="button"
                                    onClick={handleNewConversation}
                                    disabled={busy}
                                    aria-label="Start a new conversation"
                                    title="New conversation"
                                    className="text-muted hover:text-text p-1 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    <MessageSquarePlus size={18} aria-hidden="true" />
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={closeChat}
                                aria-label="Close chat"
                                className="text-muted hover:text-text p-1 rounded-md transition-colors"
                            >
                                <X size={18} aria-hidden="true" />
                            </button>
                        </div>
                    </div>

                    {/* Messages. aria-live is off: the status node above announces finished replies. */}
                    <div className="relative flex-1 min-h-0">
                        <div
                            ref={logRef}
                            role="log"
                            aria-live="off"
                            aria-label="Conversation"
                            onScroll={handleLogScroll}
                            className="h-full overflow-y-auto p-4 space-y-3"
                        >
                            {[{ id: 'greeting', role: 'assistant', content: greeting, status: 'done' }, ...messages].map((msg) => (
                                <div
                                    key={msg.id}
                                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                                >
                                    <div className="max-w-[85%]">
                                        {msg.role === 'user' ? (
                                            <p className="text-sm p-3 rounded-xl leading-relaxed whitespace-pre-line bg-accent text-on-accent font-medium rounded-br-none">
                                                <span className="sr-only">You: </span>
                                                {msg.content}
                                            </p>
                                        ) : (
                                            <div
                                                aria-busy={msg.status === 'streaming' || undefined}
                                                className="text-sm p-3 rounded-xl leading-relaxed space-y-2 bg-bg/90 text-text border border-line rounded-bl-none shadow-sm"
                                            >
                                                <span className="sr-only">Assistant: </span>
                                                {renderChatText(msg.content, { trailing: msg.status === 'streaming' ? caret : null })}
                                            </div>
                                        )}
                                        {msg.status === 'stopped' && (
                                            <p className="mt-1 text-xs text-muted">Stopped</p>
                                        )}
                                    </div>
                                </div>
                            ))}

                            {phase === 'waiting' && (
                                <div className="flex justify-start">
                                    <p className="bg-bg/90 text-muted p-3 rounded-xl border border-line flex items-center gap-2 text-xs">
                                        <Loader2 size={14} className="animate-spin text-accent" aria-hidden="true" />
                                        <span>Thinking…</span>
                                    </p>
                                </div>
                            )}

                            {error && !busy && (
                                <div className="flex justify-start">
                                    <div className="max-w-[85%] p-3 rounded-xl border border-line bg-bg/90 text-sm text-text">
                                        <p>{error.message}</p>
                                        <button
                                            type="button"
                                            onClick={handleRetry}
                                            className="mt-2 inline-flex items-center gap-1.5 text-accent font-medium hover:underline"
                                        >
                                            <RotateCcw size={14} aria-hidden="true" />
                                            Try again
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>

                        {!atBottom && (
                            <button
                                type="button"
                                onClick={jumpToLatest}
                                className="absolute bottom-2 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 rounded-full border border-line bg-surface px-3 py-1 text-xs text-text shadow-md hover:border-accent/40"
                            >
                                <ArrowDown size={14} aria-hidden="true" />
                                Jump to latest
                            </button>
                        )}
                    </div>

                    {messages.length === 0 && !busy && (
                        <div className="px-3 py-1.5 bg-bg/40 flex flex-wrap gap-1.5 border-t border-line">
                            {suggestions.map((suggestion) => (
                                <button
                                    key={suggestion}
                                    type="button"
                                    onClick={() => handleSend(suggestion)}
                                    className="text-xs bg-surface hover:border-accent/40 border border-line text-text px-2.5 py-1 rounded-full transition-colors"
                                >
                                    {suggestion}
                                </button>
                            ))}
                        </div>
                    )}

                    <form
                        onSubmit={(e) => { e.preventDefault(); handleSend(); }}
                        className="p-3 bg-bg/80 border-t border-line"
                    >
                        <div className="flex items-baseline justify-between">
                            <label htmlFor={inputId} className="text-xs font-medium text-muted">
                                Your question
                            </label>
                            {remaining <= 100 && (
                                <span className="text-xs text-muted" aria-live="polite">
                                    {remaining} characters left
                                </span>
                            )}
                        </div>
                        <div className="mt-1 flex items-center gap-2">
                            <input
                                ref={inputRef}
                                id={inputId}
                                type="text"
                                value={input}
                                maxLength={QUESTION_MAX_LENGTH}
                                autoComplete="off"
                                onChange={(e) => setInput(e.target.value)}
                                placeholder="Ask about projects or experience…"
                                className="flex-1 bg-surface border border-line rounded-lg px-3 py-2 text-base sm:text-sm text-text placeholder:text-muted focus:outline-none focus:border-accent"
                            />
                            {busy ? (
                                <button
                                    type="button"
                                    onClick={handleStop}
                                    aria-label="Stop generating"
                                    className="p-2 bg-surface text-text border border-line rounded-lg hover:border-accent/40 transition-colors"
                                >
                                    <Square size={16} aria-hidden="true" />
                                </button>
                            ) : (
                                <button
                                    type="submit"
                                    aria-label="Send message"
                                    disabled={!input.trim()}
                                    className="p-2 bg-accent text-on-accent rounded-lg hover:bg-accent/85 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                                >
                                    <Send size={16} aria-hidden="true" />
                                </button>
                            )}
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
};

export default ChatWidget;
