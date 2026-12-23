/** Tests only: a sprint as the server sends it, with what it says of the
 * budget (CHT-2510) filled in for the budget and points given. */
export function served(sprint) {
    const left = sprint.budget == null ? null : sprint.budget - (sprint.points_spent || 0);
    const over = left !== null && left < 0;
    return { in_arrears: over, arrears_by: over ? -left : 0, points_remaining: left, ...sprint };
}
