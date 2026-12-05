/**
 * Swap `items[index]` with its neighbour (`direction` -1 = up, +1 = down).
 * Returns a new array, or null when the move would leave the list.
 */
export const moveItem = (items, index, direction) => {
    const target = index + direction;
    if (index < 0 || index >= items.length || target < 0 || target >= items.length) return null;
    const next = [...items];
    [next[index], next[target]] = [next[target], next[index]];
    return next;
};

/** Copy of `items` with sort_order = position, matching what the reorder endpoint stores. */
export const withSortOrder = (items) => items.map((item, index) => ({ ...item, sort_order: index }));
