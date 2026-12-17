/**
 * Sprint budget facts shared by the Dashboard and the Sprints page
 * (CHT-2035).
 */

/**
 * Budget facts for one sprint. A null budget is unlimited; 0 is a real
 * budget (any spend is arrears), matching Sprint.in_arrears on the server.
 */
export function describeSprintBudget(sprint) {
    const spent = sprint.points_spent || 0;
    const hasBudget = sprint.budget !== null && sprint.budget !== undefined;
    const budget = hasBudget ? sprint.budget : null;
    const overBudget = hasBudget && spent > budget;
    const pct = hasBudget ? (budget > 0 ? Math.min(100, Math.round((spent / budget) * 100)) : (spent > 0 ? 100 : 0)) : null;
    const state = sprint.limbo ? 'limbo' : overBudget ? 'arrears' : (hasBudget && pct >= 80) ? 'near' : '';
    return { spent, budget, hasBudget, overBudget, pct, state };
}
