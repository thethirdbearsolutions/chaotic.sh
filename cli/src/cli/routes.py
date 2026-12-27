"""The server's routes, one method each. How a request is sent, retried and
refused is client.py's."""
import re
from urllib.parse import quote, unquote, urlencode

from chaotic_mcp_tools.errors import ISSUE_NOT_FOUND_DETAIL
from cli.api_errors import APIError, issue_not_found_message


def disposition_filename(header: str | None) -> str | None:
    """The file name a Content-Disposition header gives: its RFC 5987
    `filename*` when it has one, else its quoted `filename`."""
    if not header:
        return None
    match = re.search(r"filename\*=UTF-8''([^;\s]+)", header, re.IGNORECASE)
    if match:
        return unquote(match.group(1))
    match = re.search(r'filename="([^"]*)"', header, re.IGNORECASE)
    return match.group(1) if match else None


def _crew(team_id: str, name: str) -> str:
    """A crew's route. What cannot be a crew's name is no crew's, and is
    not sent: it could be another route."""
    name = name.strip().lower()
    if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", name):
        raise APIError("Crew not found", status_code=404, error_code="crew_not_found")
    return f"/teams/{team_id}/crews/{name}"


class Routes:
    """What `Client` can ask the server for."""

    # Auth
    def signup(self, name: str, email: str, password: str, code: str | None = None) -> dict:
        body = {"name": name, "email": email, "password": password}
        if code:
            # The code mailed to an address another account holds (CHT-1793).
            body["verification_code"] = code
        return self._request("POST", "/auth/signup", body)

    def login(self, email: str, password: str) -> dict:
        return self._request("POST", "/auth/login", {"email": email, "password": password})

    def get_me(self, *, as_configured: bool = False, **kwargs) -> dict:
        return self._request("GET", "/auth/me", as_configured=as_configured, **kwargs)

    # Email verification (CHT-1790)
    def request_email_verification(self) -> dict:
        return self._request("POST", "/auth/email-verification")

    def confirm_email_verification(self, code: str) -> dict:
        return self._request("POST", "/auth/email-verification/confirm", {"code": code})

    def change_email(self, email: str, password: str) -> dict:
        return self._request("POST", "/auth/email", {"email": email, "password": password})

    def change_password(self, current_password: str, new_password: str) -> dict:
        return self._request("POST", "/auth/password", {
            "current_password": current_password, "new_password": new_password,
        })

    # Users (CHT-1383)
    def get_user(self, user_id: str) -> dict:
        return self._request("GET", f"/users/{user_id}")

    def update_me(self, **kwargs) -> dict:
        return self._request("PATCH", "/users/me", kwargs)

    def get_quota(self, project_id: str | None = None) -> dict:
        """The pace you asked for, in this project or everywhere, and how
        your weekly AI quota stands (CHT-2371, CHT-2372). A short wait: it
        follows commands whose work is already done."""
        query = f"?{urlencode({'project_id': project_id})}" if project_id else ""
        return self._request("GET", f"/users/me/quota{query}", timeout=3)

    def get_owners(self, project_id: str) -> list:
        """Who looks after what in a project (CHT-2454): each one's rule,
        the paths they build and the paths they review."""
        return self._request("GET", f"/projects/{project_id}/owners")

    def set_owner(self, project_id: str, user_id: str, **change) -> dict:
        """`change`: rule, builds, reviews, always_review; only what is passed changes.
        With `if_updated_at`, only if that is still when it was last changed."""
        return self._request("PATCH", f"/projects/{project_id}/owners/{user_id}", change)

    def tell_owners(self, issue_id: str, files: list[str], review: bool = False) -> dict:
        """Tell the owners whose files a change for this ticket touches."""
        return self._request("POST", f"/issues/{issue_id}/tell-owners", {"files": files, "review": review})

    def clear_owner(self, project_id: str, user_id: str) -> None:
        self._request("DELETE", f"/projects/{project_id}/owners/{user_id}")

    def get_pace(self) -> dict:
        """How fast you asked for work to go (CHT-2372)."""
        return self._request("GET", "/users/me/pace")

    def set_pace(self, words: str, project_id: str | None = None, until: str | int | None = None) -> dict:
        """For one project, or for everything; ``until`` None is the week's reset."""
        body = {"words": words}
        if project_id is not None:
            body["project_id"] = project_id
        if until is not None:
            body["until"] = until
        return self._request("PUT", "/users/me/pace", body)

    def clear_pace(self, project_id: str | None = None) -> dict:
        query = f"?{urlencode({'project_id': project_id})}" if project_id else ""
        return self._request("DELETE", f"/users/me/pace{query}")

    def report_quota(
        self, used_percent: float, resets_at: str | int | None = None, free_reset_until: str | int | None = None,
    ) -> dict:
        body = {"used_percent": used_percent}
        if resets_at is not None:
            body["resets_at"] = resets_at
        if free_reset_until is not None:
            body["free_reset_until"] = free_reset_until
        return self._request("POST", "/users/me/quota", body)

    def upload_avatar(self, data: bytes) -> dict:
        """Upload your own profile picture (CHT-1992)."""
        return self._request("PUT", "/users/me/avatar", content=data)

    def delete_avatar(self) -> dict:
        """Remove your uploaded profile picture (CHT-1992)."""
        return self._request("DELETE", "/users/me/avatar")

    def delete_me(self):
        return self._request("DELETE", "/users/me")

    # API keys
    def list_api_keys(self, skip: int | None = None, limit: int | None = None) -> list:
        return self._request("GET", self._with_query("/api-keys", skip=skip, limit=limit))

    def create_api_key(self, name: str, expires_at: str | None = None) -> dict:
        data = {"name": name}
        if expires_at:
            data["expires_at"] = expires_at
        return self._request("POST", "/api-keys", data)

    def revoke_api_key(self, api_key_id: str):
        return self._request("DELETE", f"/api-keys/{api_key_id}")

    # Connected apps: your own OAuth connections (CHT-1523)
    def list_connections(self) -> list:
        return self._request("GET", "/oauth/connections")

    def revoke_connection(self, connection_id: str):
        return self._request("DELETE", f"/oauth/connections/{connection_id}")

    # Teams
    def create_team(self, name: str, key: str, description: str = None) -> dict:
        data = {"name": name, "key": key}
        if description:
            data["description"] = description
        return self._request("POST", "/teams", data)

    def get_teams(self, *, as_configured: bool = False) -> list:
        return self._request("GET", "/teams", as_configured=as_configured)

    def get_team(self, team_id: str) -> dict:
        return self._request("GET", f"/teams/{team_id}")

    def update_team(self, team_id: str, **kwargs) -> dict:
        return self._request("PATCH", f"/teams/{team_id}", kwargs)

    def delete_team(self, team_id: str):
        return self._request("DELETE", f"/teams/{team_id}")

    # Team members
    def get_team_members(self, team_id: str, skip: int | None = None, limit: int | None = None) -> list:
        return self._request("GET", self._with_query(f"/teams/{team_id}/members", skip=skip, limit=limit))

    def get_team_roster(self, team_id: str, include_idle: bool | None = None) -> list:
        """Everyone on the team, people and agents, with the identity each
        wrote for themselves (CHT-1980). Idle session identities only with
        `include_idle`."""
        return self._request("GET", self._with_query(f"/teams/{team_id}/roster", include_idle=include_idle or None))

    def remove_member(self, team_id: str, user_id: str):
        return self._request("DELETE", f"/teams/{team_id}/members/{user_id}")

    def update_member_role(self, team_id: str, user_id: str, role: str) -> dict:
        return self._request("PATCH", f"/teams/{team_id}/members/{user_id}", {"role": role})

    def transfer_ownership(self, team_id: str, user_id: str) -> dict:
        """Make ``user_id`` an owner and the caller an admin (CHT-1848)."""
        return self._request("POST", f"/teams/{team_id}/transfer-ownership", {"user_id": user_id})

    def get_team_activity(
        self, team_id: str, skip: int | None = None, limit: int | None = None, action: str | None = None,
        before: str | None = None,
    ) -> list:
        """The team's log, newest first; ``before`` (a row id) lists only the rows after it (CHT-1861)."""
        return self._request(
            "GET", self._with_query(
                f"/teams/{team_id}/activity", skip=skip, limit=limit, action=action, before=before,
            ),
        )

    # Invitations
    def invite_member(self, team_id: str, email: str, role: str = "member") -> dict:
        return self._request("POST", f"/teams/{team_id}/invitations", {"email": email, "role": role})

    def get_invitations(self, team_id: str, skip: int | None = None, limit: int | None = None) -> list:
        return self._request("GET", self._with_query(f"/teams/{team_id}/invitations", skip=skip, limit=limit))

    def accept_invitation(self, token: str, code: str | None = None) -> dict:
        path = f"/teams/invitations/{quote(token, safe='')}/accept"
        if code is None:
            return self._request("POST", path)
        return self._request("POST", path, {"code": code})

    def delete_invitation(self, team_id: str, invitation_id: str):
        return self._request("DELETE", f"/teams/{team_id}/invitations/{invitation_id}")

    def issue_invitation_verification_code(self, team_id: str, invitation_id: str) -> dict:
        return self._request(
            "POST", f"/teams/{team_id}/invitations/{quote(invitation_id, safe='')}/verification-code",
        )

    # Projects
    def create_project(self, team_id: str, name: str, key: str, **kwargs) -> dict:
        # CHT-1223: team_id moved from a query param to the URL path.
        data = {"name": name, "key": key, **kwargs}
        return self._request("POST", f"/teams/{team_id}/projects", data)

    def get_projects(
        self, team_id: str, limit: int | None = 1000, skip: int | None = None, *, as_configured: bool = False,
    ) -> list:
        """All of them: the server sends 100 unless asked for more (CHT-2292)."""
        path = self._with_query(f"/teams/{team_id}/projects", skip=skip, limit=limit)
        return self._request("GET", path, **({"as_configured": True} if as_configured else {}))

    def get_project(self, project_id: str, **kwargs) -> dict:
        return self._request("GET", f"/projects/{project_id}", **kwargs)

    def get_version(self) -> dict:
        """GET /api/version: git sha, app version, MCP toolset fingerprint
        and tool count (unauthenticated deploy metadata, CHT-1294)."""
        return self._request("GET", "/version")

    def update_project(self, project_id: str, **kwargs) -> dict:
        return self._request("PATCH", f"/projects/{project_id}", kwargs)

    def delete_project(self, project_id: str):
        return self._request("DELETE", f"/projects/{project_id}")

    # Issues
    def create_issue(self, project_id: str, title: str, **kwargs) -> dict:
        # CHT-1223: project_id moved from a query param to the URL path.
        data = {"title": title, **kwargs}
        return self._request("POST", f"/projects/{project_id}/issues", data)

    def get_issues(self, project_id: str = None, sprint_id: str = None, assignee_id: str = None, status: str = None, priority: str = None, limit: int = None, parent_id: str = None, sort_by: str = None, order: str = None, label: str = None, search: str = None, issue_type: str = None, skip: int = None, exclude_label: str = None, exclude_status: str = None, exclude_priority: str = None, exclude_assignee_id: str = None, exclude_issue_type: str = None, team_id: str = None) -> list:
        params = {}
        if project_id:
            params["project_id"] = project_id
        if team_id:
            params["team_id"] = team_id
        if sprint_id:
            params["sprint_id"] = sprint_id
        if assignee_id:
            params["assignee_id"] = assignee_id
        if limit:
            params["limit"] = limit
        if parent_id:
            params["parent_id"] = parent_id
        if sort_by:
            params["sort_by"] = sort_by
        if order:
            params["order"] = order
        if search:
            params["search"] = search
        if issue_type:
            params["issue_type"] = issue_type
        if skip:
            params["skip"] = skip

        # Build base query with urlencode for single params
        query = urlencode(params) if params else ""

        # Handle comma-separated status values (CHT-502)
        if status:
            status_values = [s.strip() for s in status.split(",")]
            status_params = "&".join([f"status={quote(s)}" for s in status_values])
            query = f"{query}&{status_params}" if query else status_params

        # Handle comma-separated priority values
        if priority:
            priority_values = [p.strip() for p in priority.split(",")]
            priority_params = "&".join([f"priority={quote(p)}" for p in priority_values])
            query = f"{query}&{priority_params}" if query else priority_params

        # Handle comma-separated label values (CHT-696)
        if label:
            label_values = [l.strip() for l in label.split(",")]
            label_params = "&".join([f"label={quote(l)}" for l in label_values])
            query = f"{query}&{label_params}" if query else label_params

        # Exclude filters — comma-separated, repeated query params.
        def _append_multi(key, raw):
            nonlocal query
            if not raw:
                return
            values = [v.strip() for v in raw.split(",") if v.strip()]
            joined = "&".join([f"{key}={quote(v)}" for v in values])
            if joined:
                query = f"{query}&{joined}" if query else joined

        _append_multi("exclude_label", exclude_label)
        _append_multi("exclude_status", exclude_status)
        _append_multi("exclude_priority", exclude_priority)
        _append_multi("exclude_assignee_id", exclude_assignee_id)
        _append_multi("exclude_issue_type", exclude_issue_type)

        return self._request("GET", f"/issues?{query}")

    def get_issue(self, issue_id: str) -> dict:
        return self._request("GET", f"/issues/{issue_id}")

    def get_ready_issues(
        self, project_id: str = None, team_id: str = None,
        mine: bool = False, include_assigned: bool = False, lapsed: bool = False, limit: int = None,
    ) -> list:
        """CHT-1245: 'what can I start right now'. Path-nested per the
        CHT-1223 convention -- new endpoint, no flat query-param route.
        """
        if project_id:
            path = f"/projects/{project_id}/issues/ready"
        elif team_id:
            path = f"/teams/{team_id}/issues/ready"
        else:
            raise ValueError("Must provide project_id or team_id")
        params = {}
        if mine:
            params["mine"] = "true"
        if include_assigned:
            params["include_assigned"] = "true"
        if lapsed:
            params["lapsed"] = "true"
        if limit is not None:
            params["limit"] = limit
        query = urlencode(params)
        return self._request("GET", f"{path}?{query}" if query else path)

    def query_issues(
        self, project_id: str = None, team_id: str = None, where: str = None,
        filter_json: str = None, order: str = None, skip: int = None, limit: int = None,
    ) -> dict:
        """Run an issue query (CHT-1718): ``where`` text and/or the
        ``filter`` structure as JSON. Returns the response envelope
        (``issues``, ``total``, normalized ``query``/``where``/``order``)."""
        if project_id:
            path = f"/projects/{project_id}/issues/query"
        elif team_id:
            path = f"/teams/{team_id}/issues/query"
        else:
            raise ValueError("Must provide project_id or team_id")
        params = {}
        if where:
            params["where"] = where
        if filter_json:
            params["filter"] = filter_json
        if order:
            params["order"] = order
        if skip:
            params["skip"] = skip
        if limit is not None:
            params["limit"] = limit
        query = urlencode(params)
        return self._request("GET", f"{path}?{query}" if query else path)

    def get_issue_by_identifier(self, identifier: str) -> dict:
        try:
            return self._request("GET", f"/issues/identifier/{identifier}")
        except APIError as exc:
            if exc.status_code == 404 and exc.detail == ISSUE_NOT_FOUND_DETAIL:
                raise APIError(
                    issue_not_found_message(identifier), status_code=404, detail=exc.detail,
                    error_code="issue_not_found",
                ) from exc
            raise

    def search_issues(
        self, team_id: str, query: str, project_id: str = None, limit: int = None, status: str = None,
        skip: int | None = None, loose: bool = False,
    ) -> list:
        """The issues that hold ``query`` as typed. With ``loose``, those
        that share some of its words follow, their ``match`` being
        ``words``; an older server ignores it."""
        url = f"/issues/search?team_id={team_id}&q={quote(query)}"
        if project_id:
            url += f"&project_id={project_id}"
        if limit:
            url += f"&limit={limit}"
        if status:
            url += f"&issue_status={quote(status)}"
        if skip is not None:
            url += f"&skip={skip}"
        if loose:
            url += "&loose=true"
        return self._request("GET", url)

    def update_issue(self, issue_id: str, *, attest: dict[str, str] | None = None, **kwargs) -> dict:
        """PATCH an issue. ``attest`` ({ritual name: note}) goes with it as
        one write: a refusal records neither (CHT-1472). A server from
        before that ignores the field, and its answer lacks ``attested``;
        the rituals are then attested one by one, and a refused update sent
        again, as this client used to do."""
        if not attest:
            return self._request("PATCH", f"/issues/{issue_id}", kwargs)
        updated = None
        try:
            updated = self._request("PATCH", f"/issues/{issue_id}", {**kwargs, "attest": attest})
            if "attested" in updated:
                return updated
        except APIError as e:
            if e.error_code not in ("ticket_rituals_pending", "claim_rituals_pending") or "attested" in (e.detail or {}):
                raise
        recorded = []
        try:
            awaiting = self._attest_one_by_one(issue_id, attest, recorded)
            if updated is None or not kwargs:
                return {**self._request("PATCH", f"/issues/{issue_id}", kwargs),
                        "attested": list(attest), "awaiting_approval": awaiting or None}
        except APIError as e:
            # Say what this server kept: it does not undo one for the other.
            if recorded:
                e.args = (f"{e}\nRecorded: {', '.join(recorded)}.",)
                if isinstance(e.detail, dict):
                    e.detail = {**e.detail, "attested": recorded}
            if updated is not None and kwargs:
                e.args = (f"{e} The other changes were saved.",)
            raise
        return {**updated, "attested": list(attest), "awaiting_approval": awaiting or None}

    def _attest_one_by_one(self, issue_id: str, attest: dict[str, str], recorded: list[str]) -> list[str]:
        """For servers that do not take ``attest`` on an update. Returns
        the names that wait for a person's approval, and adds to
        ``recorded`` each one as it is saved. Every name is looked up
        first: these servers finish a refused close or claim with its last
        ritual, so a wrong name after that would report a failure for a
        ticket that had closed."""
        awaiting = []
        rituals = self.get_pending_issue_rituals(issue_id) or {}
        pending = {r["name"]: r for r in rituals.get("pending_rituals") or []}
        completed = {r["name"] for r in rituals.get("completed_rituals") or []}
        for name in attest:
            if name not in pending and name not in completed:
                known = ", ".join(sorted(pending)) or "none"
                raise APIError(f"Not a pending ticket ritual: {name}. Pending: {known}.", status_code=400)
        for name, note in attest.items():
            ritual = pending.get(name)
            if ritual is None:
                continue
            if ritual.get("approval_mode") == "review":
                awaiting.append(name)
            if ritual.get("attestation"):
                continue
            if ritual.get("approval_mode") == "gate":
                self.complete_gate_ritual_for_issue(ritual["id"], issue_id, note)
            else:
                self.attest_ritual_for_issue(ritual["id"], issue_id, note)
            recorded.append(name)
        return awaiting

    def batch_update_issues(self, issue_ids: list[str], **fields) -> list:
        """POST /issues/batch-update: the safe fields (priority, estimate,
        label_ids, add_label_ids) on up to 200 issues at once (CHT-1383).
        Status, assignee and sprint changes go through update_issue."""
        return self._request("POST", "/issues/batch-update", {"issue_ids": issue_ids, **fields})

    def delete_issue(self, issue_id: str):
        return self._request("DELETE", f"/issues/{issue_id}")

    # Description revisions
    def get_issue_description_revisions(
        self, issue_id: str, limit: int | None = None, skip: int | None = None,
    ) -> list:
        return self._request(
            "GET", self._with_query(f"/issues/{issue_id}/description-revisions", skip=skip, limit=limit),
        )

    def get_issue_description_revision(self, issue_id: str, version: int) -> dict:
        return self._request("GET", f"/issues/{issue_id}/description-revisions/{version}")

    # Epic progress (CHT-1902): every epic with its progress, in one read.
    def get_project_epic_progress(self, project_id: str, sprint_window: int | None = None) -> dict:
        return self._request(
            "GET", self._with_query(f"/projects/{project_id}/epics", sprint_window=sprint_window),
        )

    def get_team_epic_progress(self, team_id: str, sprint_window: int | None = None) -> dict:
        return self._request(
            "GET", self._with_query(f"/teams/{team_id}/epics", sprint_window=sprint_window),
        )

    # Sub-issues
    def get_sub_issues(self, issue_id: str, limit: int | None = None, skip: int | None = None) -> list:
        return self._request("GET", self._with_query(f"/issues/{issue_id}/sub-issues", skip=skip, limit=limit))

    # Relations
    def get_relations(self, issue_id: str, skip: int | None = None, limit: int | None = None) -> list:
        return self._request("GET", self._with_query(f"/issues/{issue_id}/relations", skip=skip, limit=limit))

    def create_relation(self, issue_id: str, related_issue_id: str, relation_type: str = "blocks") -> dict:
        return self._request("POST", f"/issues/{issue_id}/relations", {
            "related_issue_id": related_issue_id,
            "relation_type": relation_type
        })

    def delete_relation(self, issue_id: str, relation_id: str):
        return self._request("DELETE", f"/issues/{issue_id}/relations/{relation_id}")

    def move_issue(
        self, issue_id: str, project_id: str, *, with_children: bool = False, dry_run: bool = False,
    ) -> dict:
        """Move an issue to another project of its team (CHT-2106)."""
        return self._request("POST", f"/issues/{issue_id}/move", {
            "project_id": project_id,
            "with_children": with_children,
            "dry_run": dry_run,
        })

    # Comments
    def create_comment(self, issue_id: str, content: str) -> dict:
        return self._request("POST", f"/issues/{issue_id}/comments", {"content": content})

    # Attachments (CHT-1996)
    def upload_attachment(
        self, issue_id: str, data: bytes, filename: str | None = None, comment_id: str | None = None,
    ) -> dict:
        """Attach a file to an issue: the raw bytes as the body, which the
        server identifies by their content. Sent with an Idempotency-Key
        and a Content-Length, so a resend after a lost answer stores it
        once."""
        path = self._with_query(f"/issues/{issue_id}/attachments", filename=filename, comment_id=comment_id)
        return self._request("POST", path, content=data)

    def list_attachments(self, issue_id: str) -> list:
        return self._request("GET", f"/issues/{issue_id}/attachments")

    def download_attachment(self, attachment_id: str) -> dict:
        """An attachment's bytes, as {"content", "content_type",
        "filename"}: the name the server gave in Content-Disposition."""
        result = self._request("GET", f"/attachments/{attachment_id}/content", raw=True)
        return {**result, "filename": disposition_filename(result.get("content_disposition"))}

    def delete_attachment(self, attachment_id: str):
        return self._request("DELETE", f"/attachments/{attachment_id}")

    def get_project_attachments(
        self, project_id: str, *, sort: str | None = None, closed: bool | None = None,
        skip: int | None = None, limit: int | None = None,
    ) -> dict:
        """What a project's attachments take, and a page of them with the
        ticket each is on (CHT-2409)."""
        return self._request("GET", self._with_query(
            f"/projects/{project_id}/attachments", sort=sort, closed=closed, skip=skip, limit=limit,
        ))

    def clear_project_attachments(self, project_id: str, closed_before: str, dry_run: bool = True) -> dict:
        """Delete the files on tickets closed before ``closed_before`` (an
        ISO time), or with ``dry_run`` say what would go (CHT-2409)."""
        return self._request(
            "POST", f"/projects/{project_id}/attachments/clear",
            {"closed_before": closed_before, "dry_run": dry_run},
        )

    def get_comments(
        self, issue_id: str, limit: int | None = None, skip: int | None = None,
        *, after: str | None = None, since: str | None = None,
    ) -> list:
        """An issue's comments, oldest first; `after` (a comment id) and
        `since` (ISO time) start later (CHT-2249)."""
        return self._request("GET", self._with_query(
            f"/issues/{issue_id}/comments", skip=skip, limit=limit, after=after, since=since,
        ))

    def update_comment(self, issue_id: str, comment_id: str, content: str) -> dict:
        return self._request("PATCH", f"/issues/{issue_id}/comments/{comment_id}", {"content": content})

    def delete_comment(self, issue_id: str, comment_id: str):
        return self._request("DELETE", f"/issues/{issue_id}/comments/{comment_id}")

    # Activities
    def get_issue_activities(self, issue_id: str, skip: int | None = None, limit: int | None = None) -> list:
        """The activity log of one issue (CHT-1383)."""
        return self._request("GET", self._with_query(f"/issues/{issue_id}/activities", skip=skip, limit=limit))

    def get_team_activities(
        self, team_id: str, skip: int = 0, limit: int = 20,
        project_id: str | None = None, *,
        issue_id: str | None = None, document_id: str | None = None,
        since: str | None = None, for_me: bool = False, user_id: str | None = None,
    ) -> list:
        """The team's activity feed, newest first. `issue_id` /
        `document_id` narrow it to one entity and `since` (ISO time) to
        rows at or after it (CHT-2244); `for_me` to issue comments
        addressed to the caller or to nobody (CHT-2248); `user_id` to one
        principal's rows, each comment with its `recipients` (CHT-2252).
        A server that predates them ignores them, so callers still
        filter what comes back."""
        query: dict = {"team_id": team_id, "skip": skip, "limit": limit}
        if project_id is not None:
            query["project_id"] = project_id
        if issue_id is not None:
            query["issue_id"] = issue_id
        if document_id is not None:
            query["document_id"] = document_id
        if since is not None:
            query["since"] = since
        if for_me:
            query["for_me"] = "true"
        if user_id is not None:
            query["user_id"] = user_id
        params = urlencode(query)
        return self._request("GET", f"/issues/activities?{params}")

    def get_team_presence(self, team_id: str) -> dict:
        """Where each of the team's agents last polled `chaotic await`, and
        since when the server has been noting it (CHT-2252)."""
        return self._request("GET", f"/teams/{team_id}/presence")

    # Comments (team-wide)
    def get_team_comments(
        self, team_id: str, skip: int = 0, limit: int = 50, project_id: str | None = None,
    ) -> list:
        query: dict = {"team_id": team_id, "skip": skip, "limit": limit}
        if project_id is not None:
            query["project_id"] = project_id
        params = urlencode(query)
        return self._request("GET", f"/issues/comments?{params}")

    # Sprints
    def get_sprints(
        self, project_id: str, status: str = None, skip: int | None = None, limit: int | None = None,
    ) -> list:
        # CHT-1223: project_id moved from a query param to the URL path.
        return self._request("GET", self._with_query(
            f"/projects/{project_id}/sprints", sprint_status=status or None, skip=skip, limit=limit,
        ))

    def create_sprint(self, project_id: str, name: str, **kwargs) -> dict:
        data = {"name": name, **kwargs}
        return self._request("POST", f"/projects/{project_id}/sprints", data)

    def get_sprint(self, sprint_id: str) -> dict:
        return self._request("GET", f"/sprints/{sprint_id}")

    def update_sprint(self, sprint_id: str, **kwargs) -> dict:
        return self._request("PATCH", f"/sprints/{sprint_id}", kwargs)

    def close_sprint(self, sprint_id: str) -> dict:
        return self._request("POST", f"/sprints/{sprint_id}/close")

    def get_sprint_transactions(self, sprint_id: str, skip: int | None = None, limit: int | None = None) -> list:
        return self._request("GET", self._with_query(f"/sprints/{sprint_id}/transactions", skip=skip, limit=limit))

    # Documents
    def create_document(self, team_id: str, title: str, **kwargs) -> dict:
        # CHT-1223: team_id moved from a query param to the URL path.
        data = {"title": title, **kwargs}
        return self._request("POST", f"/teams/{team_id}/documents", data)

    def get_documents(
        self, team_id: str, project_id: str = None, sprint_id: str = None, search: str = None,
        limit: int | None = None, skip: int | None = None,
    ) -> list:
        return self._request("GET", self._with_query(
            f"/teams/{team_id}/documents",
            project_id=project_id or None, sprint_id=sprint_id or None, search=search or None,
            skip=skip, limit=limit,
        ))

    def get_document(self, document_id: str) -> dict:
        return self._request("GET", f"/documents/{document_id}")

    def update_document(self, document_id: str, **kwargs) -> dict:
        return self._request("PATCH", f"/documents/{document_id}", kwargs)

    def delete_document(self, document_id: str):
        return self._request("DELETE", f"/documents/{document_id}")

    # Document revisions
    def get_document_revisions(
        self, document_id: str, limit: int | None = None, skip: int | None = None,
    ) -> list:
        return self._request("GET", self._with_query(f"/documents/{document_id}/revisions", skip=skip, limit=limit))

    def get_document_revision(self, document_id: str, version: int) -> dict:
        return self._request("GET", f"/documents/{document_id}/revisions/{version}")

    # Document-Issue Links
    def get_document_issues(self, document_id: str) -> list:
        return self._request("GET", f"/documents/{document_id}/issues")

    def link_document_to_issue(self, document_id: str, issue_id: str) -> dict:
        return self._request("POST", f"/documents/{document_id}/issues/{issue_id}")

    def unlink_document_from_issue(self, document_id: str, issue_id: str):
        return self._request("DELETE", f"/documents/{document_id}/issues/{issue_id}")

    def get_document_comments(self, document_id: str, skip: int | None = None, limit: int | None = None) -> list:
        return self._request("GET", self._with_query(f"/documents/{document_id}/comments", skip=skip, limit=limit))

    def create_document_comment(self, document_id: str, content: str) -> dict:
        return self._request("POST", f"/documents/{document_id}/comments", {"content": content})

    def update_document_comment(self, document_id: str, comment_id: str, content: str) -> dict:
        return self._request("PATCH", f"/documents/{document_id}/comments/{comment_id}", {"content": content})

    def delete_document_comment(self, document_id: str, comment_id: str):
        return self._request("DELETE", f"/documents/{document_id}/comments/{comment_id}")

    def get_issue_documents(self, issue_id: str) -> list:
        return self._request("GET", f"/issues/{issue_id}/documents")

    # Document labels (CHT-1383)
    def get_document_labels(self, document_id: str) -> list:
        return self._request("GET", f"/documents/{document_id}/labels")

    def add_label_to_document(self, document_id: str, label_id: str) -> dict:
        return self._request("POST", f"/documents/{document_id}/labels/{label_id}")

    def remove_label_from_document(self, document_id: str, label_id: str):
        return self._request("DELETE", f"/documents/{document_id}/labels/{label_id}")

    # Labels
    def create_label(self, team_id: str, name: str, **kwargs) -> dict:
        # CHT-1223: team_id moved from a query param to the URL path.
        data = {"name": name, **kwargs}
        return self._request("POST", f"/teams/{team_id}/labels", data)

    def get_labels(self, team_id: str, limit: int | None = None, skip: int | None = None) -> list:
        return self._request("GET", self._with_query(f"/teams/{team_id}/labels", skip=skip, limit=limit))

    def get_label(self, label_id: str) -> dict:
        return self._request("GET", f"/labels/{label_id}")

    def update_label(self, label_id: str, **kwargs) -> dict:
        return self._request("PATCH", f"/labels/{label_id}", kwargs)

    def delete_label(self, label_id: str):
        return self._request("DELETE", f"/labels/{label_id}")

    def add_label_to_issue(self, issue_id: str, label_id: str) -> dict:
        """Add a label to an issue."""
        return self._request("POST", f"/issues/{issue_id}/labels", {"label_id": label_id})

    def remove_label_from_issue(self, issue_id: str, label_id: str) -> dict:
        """Remove a label from an issue."""
        return self._request("DELETE", f"/issues/{issue_id}/labels/{label_id}")

    # Rituals
    def get_ritual(self, ritual_id: str) -> dict:
        return self._request("GET", f"/rituals/{ritual_id}")

    def get_pending_approvals(self, project_id: str) -> list:
        return self._request("GET", f"/rituals/pending-approvals?project_id={project_id}")

    def approve_issue_attestation(self, ritual_id: str, issue_id: str, note: str | None = None) -> dict:
        return self._request("POST", f"/rituals/{ritual_id}/approve-issue/{issue_id}", {"note": note} if note else {})

    def get_rituals(
        self, project_id: str, include_inactive: bool = False,
        skip: int | None = None, limit: int | None = None,
    ) -> list:
        # CHT-1223: project_id moved from a query param to the URL path.
        return self._request("GET", self._with_query(
            f"/projects/{project_id}/rituals",
            include_inactive=True if include_inactive else None, skip=skip, limit=limit,
        ))

    def get_ritual_history(self, project_id: str, skip: int = 0, limit: int = 50) -> list:
        return self._request("GET", f"/rituals/history?project_id={project_id}&skip={skip}&limit={limit}")

    def get_limbo_status(self, project_id: str) -> dict:
        return self._request("GET", f"/rituals/limbo?project_id={project_id}")

    def get_pending_gates(self, project_id: str) -> list:
        """A project's issues with an open GATE ritual awaiting a human (CHT-1383)."""
        return self._request("GET", f"/rituals/pending-gates?project_id={project_id}")

    def force_clear_limbo(self, project_id: str) -> dict:
        return self._request("POST", f"/rituals/force-clear-limbo?project_id={project_id}", {})

    def force_clear_ticket_limbo(self, issue_id: str) -> dict:
        return self._request("POST", f"/rituals/force-clear-ticket-limbo?issue_id={issue_id}", {})

    def create_ritual(self, project_id: str, name: str, prompt: str, **kwargs) -> dict:
        # CHT-1223: project_id moved from a query param to the URL path.
        data = {"name": name, "prompt": prompt, **kwargs}
        return self._request("POST", f"/projects/{project_id}/rituals", data)

    def update_ritual(self, ritual_id: str, **kwargs) -> dict:
        """Update a ritual. Accepts prompt, name, approval_mode, trigger,
        artifact, owner_review (None unsets either: null is a value there)."""
        data = {k: v for k, v in kwargs.items() if v is not None or k in ("artifact", "owner_review")}
        return self._request("PATCH", f"/rituals/{ritual_id}", data)

    def delete_ritual(self, ritual_id: str) -> None:
        """Delete (deactivate) a ritual."""
        self._request("DELETE", f"/rituals/{ritual_id}")

    @staticmethod
    def _attestation_body(note: str | None, document_id: str | None, url: str | None) -> dict:
        """The attestation request body: the note and, for a ritual that
        declares an artifact, the document id or URL it binds to (CHT-1359)."""
        data = {}
        if note:
            data["note"] = note
        if document_id:
            data["document_id"] = document_id
        if url:
            data["url"] = url
        return data

    def attest_ritual(
        self, ritual_id: str, project_id: str, note: str = None,
        document_id: str | None = None, url: str | None = None,
    ) -> dict:
        return self._request(
            "POST", f"/rituals/{ritual_id}/attest?project_id={project_id}",
            self._attestation_body(note, document_id, url),
        )

    def claim_ritual(self, ritual_id: str, to: str | None = None) -> dict:
        return self._request("POST", f"/rituals/{ritual_id}/claim", {"to": to} if to else {})

    def release_ritual(self, ritual_id: str, holder_id: str | None = None) -> dict:
        return self._request("DELETE", self._with_query(f"/rituals/{ritual_id}/claim", holder_id=holder_id))

    def approve_ritual(self, ritual_id: str, project_id: str, note: str | None = None) -> dict:
        return self._request(
            "POST", f"/rituals/{ritual_id}/approve?project_id={project_id}", {"note": note} if note else {},
        )

    def complete_gate_ritual(
        self, ritual_id: str, project_id: str, note: str = None,
        document_id: str | None = None, url: str | None = None,
    ) -> dict:
        return self._request(
            "POST", f"/rituals/{ritual_id}/complete?project_id={project_id}",
            self._attestation_body(note, document_id, url),
        )

    def get_pending_issue_rituals(self, issue_id: str) -> dict:
        return self._request("GET", f"/rituals/issue/{issue_id}/pending")

    def attest_ritual_for_issue(
        self, ritual_id: str, issue_id: str, note: str = None,
        document_id: str | None = None, url: str | None = None,
    ) -> dict:
        return self._request(
            "POST", f"/rituals/{ritual_id}/attest-issue/{issue_id}",
            self._attestation_body(note, document_id, url),
        )

    def complete_gate_ritual_for_issue(
        self, ritual_id: str, issue_id: str, note: str = None,
        document_id: str | None = None, url: str | None = None,
    ) -> dict:
        return self._request(
            "POST", f"/rituals/{ritual_id}/complete-issue/{issue_id}",
            self._attestation_body(note, document_id, url),
        )

    def reject_ritual_for_issue(self, ritual_id: str, issue_id: str, note: str) -> dict:
        """Send a ticket's GATE request or REVIEW attestation back with a
        reason (CHT-1606). Human team admins only, like approve."""
        return self._request("POST", f"/rituals/{ritual_id}/reject-issue/{issue_id}", {"note": note})

    # Ritual Groups
    def get_ritual_groups(self, project_id: str, skip: int | None = None, limit: int | None = None) -> list:
        return self._request("GET", self._with_query("/rituals/groups", project_id=project_id, skip=skip, limit=limit))

    def get_ritual_group(self, group_id: str) -> dict:
        return self._request("GET", f"/rituals/groups/{group_id}")

    def create_ritual_group(self, project_id: str, name: str, selection_mode: str = "random_one") -> dict:
        data = {"name": name, "selection_mode": selection_mode}
        return self._request("POST", f"/rituals/groups?project_id={project_id}", data)

    def update_ritual_group(self, group_id: str, **kwargs) -> dict:
        data = {k: v for k, v in kwargs.items() if v is not None}
        return self._request("PATCH", f"/rituals/groups/{group_id}", data)

    def delete_ritual_group(self, group_id: str) -> None:
        self._request("DELETE", f"/rituals/groups/{group_id}")

    def get_current_sprint(self, project_id: str) -> dict:
        return self._request("GET", f"/sprints/current?project_id={project_id}")

    # Agents
    @staticmethod
    def _agent_body(name: str, can_register: bool) -> dict:
        # `can_register` only when asked for, so the body stays what an
        # older server accepts (CHT-1600).
        return {"name": name, "can_register": True} if can_register else {"name": name}

    def create_team_agent(self, team_id: str, name: str, can_register: bool = False) -> dict:
        """Create a team-scoped agent (a registrar with `can_register`)."""
        return self._request("POST", f"/teams/{team_id}/agents", self._agent_body(name, can_register))

    def create_project_agent(self, project_id: str, name: str, can_register: bool = False) -> dict:
        """Create a project-scoped agent (a registrar with `can_register`)."""
        return self._request("POST", f"/projects/{project_id}/agents", self._agent_body(name, can_register))

    def register_agent(self, external_ref: str, *, anonymous: bool = False, **kwargs) -> dict:
        """Get or create the session identity this registrar knows by
        `external_ref` and mint it a fresh expiring key (CHT-1498).
        kwargs: name, project_id, team_id (a person's call only).

        Always sent with the configured credential, never a session
        identity's key: the caller is the registrar (CHT-1499)."""
        body = {"external_ref": external_ref, **{k: v for k, v in kwargs.items() if v is not None}}
        return self._request("POST", "/agents/register", body, as_configured=True, anonymous=anonymous)

    def get_team_agents(self, team_id: str, hide_idle: bool | None = None) -> list:
        """List a team's agents. Every caller that resolves a name or id
        wants them all; `hide_idle` leaves out idle session identities
        (CHT-1501), which only `agent list` asks for."""
        return self._request("GET", self._with_query(f"/teams/{team_id}/agents", hide_idle=hide_idle or None))

    def get_agent(self, agent_id: str) -> dict:
        """Get agent by ID."""
        return self._request("GET", f"/agents/{agent_id}")

    def update_agent(self, agent_id: str, **kwargs) -> dict:
        """Update an agent's name, avatar or `can_register` (registrar)."""
        return self._request("PATCH", f"/agents/{agent_id}", kwargs)

    def upload_agent_avatar(self, agent_id: str, data: bytes) -> dict:
        """Upload an agent's profile picture as its owner, a team admin or
        the agent itself (CHT-2045)."""
        return self._request("PUT", f"/agents/{agent_id}/avatar", content=data)

    def delete_agent_avatar(self, agent_id: str) -> dict:
        """Remove an agent's uploaded profile picture (CHT-2045)."""
        return self._request("DELETE", f"/agents/{agent_id}/avatar")

    def delete_agent(self, agent_id: str):
        """Delete an agent."""
        return self._request("DELETE", f"/agents/{agent_id}")

    def deactivate_agent(self, agent_id: str) -> dict:
        """Deactivate an agent: revoke its keys, keep its authored work."""
        return self._request("POST", f"/agents/{agent_id}/deactivate")

    def reactivate_agent(self, agent_id: str) -> dict:
        """Reactivate a deactivated agent (its old keys stay revoked)."""
        return self._request("POST", f"/agents/{agent_id}/reactivate")

    def create_agent_key(self, agent_id: str) -> dict:
        """Mint a new API key for an existing agent."""
        return self._request("POST", f"/agents/{agent_id}/keys")

    def list_agent_keys(self, agent_id: str) -> list:
        """Every key that signs in as the agent, active or revoked."""
        return self._request("GET", f"/agents/{agent_id}/keys")

    # Crews (CHT-2625)
    def get_crews(self, team_id: str) -> list:
        return self._request("GET", f"/teams/{team_id}/crews")

    def get_crew(self, team_id: str, name: str) -> dict:
        return self._request("GET", _crew(team_id, name))

    def create_crew(self, team_id: str, name: str, people: list[str] = (), page_id: str | None = None) -> dict:
        return self._request("POST", f"/teams/{team_id}/crews", {"name": name, "people": list(people), "page_id": page_id})

    def update_crew(self, team_id: str, crew: str, **change) -> dict:
        """Only what is passed changes: name, add, remove, page_id (None: no page)."""
        return self._request("PATCH", _crew(team_id, crew), change)

    def disband_crew(self, team_id: str, name: str) -> None:
        self._request("DELETE", _crew(team_id, name))

    # Inbox (CHT-1250)
    # Rooms (CHT-2628). What is said in one is its document's comments.
    def get_rooms(self, project_id: str, ended: bool = False, skip: int = 0, limit: int = 50) -> list:
        return self._request("GET", self._with_query(
            f"/projects/{project_id}/rooms", ended=str(ended).lower(), skip=skip, limit=limit))

    def open_room(self, project_id: str, reason: str, about: str | None = None, wanted: list[str] = ()) -> dict:
        return self._request(
            "POST", f"/projects/{project_id}/rooms", {"reason": reason, "about": about, "wanted": list(wanted)})

    def get_my_rooms(self) -> list:
        return self._request("GET", "/rooms")

    def get_room(self, room_id: str) -> dict:
        return self._request("GET", f"/rooms/{room_id}")

    def join_room(self, room_id: str) -> dict:
        return self._request("POST", f"/rooms/{room_id}/join", {})

    def leave_room(self, room_id: str) -> dict:
        return self._request("POST", f"/rooms/{room_id}/leave", {})

    def end_room(self, room_id: str, outcome: str) -> dict:
        return self._request("POST", f"/rooms/{room_id}/end", {"outcome": outcome})

    def get_inbox(
        self, team_id: str | None, unread: bool = False, skip: int = 0, limit: int = 50,
        kind: list[str] | None = None, include_archived: bool = False, before: str | None = None,
    ) -> list:
        """List the current user's inbox entries (every team when team_id is
        None), optionally only those of the given kinds (CHT-2031), and
        with include_archived the archived ones still waiting (CHT-2032).
        ``before`` (an entry id) lists only the entries after it (CHT-1861)."""
        params: dict = {"skip": skip, "limit": limit}
        if team_id is not None:
            params["team_id"] = team_id
        if unread:
            params["unread"] = "true"
        if kind:
            params["kind"] = list(kind)
        if include_archived:
            params["include_archived"] = "true"
        if before is not None:
            params["before"] = before
        query = urlencode(params, doseq=True)
        return self._request("GET", f"/inbox?{query}")

    def get_inbox_unread_count(self, team_id: str) -> dict:
        return self._request("GET", f"/inbox/unread-count?team_id={team_id}")

    def mark_inbox_read(self, entry_id: str) -> dict:
        return self._request("POST", f"/inbox/{entry_id}/read", {})

    def archive_inbox_entry(self, entry_id: str) -> dict:
        return self._request("POST", f"/inbox/{entry_id}/archive", {})

    def mark_all_inbox_read(self, team_id: str | None = None) -> dict:
        path = "/inbox/mark-all-read"
        if team_id is not None:
            path += f"?team_id={team_id}"
        return self._request("POST", path, {})

    # Templates (CHT-1259)
    def create_template(
        self, team_id: str, name: str, body: dict, description: str | None = None,
    ) -> dict:
        """Create a template from an explicit body (the import path)."""
        data = {"name": name, "body": body}
        if description:
            data["description"] = description
        return self._request("POST", f"/teams/{team_id}/templates", data)

    def create_template_from_project(
        self, team_id: str, name: str, project_id: str, description: str | None = None,
    ) -> dict:
        """Create a template by snapshotting a project's rituals + settings."""
        data = {"name": name, "project_id": project_id}
        if description:
            data["description"] = description
        return self._request("POST", f"/teams/{team_id}/templates/from-project", data)

    def get_templates(self, team_id: str) -> list:
        return self._request("GET", f"/teams/{team_id}/templates")

    def get_template(self, template_id: str) -> dict:
        return self._request("GET", f"/templates/{template_id}")

    def delete_template(self, template_id: str) -> None:
        self._request("DELETE", f"/templates/{template_id}")

    def apply_template(
        self,
        template_id: str,
        project_id: str,
        update_rituals: list | None = None,
        update_all: bool = False,
        dry_run: bool = False,
    ) -> dict:
        """Apply a template to a project; returns the structured change report."""
        data = {
            "project_id": project_id,
            "update_rituals": update_rituals or [],
            "update_all": update_all,
            "dry_run": dry_run,
        }
        return self._request("POST", f"/templates/{template_id}/apply", data)
