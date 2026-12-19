/**
 * The shared Issues filter key list (CHT-2160, PR #705 M1).
 */
import { describe, it, expect } from 'vitest';
import { ISSUES_FILTER_PARAMS } from './issue-filter-keys.js';

describe('ISSUES_FILTER_PARAMS', () => {
    it('lists every filter syncFiltersToUrl writes, and not the project', () => {
        expect([...ISSUES_FILTER_PARAMS].sort()).toEqual(
            ['assignee', 'exclude_label', 'groupBy', 'issue_type', 'label', 'priority', 'sort', 'sprint', 'status'].sort());
        expect(ISSUES_FILTER_PARAMS).not.toContain('project');
        expect(Object.isFrozen(ISSUES_FILTER_PARAMS)).toBe(true);
    });
});
