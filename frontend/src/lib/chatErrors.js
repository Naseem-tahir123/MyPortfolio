import { QUESTION_MAX_LENGTH } from './chatLimits';

export const TIMEOUT_MESSAGE = 'The assistant took too long to answer. Please try again.';

/** True when the request was cancelled on purpose (Stop button, unmount), not a failure. */
export const isAbortError = (err) => err?.name === 'AbortError' || err?.name === 'CanceledError';

/** Turn a failed chat request (streamChat or axios error) into a short, user-facing message. */
export const chatErrorMessage = (err) => {
    if (err?.code === 'timeout' || err?.code === 'ECONNABORTED') return TIMEOUT_MESSAGE;
    const status = err?.response?.status;
    if (status === 429) {
        const seconds = Number(err.response.headers?.['retry-after']);
        if (Number.isFinite(seconds) && seconds > 0) {
            const minutes = Math.ceil(seconds / 60);
            const wait = minutes >= 60
                ? `about ${Math.ceil(minutes / 60)} hour${minutes > 60 ? 's' : ''}`
                : `${minutes} minute${minutes === 1 ? '' : 's'}`;
            return `You've reached the chat limit. Please try again in ${wait}.`;
        }
        return "You've reached the chat limit. Please try again later.";
    }
    if (status === 422) {
        return `That message could not be sent. Keep it under ${QUESTION_MAX_LENGTH} characters and try again.`;
    }
    if (!err?.response) return "Couldn't reach the assistant. Check your connection and try again.";
    return 'The assistant could not answer right now. Please try again in a moment.';
};
