/**
 * Incremental Server-Sent Events parser for streams read with fetch.
 *
 * Feed decoded text with `push(chunk)` as it arrives; chunks may split lines
 * or hold several events. `onEvent({ event, data })` runs once per complete
 * event. Comment lines (`: ping`) are ignored. Call `end()` when the stream
 * closes to dispatch a final event that had no trailing blank line.
 */
export const createSSEParser = (onEvent) => {
    let buffer = '';
    let event = '';
    let data = [];

    const dispatch = () => {
        if (data.length) onEvent({ event: event || 'message', data: data.join('\n') });
        event = '';
        data = [];
    };

    const handleLine = (line) => {
        if (line === '') return dispatch();
        if (line.startsWith(':')) return undefined;
        const colon = line.indexOf(':');
        const field = colon === -1 ? line : line.slice(0, colon);
        let value = colon === -1 ? '' : line.slice(colon + 1);
        if (value.startsWith(' ')) value = value.slice(1);
        if (field === 'event') event = value;
        else if (field === 'data') data.push(value);
        return undefined;
    };

    return {
        push(chunk) {
            buffer += chunk;
            // A trailing \r may be the first half of \r\n; wait for the next chunk.
            const end = buffer.endsWith('\r') ? buffer.length - 1 : buffer.length;
            const lines = buffer.slice(0, end).split(/\r\n|\r|\n/);
            buffer = lines.pop() + buffer.slice(end);
            lines.forEach(handleLine);
        },
        end() {
            if (buffer) handleLine(buffer.replace(/\r$/, ''));
            buffer = '';
            dispatch();
        },
    };
};
