/**
 * API client for Chaotic backend
 */

import { getToken, setToken as persistToken } from './storage.js';
import { clearSnapshot } from './boot-cache.js';
import { ATTACHMENT_ID_RE } from './attachment-refs.js';
import { noteServerDate } from './server-clock.js';

const API_BASE = '/api';

export class ApiClient {
    constructor() {
        this.token = getToken();
    }

    setToken(token) {
        this.token = token;
        persistToken(token);
    }

    getToken() {
        return this.token;
    }

    async request(method, path, data = null, { headers: extraHeaders = null } = {}) {
        const headers = {
            'Content-Type': 'application/json',
            // The web app is always a human interacting in real time, so it is
            // always "interactive" for the CHT-1302 ritual/estimate exemption
            // (browsers have no TTY; the CLI derives this from isatty instead).
            // Without this, every web user would be gated like an agent.
            'X-Chaotic-Interactive': '1',
        };

        if (this.token) {
            headers['Authorization'] = `Bearer ${this.token}`;
        }
        if (extraHeaders) Object.assign(headers, extraHeaders);

        const options = {
            method,
            headers,
        };

        // A Blob goes as itself, not as JSON: a profile picture (CHT-1992).
        const isBlob = typeof Blob !== 'undefined' && data instanceof Blob;
        if (isBlob) headers['Content-Type'] = data.type || 'application/octet-stream';

        if (data && (method === 'POST' || method === 'PATCH' || method === 'PUT')) {
            options.body = isBlob ? data : JSON.stringify(data);
        }

        let response;
        try {
            response = await fetch(`${API_BASE}${path}`, options);
            noteServerDate(response.headers?.get?.('Date'));
        } catch (networkError) {
            // CHT-1224: fetch() itself throwing (offline, DNS failure, CORS,
            // timeout) previously propagated as the browser's raw, generic
            // TypeError with no .status — showApiError then displayed it
            // verbatim as if it were an app-level error, and app.js's
            // bootstrap couldn't distinguish it from a real 401 (see
            // logout-on-any-getMe()-failure fix in app.js). Normalize to a
            // friendly message with no .status, so callers can tell "network
            // down" apart from "server said no" (which always has .status).
            const error = new Error('Network error - check your connection');
            error.isNetworkError = true;
            error.cause = networkError;
            throw error;
        }

        if (response.status === 204) {
            return null;
        }

        let result;
        try {
            result = await response.json();
        } catch {
            const contentType = response.headers.get('content-type') || 'unknown';
            if (!response.ok) {
                throw new Error(`Request failed (${response.status})`);
            }
            throw new Error(`Invalid response from server (expected JSON, got ${contentType})`);
        }

        if (!response.ok) {
            let detail;
            if (typeof result.detail === 'string') {
                detail = result.detail;
            } else if (result.detail && typeof result.detail === 'object' && result.detail.message) {
                detail = result.detail.message;
            } else {
                detail = 'An error occurred';
            }
            const error = new Error(detail);
            error.status = response.status;
            error.detail = result.detail;
            throw error;
        }

        return result;
    }

    // Auth
    // `code`: the one mailed to an address another account holds
    // (CHT-1793); with it the signup replaces that account when it never
    // verified the address and holds nothing.
    async signup(name, email, password, code) {
        const body = { name, email, password };
        if (code) body.verification_code = code;
        return this.request('POST', '/auth/signup', body);
    }

    async login(email, password) {
        // client: 'web' marks this as the web app's own login, which OAuth
        // consent requires; the CLI never sends it (CHT-1519).
        const result = await this.request('POST', '/auth/login', { email, password, client: 'web' });
        this.setToken(result.access_token);
        return result;
    }

    async getMe() {
        return this.request('GET', '/auth/me');
    }

    // Email verification by mailed code (CHT-1790). With SMTP configured,
    // accepting an invitation requires a verified address.
    async requestEmailVerification() {
        return this.request('POST', '/auth/email-verification');
    }

    async confirmEmailVerification(code) {
        return this.request('POST', '/auth/email-verification/confirm', { code });
    }

    // How fast you want work to go, in your own words (CHT-2372), and how
    // the week's AI quota stands (CHT-2371).
    async getPace() {
        return this.request('GET', '/users/me/pace');
    }

    async setPace({ words, project_id = null, until = null }) {
        return this.request('PUT', '/users/me/pace', { words, project_id, until });
    }

    async clearPace(projectId = null) {
        const query = projectId ? `?project_id=${encodeURIComponent(projectId)}` : '';
        return this.request('DELETE', `/users/me/pace${query}`);
    }

    async getQuota() {
        return this.request('GET', '/users/me/quota');
    }

    // Change your own password, confirmed with the current one (CHT-2136).
    async changePassword(currentPassword, newPassword) {
        return this.request('POST', '/auth/password', {
            current_password: currentPassword,
            new_password: newPassword,
        });
    }

    // OAuth consent (CHT-1519)
    async getOAuthRequest(requestId) {
        return this.request('GET', `/oauth/requests/${encodeURIComponent(requestId)}`);
    }

    async approveOAuthRequest(requestId, choice) {
        return this.request('POST', `/oauth/requests/${encodeURIComponent(requestId)}/approve`, choice);
    }

    async denyOAuthRequest(requestId) {
        return this.request('POST', `/oauth/requests/${encodeURIComponent(requestId)}/deny`, {});
    }

    logout() {
        this.setToken(null);
        // What the boot cache holds is this user's data (CHT-1972).
        clearSnapshot();
    }

    // Users
    async getUser(userId) {
        return this.request('GET', `/users/${userId}`);
    }

    async updateMe(data) {
        return this.request('PATCH', '/users/me', data);
    }

    // Your own profile picture (CHT-1992): the image's bytes, which the
    // server serves at /api/avatars/{sha256} and points avatar_url at.
    async uploadAvatar(blob) {
        return this.request('PUT', '/users/me/avatar', blob);
    }

    async deleteAvatar() {
        return this.request('DELETE', '/users/me/avatar');
    }

    // An agent's profile picture (CHT-2045): allowed to the agent, its
    // owner and its team's admins. Answers with the agent.
    async uploadAgentAvatar(agentId, blob) {
        return this.request('PUT', `/agents/${agentId}/avatar`, blob);
    }

    async deleteAgentAvatar(agentId) {
        return this.request('DELETE', `/agents/${agentId}/avatar`);
    }

    // Teams
    async createTeam(data) {
        return this.request('POST', '/teams', data);
    }

    async getMyTeams() {
        return this.request('GET', '/teams');
    }

    async getTeam(teamId) {
        return this.request('GET', `/teams/${teamId}`);
    }

    async updateTeam(teamId, data) {
        return this.request('PATCH', `/teams/${teamId}`, data);
    }

    async deleteTeam(teamId) {
        return this.request('DELETE', `/teams/${teamId}`);
    }

    // Team Members
    async getTeamMembers(teamId) {
        return this.request('GET', `/teams/${teamId}/members`);
    }

    async updateMemberRole(teamId, userId, role) {
        // CHT-1223: role is sent in the body -- the server no longer
        // accepts it as a query param.
        return this.request('PATCH', `/teams/${teamId}/members/${userId}`, { role });
    }

    async removeMember(teamId, userId) {
        return this.request('DELETE', `/teams/${teamId}/members/${userId}`);
    }

    // Team Invitations
    async createInvitation(teamId, email, role = 'member') {
        return this.request('POST', `/teams/${teamId}/invitations`, { email, role });
    }

    async getTeamInvitations(teamId) {
        return this.request('GET', `/teams/${teamId}/invitations`);
    }

    // Public preview for the /invite/<token> page (CHT-1265): works signed out.
    async getInvitation(token) {
        return this.request('GET', `/teams/invitations/${encodeURIComponent(token)}`);
    }

    // code (CHT-1828): one a team admin issued for this invitation, for
    // an account whose verification email never arrives.
    async acceptInvitation(token, code) {
        const path = `/teams/invitations/${encodeURIComponent(token)}/accept`;
        if (code === undefined) return this.request('POST', path);
        return this.request('POST', path, { code });
    }

    async deleteInvitation(teamId, invitationId) {
        return this.request('DELETE', `/teams/${teamId}/invitations/${invitationId}`);
    }

    // CHT-1828: a verification code for the invited address's account,
    // for an admin to hand over when the server's mail is failing.
    async issueInvitationVerificationCode(teamId, invitationId) {
        return this.request(
            'POST',
            `/teams/${teamId}/invitations/${encodeURIComponent(invitationId)}/verification-code`,
        );
    }

    // Projects
    async createProject(teamId, data) {
        // CHT-1223: team_id moved from a query param to the URL path.
        return this.request('POST', `/teams/${teamId}/projects`, data);
    }

    async getProjects(teamId) {
        return this.request('GET', `/teams/${teamId}/projects`);
    }

    async getProject(projectId) {
        return this.request('GET', `/projects/${projectId}`);
    }

    async updateProject(projectId, data) {
        return this.request('PATCH', `/projects/${projectId}`, data);
    }

    async deleteProject(projectId) {
        return this.request('DELETE', `/projects/${projectId}`);
    }

    // Issues
    async createIssue(projectId, data) {
        // CHT-1223: project_id moved from a query param to the URL path.
        return this.request('POST', `/projects/${projectId}/issues`, data);
    }

    async getIssues(params = {}) {
        const queryParams = new URLSearchParams();
        Object.entries(params).forEach(([key, value]) => {
            if (value === null || value === undefined || value === '') return;
            if (Array.isArray(value)) {
                value.forEach(v => queryParams.append(key, v));
            } else {
                queryParams.append(key, value);
            }
        });
        return this.request('GET', `/issues?${queryParams.toString()}`);
    }

    /**
     * Run an issue query (CHT-1718, used by the /query page, CHT-1810).
     * Exactly one of projectId/teamId picks the scope. `where` is the text
     * form, `filter` the structure (an object, sent as JSON); the server
     * ANDs them. Returns {query, where, order, total, skip, limit, issues}.
     */
    async queryIssues({ projectId = null, teamId = null, where = null, filter = null, order = null, skip = 0, limit = 100 } = {}) {
        let path;
        if (projectId) {
            path = `/projects/${encodeURIComponent(projectId)}/issues/query`;
        } else if (teamId) {
            path = `/teams/${encodeURIComponent(teamId)}/issues/query`;
        } else {
            throw new Error('queryIssues needs a projectId or a teamId');
        }
        const params = new URLSearchParams();
        if (where !== null && where !== undefined && where !== '') params.set('where', where);
        if (filter) params.set('filter', typeof filter === 'string' ? filter : JSON.stringify(filter));
        if (order) params.set('order', order);
        params.set('skip', String(skip));
        params.set('limit', String(limit));
        return this.request('GET', `${path}?${params.toString()}`);
    }

    async searchIssues(teamId, query, projectId = null, skip = 0, limit = 50) {
        let url = `/issues/search?team_id=${teamId}&q=${encodeURIComponent(query)}&skip=${skip}&limit=${limit}&loose=true`;
        if (projectId) {
            url += `&project_id=${projectId}`;
        }
        return this.request('GET', url);
    }

    async getTeamIssues(teamId, params = {}) {
        const queryParams = new URLSearchParams({ team_id: teamId });
        Object.entries(params).forEach(([key, value]) => {
            if (value === null || value === undefined || value === '') return;
            if (Array.isArray(value)) {
                value.forEach(v => queryParams.append(key, v));
            } else {
                queryParams.append(key, value);
            }
        });
        return this.request('GET', `/issues?${queryParams.toString()}`);
    }

    async getIssue(issueId) {
        return this.request('GET', `/issues/${issueId}`);
    }

    async getIssueByIdentifier(identifier) {
        return this.request('GET', `/issues/identifier/${identifier}`);
    }

    async updateIssue(issueId, data) {
        return this.request('PATCH', `/issues/${issueId}`, data);
    }

    async deleteIssue(issueId) {
        return this.request('DELETE', `/issues/${issueId}`);
    }

    async getIssueDescriptionRevisions(issueId) {
        return this.request('GET', `/issues/${issueId}/description-revisions`);
    }

    async getIssueDescriptionRevision(issueId, version) {
        return this.request('GET', `/issues/${issueId}/description-revisions/${version}`);
    }

    // Comments
    async createComment(issueId, content) {
        return this.request('POST', `/issues/${issueId}/comments`, { content });
    }

    /** An issue's newest `limit` comments, oldest first (CHT-2388). */
    async getComments(issueId, limit) {
        return this.request('GET', `/issues/${issueId}/comments?newest=true&limit=${limit}`);
    }

    /** A page of an issue's comments, oldest first: by offset, or after a comment (CHT-2251) or a time. */
    async getCommentsPage(issueId, { skip, limit, after, since } = {}) {
        const q = new URLSearchParams();
        if (skip !== undefined) q.set('skip', skip);
        if (limit !== undefined) q.set('limit', limit);
        if (after) q.set('after', after);
        if (since) q.set('since', since);
        return this.request('GET', `/issues/${issueId}/comments?${q}`);
    }

    async updateComment(issueId, commentId, content) {
        return this.request('PATCH', `/issues/${issueId}/comments/${commentId}`, { content });
    }

    async deleteComment(issueId, commentId) {
        return this.request('DELETE', `/issues/${issueId}/comments/${commentId}`);
    }

    async getActivities(issueId, skip = 0, limit = 50) {
        return this.request('GET', `/issues/${issueId}/activities?skip=${skip}&limit=${limit}`);
    }

    async getTeamActivities(teamId, skip = 0, limit = 20, { projectId, userId } = {}) {
        let url = `/issues/activities?team_id=${teamId}&skip=${skip}&limit=${limit}`;
        if (projectId) url += `&project_id=${projectId}`;
        // One principal's rows: their logbook (CHT-2252).
        if (userId) url += `&user_id=${encodeURIComponent(userId)}`;
        return this.request('GET', url);
    }

    /** Where each agent was last polling `chaotic await`, from server memory (CHT-2252). */
    async getTeamPresence(teamId) {
        return this.request('GET', `/teams/${teamId}/presence`);
    }

    // Epics view (CHT-1902): every epic with its progress, in one read.
    async getProjectEpicProgress(projectId) {
        return this.request('GET', `/projects/${projectId}/epics`);
    }

    /** Tickets, documents and activity across an epic's tree (CHT-2097). */
    async getEpicOverview(issueId, { activitySkip = 0, activityLimit = 50 } = {}) {
        const params = new URLSearchParams({ activity_skip: activitySkip, activity_limit: activityLimit });
        return this.request('GET', `/issues/${issueId}/epic-overview?${params.toString()}`);
    }

    async getTeamEpicProgress(teamId) {
        return this.request('GET', `/teams/${teamId}/epics`);
    }

    async getSubIssues(issueId) {
        return this.request('GET', `/issues/${issueId}/sub-issues`);
    }

    // Issue Relations
    async getRelations(issueId) {
        return this.request('GET', `/issues/${issueId}/relations`);
    }

    async createRelation(issueId, relatedIssueId, relationType = 'blocks') {
        return this.request('POST', `/issues/${issueId}/relations`, {
            related_issue_id: relatedIssueId,
            relation_type: relationType,
        });
    }

    async deleteRelation(issueId, relationId) {
        return this.request('DELETE', `/issues/${issueId}/relations/${relationId}`);
    }

    // Attachments (CHT-1996)
    async getAttachments(issueId) {
        return this.request('GET', `/issues/${issueId}/attachments`);
    }

    // The file's bytes as the body (not multipart), its name in the query.
    // The key makes a resend after a lost answer store the file once.
    async uploadAttachment(issueId, file, { idempotencyKey } = {}) {
        const name = encodeURIComponent(file.name || 'file');
        const headers = idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : null;
        return this.request('POST', `/issues/${issueId}/attachments?filename=${name}`, file, { headers });
    }

    // What a project's files take, and a page of them (CHT-2409).
    async getProjectAttachments(projectId, params = {}) {
        const query = new URLSearchParams(params).toString();
        return this.request('GET', `/projects/${projectId}/attachments${query ? `?${query}` : ''}`);
    }

    async deleteAttachment(attachmentId) {
        return this.request('DELETE', `/attachments/${encodeURIComponent(attachmentId)}`);
    }

    /**
     * An attachment's bytes, as a Blob, fetched with this client's bearer
     * token. Takes only an attachment id and builds the same-origin path
     * itself, so the token can only ever go to /api/attachments/<id>/content:
     * a caller cannot point it at another address. Throws an Error with
     * .status on a refusal (404, 410), like request().
     */
    async fetchAttachmentContent(attachmentId) {
        if (!ATTACHMENT_ID_RE.test(attachmentId)) throw new Error('Not an attachment id');
        const headers = {};
        if (this.token) headers['Authorization'] = `Bearer ${this.token}`;
        let response;
        try {
            // Same origin, no cookies needed, never a redirect elsewhere.
            response = await fetch(`${API_BASE}/attachments/${attachmentId}/content`, {
                headers, credentials: 'same-origin', redirect: 'error',
            });
        } catch (networkError) {
            const error = new Error('Network error - check your connection');
            error.isNetworkError = true;
            error.cause = networkError;
            throw error;
        }
        if (!response.ok) {
            let detail = null;
            try { detail = (await response.json()).detail; } catch { /* not JSON */ }
            const message = typeof detail === 'string' ? detail : (detail?.message || `Request failed (${response.status})`);
            const error = new Error(message);
            error.status = response.status;
            error.detail = detail;
            throw error;
        }
        return response.blob();
    }

    // Sprints (note: manual creation removed in CHT-588, sprints use cadence system)
    async getSprints(projectId, status = null) {
        // CHT-1223: project_id moved from a query param to the URL path.
        let url = `/projects/${projectId}/sprints`;
        if (status) url += `?sprint_status=${status}`;
        return this.request('GET', url);
    }

    async getSprint(sprintId) {
        return this.request('GET', `/sprints/${sprintId}`);
    }

    async updateSprint(sprintId, data) {
        return this.request('PATCH', `/sprints/${sprintId}`, data);
    }

    async closeSprint(sprintId) {
        return this.request('POST', `/sprints/${sprintId}/close`);
    }

    async getCurrentSprint(projectId) {
        return this.request('GET', `/sprints/current?project_id=${projectId}`);
    }

    async getSprintTransactions(sprintId) {
        return this.request('GET', `/sprints/${sprintId}/transactions`);
    }

    // Rituals
    async createRitual(projectId, data) {
        // CHT-1223: project_id moved from a query param to the URL path.
        return this.request('POST', `/projects/${projectId}/rituals`, data);
    }

    async getRituals(projectId) {
        return this.request('GET', `/projects/${projectId}/rituals`);
    }

    async getRitual(ritualId) {
        return this.request('GET', `/rituals/${ritualId}`);
    }

    async updateRitual(ritualId, data) {
        return this.request('PATCH', `/rituals/${ritualId}`, data);
    }

    async deleteRitual(ritualId) {
        return this.request('DELETE', `/rituals/${ritualId}`);
    }

    async getLimboStatus(projectId) {
        return this.request('GET', `/rituals/limbo?project_id=${projectId}`);
    }

    // `artifact` is the document id or URL a ritual with `artifact` set
    // binds its attestation to: `{ document_id }` or `{ url }` (CHT-1359).
    attestationBody(note, artifact) {
        const data = {};
        if (note) data.note = note;
        if (artifact && artifact.document_id) data.document_id = artifact.document_id;
        if (artifact && artifact.url) data.url = artifact.url;
        return data;
    }

    async attestRitual(ritualId, projectId, note = null, artifact = null) {
        return this.request(
            'POST', `/rituals/${ritualId}/attest?project_id=${projectId}`, this.attestationBody(note, artifact),
        );
    }

    // An approval takes an optional note (CHT-2359): it reaches whoever
    // attested, and does not change what approving does.
    async approveAttestation(ritualId, projectId, note = null) {
        return this.request('POST', `/rituals/${ritualId}/approve?project_id=${projectId}`, note ? { note } : {});
    }

    async completeGateRitual(ritualId, projectId, note = null, artifact = null) {
        return this.request(
            'POST', `/rituals/${ritualId}/complete?project_id=${projectId}`, this.attestationBody(note, artifact),
        );
    }

    // Ritual Groups
    async getRitualGroups(projectId) {
        return this.request('GET', `/rituals/groups?project_id=${projectId}`);
    }

    async createRitualGroup(projectId, data) {
        return this.request('POST', `/rituals/groups?project_id=${projectId}`, data);
    }

    async updateRitualGroup(groupId, data) {
        return this.request('PATCH', `/rituals/groups/${groupId}`, data);
    }

    async deleteRitualGroup(groupId) {
        return this.request('DELETE', `/rituals/groups/${groupId}`);
    }

    // Ticket-close rituals
    async getTicketRitualsStatus(issueId) {
        return this.request('GET', `/rituals/issue/${issueId}/pending`);
    }

    async attestTicketRitual(ritualId, issueId, note = null, artifact = null) {
        return this.request(
            'POST', `/rituals/${ritualId}/attest-issue/${issueId}`, this.attestationBody(note, artifact),
        );
    }

    async completeTicketGateRitual(ritualId, issueId, note = null, artifact = null) {
        return this.request(
            'POST', `/rituals/${ritualId}/complete-issue/${issueId}`, this.attestationBody(note, artifact),
        );
    }

    async approveTicketRitual(ritualId, issueId, note = null) {
        return this.request('POST', `/rituals/${ritualId}/approve-issue/${issueId}`, note ? { note } : {});
    }

    // CHT-1606: send a ticket's GATE request or REVIEW attestation back.
    // The reason is required; the gate stays pending.
    async rejectTicketRitual(ritualId, issueId, note) {
        return this.request('POST', `/rituals/${ritualId}/reject-issue/${issueId}`, { note });
    }

    // Documents
    async createDocument(teamId, data) {
        // CHT-1223: team_id moved from a query param to the URL path.
        return this.request('POST', `/teams/${teamId}/documents`, data);
    }

    async getDocuments(teamId, projectId = null, search = null, sprintId = null, limit = null) {
        let url = `/teams/${teamId}/documents`;
        const params = [];
        if (projectId) params.push(`project_id=${projectId}`);
        if (sprintId) params.push(`sprint_id=${sprintId}`);
        if (search) params.push(`search=${encodeURIComponent(search)}`);
        if (limit) params.push(`limit=${encodeURIComponent(limit)}`);
        if (params.length) url += `?${params.join('&')}`;
        return this.request('GET', url);
    }

    async getDocument(documentId) {
        return this.request('GET', `/documents/${encodeURIComponent(documentId)}`);
    }

    async updateDocument(documentId, data) {
        return this.request('PATCH', `/documents/${encodeURIComponent(documentId)}`, data);
    }

    async deleteDocument(documentId) {
        return this.request('DELETE', `/documents/${encodeURIComponent(documentId)}`);
    }

    async getDocumentRevisions(documentId) {
        return this.request('GET', `/documents/${encodeURIComponent(documentId)}/revisions`);
    }

    async getDocumentRevision(documentId, version) {
        return this.request('GET', `/documents/${encodeURIComponent(documentId)}/revisions/${version}`);
    }

    // Document-Issue Links
    async getDocumentIssues(documentId) {
        return this.request('GET', `/documents/${encodeURIComponent(documentId)}/issues`);
    }

    async linkDocumentToIssue(documentId, issueId) {
        return this.request('POST', `/documents/${encodeURIComponent(documentId)}/issues/${issueId}`);
    }

    async unlinkDocumentFromIssue(documentId, issueId) {
        return this.request('DELETE', `/documents/${encodeURIComponent(documentId)}/issues/${issueId}`);
    }

    async getIssueDocuments(issueId) {
        return this.request('GET', `/issues/${issueId}/documents`);
    }

    // Document Comments
    async getDocumentComments(documentId) {
        return this.request('GET', `/documents/${encodeURIComponent(documentId)}/comments`);
    }

    /** A page of a document's comments, oldest first (CHT-2251). */
    async getDocumentCommentsPage(documentId, { skip = 0, limit = 100 } = {}) {
        return this.request('GET', `/documents/${encodeURIComponent(documentId)}/comments?skip=${skip}&limit=${limit}`);
    }

    async createDocumentComment(documentId, content) {
        return this.request('POST', `/documents/${encodeURIComponent(documentId)}/comments`, { content });
    }

    async updateDocumentComment(documentId, commentId, content) {
        return this.request('PATCH', `/documents/${encodeURIComponent(documentId)}/comments/${commentId}`, { content });
    }

    async deleteDocumentComment(documentId, commentId) {
        return this.request('DELETE', `/documents/${encodeURIComponent(documentId)}/comments/${commentId}`);
    }

    // Document Labels
    async getDocumentLabels(documentId) {
        return this.request('GET', `/documents/${encodeURIComponent(documentId)}/labels`);
    }

    async addLabelToDocument(documentId, labelId) {
        return this.request('POST', `/documents/${encodeURIComponent(documentId)}/labels/${labelId}`);
    }

    async removeLabelFromDocument(documentId, labelId) {
        return this.request('DELETE', `/documents/${encodeURIComponent(documentId)}/labels/${labelId}`);
    }

    // Labels
    async createLabel(teamId, data) {
        // CHT-1223: team_id moved from a query param to the URL path.
        return this.request('POST', `/teams/${teamId}/labels`, data);
    }

    async getLabels(teamId, { limit } = {}) {
        return this.request('GET', `/teams/${teamId}/labels${limit ? `?limit=${limit}` : ''}`);
    }

    async getLabel(labelId) {
        return this.request('GET', `/labels/${labelId}`);
    }

    async updateLabel(labelId, data) {
        return this.request('PATCH', `/labels/${labelId}`, data);
    }

    async deleteLabel(labelId) {
        return this.request('DELETE', `/labels/${labelId}`);
    }

    // API Keys
    async createApiKey(name) {
        return this.request('POST', '/api-keys', { name });
    }

    async getApiKeys() {
        return this.request('GET', '/api-keys');
    }

    async revokeApiKey(keyId) {
        return this.request('DELETE', `/api-keys/${keyId}`);
    }

    // Connected apps: your own OAuth connections (CHT-1523)
    async getConnections() {
        return this.request('GET', '/oauth/connections');
    }

    async revokeConnection(connectionId) {
        return this.request('DELETE', `/oauth/connections/${encodeURIComponent(connectionId)}`);
    }

    // Push devices (CHT-1604)
    async getPushDevices() {
        return this.request('GET', '/push/devices');
    }

    async deletePushDevice(installationId) {
        return this.request('DELETE', `/push/devices/${encodeURIComponent(installationId)}`);
    }

    // Agents
    // canRegister: make it a registrar (CHT-1600). Sent only when true,
    // so the body stays what an older server accepts.
    async createTeamAgent(teamId, name, avatarUrl = null, canRegister = false) {
        const body = { name, avatar_url: avatarUrl };
        if (canRegister) body.can_register = true;
        return this.request('POST', `/teams/${teamId}/agents`, body);
    }

    async createProjectAgent(projectId, name, avatarUrl = null, canRegister = false) {
        const body = { name, avatar_url: avatarUrl };
        if (canRegister) body.can_register = true;
        return this.request('POST', `/projects/${projectId}/agents`, body);
    }

    // The team's people and agents with their own profiles (CHT-1980).
    // Idle session identities only with includeIdle.
    async getTeamRoster(teamId, { includeIdle = false } = {}) {
        const query = includeIdle ? '?include_idle=true' : '';
        return this.request('GET', `/teams/${teamId}/roster${query}`);
    }

    // Who looks after which part of a project (CHT-2454).
    async getOwners(projectId) {
        return this.request('GET', `/projects/${projectId}/owners`);
    }

    // What one person or agent looks after, in every project you can see.
    async getLooksAfter(userId) {
        return this.request('GET', `/users/${encodeURIComponent(userId)}/looks-after`);
    }

    async getTeamAgents(teamId) {
        return this.request('GET', `/teams/${teamId}/agents`);
    }

    async getAgent(agentId) {
        return this.request('GET', `/agents/${agentId}`);
    }

    async updateAgent(agentId, data) {
        return this.request('PATCH', `/agents/${agentId}`, data);
    }

    async deleteAgent(agentId) {
        return this.request('DELETE', `/agents/${agentId}`);
    }

    async createAgentKey(agentId) {
        return this.request('POST', `/agents/${agentId}/keys`);
    }

    // Every key that signs in as the agent, active or revoked (CHT-1508).
    async getAgentKeys(agentId) {
        return this.request('GET', `/agents/${encodeURIComponent(agentId)}/keys`);
    }

    // Inbox (CHT-1250)
    async getInbox(teamId, { unread = false, kinds = null, includeArchived = false, skip = 0, limit = 50 } = {}) {
        const params = new URLSearchParams({ team_id: teamId, skip, limit });
        if (unread) params.set('unread', 'true');
        if (includeArchived) params.set('include_archived', 'true');
        for (const kind of kinds || []) params.append('kind', kind);
        return this.request('GET', `/inbox?${params.toString()}`);
    }

    async getInboxUnreadCount(teamId) {
        return this.request('GET', `/inbox/unread-count?team_id=${teamId}`);
    }

    async markInboxRead(entryId) {
        return this.request('POST', `/inbox/${entryId}/read`, {});
    }

    async archiveInbox(entryId) {
        return this.request('POST', `/inbox/${entryId}/archive`, {});
    }

    // Posts `note` where the entry's mention was made and archives the entry
    // (CHT-2393). The key makes a resend after a lost answer post it once.
    async replyInbox(entryId, note, { idempotencyKey } = {}) {
        const headers = idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : null;
        return this.request('POST', `/inbox/${entryId}/reply`, { note }, { headers });
    }

    async markAllInboxRead(teamId) {
        return this.request('POST', `/inbox/mark-all-read?team_id=${teamId}`, {});
    }
}

// Create and export the singleton instance
export const api = new ApiClient();

