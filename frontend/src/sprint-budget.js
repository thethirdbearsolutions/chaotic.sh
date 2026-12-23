/**
 * Sprint budget facts shared by the Dashboard, the Sprints page and the
 * issue list's budget bar
 * (CHT-2035).
 */

/**
 * Budget facts for one sprint. Whether it is over, by how much and what
 * is left are the server's to say (CHT-2510). A null budget is unlimited;
 * 0 is a real budget.
 */
export function describeSprintBudget(sprint) {
    const spent = sprint.points_spent || 0;
    const hasBudget = sprint.budget !== null && sprint.budget !== undefined;
    const budget = hasBudget ? sprint.budget : null;
    const overBudget = !!sprint.in_arrears;
    const overBy = sprint.arrears_by || 0;
    const left = sprint.points_remaining ?? null;
    const fill = hasBudget ? (budget > 0 ? Math.min(100, (spent / budget) * 100) : (spent > 0 ? 100 : 0)) : null;
    const pct = hasBudget ? Math.round(fill) : null;
    const state = sprint.limbo ? 'limbo' : overBudget ? 'arrears' : (hasBudget && pct >= 80) ? 'near' : '';
    return { spent, budget, hasBudget, overBudget, overBy, left, fill, pct, state };
}
