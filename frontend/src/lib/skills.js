/** Grouping key: "AI/ML", "AI / ML" and "ai ml" are the same category. */
export const categoryKey = (category) =>
    String(category ?? '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '');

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
        const label = skill.category?.trim() || 'Other';
        const key = categoryKey(label) || 'other';
        // The first-seen spelling (lowest sort_order) is the one displayed.
        if (!acc.has(key)) acc.set(key, { category: label, skills: [] });
        acc.get(key).skills.push(skill);
        return acc;
    }, new Map());
    // Input was pre-sorted, so Map insertion order is already "lowest sort_order first".
    return [...groups.values()];
};
