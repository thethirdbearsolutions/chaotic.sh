/**
 * Whether a project filter may be sent beside a team (CHT-1976).
 *
 * The server answers a project of another team with 404 on the document
 * list and the activity and comment feeds. During a team switch the
 * current team changes before the project list and the current project
 * follow it, so a load in that window would pair the new team with the
 * old project and paint "Project not found".
 *
 * The list is trusted only for the team it was loaded for (`listTeamId`):
 * an empty list loaded for this team is a team with no projects, while
 * any list loaded for another team says nothing about this one.
 *
 * @param {string|null} projectId - the project filter, null for all
 * @param {string} teamId - the team the request is for
 * @param {{projects: Array<{id: string}>, teamId: (string|null), failedTeamId: (string|null)}} list
 *   - projects.js projectListState()
 * @returns {'ok'|'wait'|'missing'|'failed'} `ok`: send it. `wait`: the
 *   project list for this team is still loading; the load that follows
 *   it paints. `missing`: the list is this team's and the project is not
 *   in it. `failed`: this team's project list could not be loaded, so
 *   nothing follows until a retry.
 */
export function projectFilterState(projectId, teamId, list) {
  if (!projectId) return 'ok';
  if (list?.teamId === teamId) {
    return (list.projects || []).some(p => p.id === projectId) ? 'ok' : 'missing';
  }
  if (list?.failedTeamId === teamId) return 'failed';
  return 'wait';
}
