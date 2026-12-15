import { describe, it, expect } from 'vitest';
import { projectFitsTeam } from './project-team.js';

// CHT-1976: a project filter is sent beside a team only when the loaded
// project list places it in that team.
describe('projectFitsTeam', () => {
  const projects = [
    { id: 'eng', team_id: 'acme' },
    { id: 'ops', team_id: 'acme' },
  ];

  it('accepts no project', () => {
    expect(projectFitsTeam(projects, null, 'other')).toBe(true);
  });

  it("accepts a project of the team", () => {
    expect(projectFitsTeam(projects, 'eng', 'acme')).toBe(true);
  });

  it('refuses a project the list places in another team (mid switch)', () => {
    expect(projectFitsTeam(projects, 'eng', 'other')).toBe(false);
  });

  it('refuses a project the loaded list does not have', () => {
    expect(projectFitsTeam(projects, 'app', 'acme')).toBe(false);
  });

  it('does not block when no list is loaded', () => {
    expect(projectFitsTeam([], 'eng', 'acme')).toBe(true);
    expect(projectFitsTeam(undefined, 'eng', 'acme')).toBe(true);
  });

  it('accepts a listed project without a team_id', () => {
    expect(projectFitsTeam([{ id: 'eng' }], 'eng', 'acme')).toBe(true);
  });
});
