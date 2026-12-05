/** Turn a failed /chat request (axios error) into a short, user-facing message. */
export const chatErrorMessage = (err) => {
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
    if (status === 422) return 'That message could not be sent. Keep it under 1000 characters and try again.';
    if (!err?.response) return "Couldn't reach the assistant. Check your connection and try again.";
    return 'The assistant could not answer right now. Please try again in a moment.';
};
