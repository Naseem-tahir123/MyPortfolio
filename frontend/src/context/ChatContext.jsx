import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';

const ChatContext = createContext(null);

/**
 * Open/close state for the chat widget, shared so any button (the floating
 * toggle, the hero CTA) can open it. `openChat` remembers the element that
 * had focus so the widget can hand focus back when it closes.
 */
export const ChatProvider = ({ children }) => {
    const [isOpen, setIsOpen] = useState(false);
    const returnFocusRef = useRef(null);

    const openChat = useCallback((trigger) => {
        const el = trigger instanceof HTMLElement ? trigger : document.activeElement;
        returnFocusRef.current = el instanceof HTMLElement && el !== document.body ? el : null;
        setIsOpen(true);
    }, []);

    const closeChat = useCallback(() => setIsOpen(false), []);

    const value = useMemo(
        () => ({ isOpen, openChat, closeChat, returnFocusRef }),
        [isOpen, openChat, closeChat],
    );
    return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
};

export const useChat = () => {
    const ctx = useContext(ChatContext);
    if (!ctx) throw new Error('useChat must be used inside <ChatProvider>');
    return ctx;
};
