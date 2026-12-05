import { useEffect, useId, useRef } from 'react';
import { Button, cx } from '../../components/ui';

/**
 * Modal confirmation built on the native <dialog>. showModal() makes the rest of the
 * page inert, so focus stays inside the dialog; Escape cancels. On close, focus goes
 * back to the element that was focused before it opened, or to `returnFocusTo()`
 * when that element is gone (e.g. the row that was just deleted).
 */
const ConfirmDialog = ({
    open,
    title,
    message,
    confirmLabel = 'Delete',
    cancelLabel = 'Cancel',
    destructive = true,
    busy = false,
    onConfirm,
    onCancel,
    returnFocusTo,
}) => {
    const dialogRef = useRef(null);
    const cancelRef = useRef(null);
    const openerRef = useRef(null);
    const returnFocusRef = useRef(returnFocusTo);
    returnFocusRef.current = returnFocusTo;
    const titleId = useId();
    const messageId = useId();

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;
        if (open && !dialog.open) {
            openerRef.current = document.activeElement;
            if (typeof dialog.showModal === 'function') dialog.showModal();
            else dialog.setAttribute('open', '');
            // Safe default for a destructive action: start on Cancel.
            cancelRef.current?.focus();
        } else if (!open && dialog.open) {
            if (typeof dialog.close === 'function') dialog.close();
            else dialog.removeAttribute('open');
            const opener = openerRef.current;
            openerRef.current = null;
            if (opener && opener.isConnected && typeof opener.focus === 'function') opener.focus();
            else returnFocusRef.current?.()?.focus?.();
        }
    }, [open]);

    // Escape fires "cancel"; keep the dialog under React's control.
    const onNativeCancel = (event) => {
        event.preventDefault();
        if (!busy) onCancel?.();
    };

    return (
        <dialog
            ref={dialogRef}
            onCancel={onNativeCancel}
            aria-labelledby={titleId}
            aria-describedby={message ? messageId : undefined}
            className="m-auto w-[calc(100%-2rem)] max-w-md rounded-lg border border-line bg-surface p-6 text-text shadow-card backdrop:bg-black/50"
        >
            {open && (
                <>
                    <h2 id={titleId} className="font-display text-h3 font-semibold">
                        {title}
                    </h2>
                    {message && (
                        <p id={messageId} className="mt-2 text-muted">
                            {message}
                        </p>
                    )}
                    <div className="mt-6 flex flex-wrap justify-end gap-2">
                        <Button ref={cancelRef} variant="secondary" onClick={onCancel} disabled={busy}>
                            {cancelLabel}
                        </Button>
                        <Button
                            onClick={onConfirm}
                            disabled={busy}
                            className={cx(destructive && 'bg-danger text-white hover:bg-danger/85 dark:text-bg')}
                        >
                            {busy ? 'Working…' : confirmLabel}
                        </Button>
                    </div>
                </>
            )}
        </dialog>
    );
};

export default ConfirmDialog;
