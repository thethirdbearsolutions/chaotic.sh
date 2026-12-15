import { describe, it, expect } from 'vitest';
import { projectFilterState } from './project-team.js';

// CHT-1976: a project filter is sent beside a team only when the loaded
// project list is that team's and has the project.
describe('projectFilterState', () => {
  const acme = { projects: [{ id: 'eng' }, { id: 'ops' }], teamId: 'acme', failedTeamId: null };

  it('sends no project whatever the list', () => {
    expect(projectFilterState(null, 'other', acme)).toBe('ok');
    expect(projectFilterState(null, 'other', null)).toBe('ok');
  });

  it("sends a project of the team's own list", () => {
    expect(projectFilterState('eng', 'acme', acme)).toBe('ok');
  });

  it("waits while the list is another team's (mid switch)", () => {
    expect(projectFilterState('eng', 'other', acme)).toBe('wait');
  });

  it('waits before any list is loaded', () => {
    expect(projectFilterState('eng', 'acme', { projects: [], teamId: null, failedTeamId: null })).toBe('wait');
  });

  // Review finding 1: an empty list was taken as "not loaded" and the
  // stale project sent. Loaded for this team, it is a team with none.
  it("does not send a project an empty list of this team's lacks", () => {
    expect(projectFilterState('eng', 'empty', { projects: [], teamId: 'empty', failedTeamId: null })).toBe('missing');
  });

  it("does not send a project the team's list lacks", () => {
    expect(projectFilterState('app', 'acme', acme)).toBe('missing');
  });

  it("reports a failed load of this team's list", () => {
    expect(projectFilterState('eng', 'other', { projects: [], teamId: null, failedTeamId: 'other' })).toBe('failed');
  });
});
