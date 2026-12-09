import { useEffect, useId, useRef, useState } from 'react';
import { Bot, X, Send, Sparkles, Loader2, RotateCcw } from 'lucide-react';
import { askAI } from '../services/api';
import { useProfile } from '../services/queries';
import { useChat } from '../context/ChatContext';
import { chatErrorMessage } from '../lib/chatErrors';

// Mirror the backend limits (app/schemas/chat.py).
const QUESTION_MAX_LENGTH = 1000;
const HISTORY_MAX_ITEMS = 10;

const firstName = (name) => name?.trim().split(/\s+/)[0] || '';

const ChatWidget = () => {
    const { isOpen, openChat, closeChat, returnFocusRef } = useChat();
    const { data: profile } = useProfile();
    const name = firstName(profile?.name);

    const [input, setInput] = useState('');
    // After scrolling past the hero, the launcher shrinks to an icon so it covers less content.
    const [compact, setCompact] = useState(false);
    const [loading, setLoading] = useState(false);
    // The conversation sent back as history. The greeting is not part of it.
    const [messages, setMessages] = useState([]);
    // { message, question } for the last failed send; question is resent on retry.
    const [error, setError] = useState(null);

    const titleId = useId();
    const inputId = useId();
    const inputRef = useRef(null);
    const toggleRef = useRef(null);
    const messagesEndRef = useRef(null);
    const wasOpen = useRef(false);

    // Focus moves into the dialog on open and back to the trigger on close.
    useEffect(() => {
        if (isOpen) {
            inputRef.current?.focus();
        } else if (wasOpen.current) {
            const target = returnFocusRef.current;
            (target?.isConnected ? target : toggleRef.current)?.focus();
        }
        wasOpen.current = isOpen;
    }, [isOpen, returnFocusRef]);

    useEffect(() => {
        if (isOpen) messagesEndRef.current?.scrollIntoView?.({ block: 'end' });
    }, [messages, loading, error, isOpen]);

    const send = async (question, prior) => {
        setError(null);
        setLoading(true);
        try {
            const history = prior.slice(-HISTORY_MAX_ITEMS).map(({ role, content }) => ({ role, content }));
            const data = await askAI(question, history);
            setMessages([...prior, { role: 'user', content: question }, { role: 'assistant', content: data.answer }]);
        } catch (err) {
            setError({ message: chatErrorMessage(err), question });
        } finally {
            setLoading(false);
        }
    };

    const handleSend = (text) => {
        const question = (text ?? input).trim();
        if (!question || loading) return;
        setInput('');
        // Show the question right away; it moves into history once answered.
        setMessages((prev) => [...prev, { role: 'user', content: question }]);
        send(question, messages);
        inputRef.current?.focus();
    };

    const handleRetry = () => {
        if (!error || loading) return;
        // The failed question is the last message; resend it with what came before.
        send(error.question, messages.slice(0, -1));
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

            {isOpen && (
                // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- dialog handles Escape/Tab for its focus trap
                <div
                    role="dialog"
                    aria-labelledby={titleId}
                    onKeyDown={handleKeyDown}
                    className="w-[calc(100vw-2rem)] max-w-[400px] h-[min(520px,calc(100svh-2rem))] bg-surface border border-line rounded-2xl shadow-2xl flex flex-col overflow-hidden"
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
                        <button
                            type="button"
                            onClick={closeChat}
                            aria-label="Close chat"
                            className="text-muted hover:text-text p-1 rounded-md transition-colors"
                        >
                            <X size={18} aria-hidden="true" />
                        </button>
                    </div>

                    {/* Messages: new replies, the loading state and errors are announced politely. */}
                    <div
                        role="log"
                        aria-live="polite"
                        aria-relevant="additions text"
                        aria-busy={loading || undefined}
                        aria-label="Conversation"
                        className="flex-1 overflow-y-auto p-4 space-y-3"
                    >
                        {[{ role: 'assistant', content: greeting }, ...messages].map((msg, index) => (
                            <div
                                key={index}
                                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                            >
                                <p
                                    className={`max-w-[85%] text-xs md:text-sm p-3 rounded-xl leading-relaxed whitespace-pre-line ${msg.role === 'user'
                                        ? 'bg-accent text-on-accent font-medium rounded-br-none'
                                        : 'bg-bg/90 text-text border border-line rounded-bl-none shadow-sm'
                                        }`}
                                >
                                    <span className="sr-only">{msg.role === 'user' ? 'You: ' : 'Assistant: '}</span>
                                    {msg.content}
                                </p>
                            </div>
                        ))}

                        {loading && (
                            <div className="flex justify-start">
                                <p className="bg-bg/90 text-muted p-3 rounded-xl border border-line flex items-center gap-2 text-xs">
                                    <Loader2 size={14} className="animate-spin text-accent" aria-hidden="true" />
                                    <span>Thinking…</span>
                                </p>
                            </div>
                        )}

                        {error && !loading && (
                            <div className="flex justify-start">
                                <div className="max-w-[85%] p-3 rounded-xl border border-line bg-bg/90 text-xs md:text-sm text-text">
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
                        <div ref={messagesEndRef} />
                    </div>

                    {messages.length === 0 && !loading && (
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
                                className="flex-1 bg-surface border border-line rounded-lg px-3 py-2 text-xs text-text placeholder:text-muted focus:outline-none focus:border-accent"
                            />
                            <button
                                type="submit"
                                aria-label="Send message"
                                disabled={loading || !input.trim()}
                                className="p-2 bg-accent text-on-accent rounded-lg hover:bg-accent/85 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                                <Send size={16} aria-hidden="true" />
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
};

export default ChatWidget;
