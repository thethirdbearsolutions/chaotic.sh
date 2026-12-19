/**
 * The Issues filters syncFiltersToUrl() (issues-filter.js) writes to the
 * address, bar ?project=. One list for the router, which keeps them on the
 * way to Issues, and for issues-filter.js, which reads them, so the two
 * cannot drift (CHT-2160). No imports: the router loads this.
 */
export const ISSUES_FILTER_PARAMS = Object.freeze(['status', 'priority', 'label', 'exclude_label', 'assignee', 'sprint', 'issue_type', 'groupBy', 'sort']);
