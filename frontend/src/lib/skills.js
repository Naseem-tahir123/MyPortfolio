const byOrder = (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || (a.id ?? 0) - (b.id ?? 0);

/**
 * Group skills by category. Skills in a group are sorted by sort_order (then id);
 * groups are sorted by their lowest sort_order, so the admin controls category
 * order through skill order. Input order does not matter.
 *
 * @returns {{ category: string, skills: object[] }[]}
 */
export const groupSkills = (skills = []) => {
    const groups = [...skills].sort(byOrder).reduce((acc, skill) => {
        const category = skill.category?.trim() || 'Other';
        if (!acc.has(category)) acc.set(category, []);
        acc.get(category).push(skill);
        return acc;
    }, new Map());
    // Input was pre-sorted, so Map insertion order is already "lowest sort_order first".
    return [...groups].map(([category, items]) => ({ category, skills: items }));
};
