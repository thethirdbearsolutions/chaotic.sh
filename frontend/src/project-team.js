/**
 * Whether a project filter may be sent beside a team (CHT-1976).
 *
 * The server answers a project of another team with 404 on the document
 * list and the activity and comment feeds. During a team switch the
 * current team changes before the project list and the current project
 * follow it, so a load in that window would pair the new team with the
 * old project (or the other way round) and paint "Project not found".
 *
 * True when there is no project, or when the loaded project list has it
 * in `teamId`. False when the list places it in another team, or when the
 * list (non-empty) does not have it at all. An empty list says nothing,
 * so it does not block the request.
 *
 * @param {Array<{id: string, team_id?: string}>} projects - the loaded project list
 * @param {string|null} projectId
 * @param {string} teamId
 * @returns {boolean}
 */
export function projectFitsTeam(projects, projectId, teamId) {
  if (!projectId) return true;
  const list = Array.isArray(projects) ? projects : [];
  if (list.length === 0) return true;
  const project = list.find(p => p.id === projectId);
  if (!project) return false;
  return !project.team_id || project.team_id === teamId;
}
