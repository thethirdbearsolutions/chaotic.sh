"""The action each write route performs (CHT-1437).

Every route that takes a write (POST, PUT, PATCH, DELETE) is listed here,
keyed by its method and its served path template, with the action it
performs. An action is ``noun.verb`` in lower case: ``issue.update``,
``ritual.attest``. The guard test in ``tests/test_write_route_actions.py``
fails when a write route has no entry, and when an entry names a route
that is no longer served, so the table cannot drift from the app.

This table is the declaration only. The authorization check that reads it
is a later ticket (CHT-1439); until then nothing enforces it at runtime.

The /mcp transport routes and the /oauth protocol routes are listed too:
a write over MCP is also made by a tool call, and each tool's writes are
not yet mapped here (see CHT-1437).
"""

import re

WRITE_METHODS = frozenset({"POST", "PUT", "PATCH", "DELETE"})

ACTION_NAME = re.compile(r"[a-z_]+\.[a-z_]+")

WRITE_ACTIONS: dict[tuple[str, str], str] = {
    # agents
    ("POST", "/api/agents/register"): "agent.register",
    ("DELETE", "/api/agents/{agent_id}"): "agent.delete",
    ("PATCH", "/api/agents/{agent_id}"): "agent.update",
    ("DELETE", "/api/agents/{agent_id}/avatar"): "agent.avatar_delete",
    ("PUT", "/api/agents/{agent_id}/avatar"): "agent.avatar_upload",
    ("POST", "/api/agents/{agent_id}/deactivate"): "agent.deactivate",
    ("POST", "/api/agents/{agent_id}/keys"): "agent.key_create",
    ("POST", "/api/agents/{agent_id}/reactivate"): "agent.reactivate",
    ("POST", "/api/projects/{project_id}/agents"): "agent.create_in_project",
    ("POST", "/api/teams/{team_id}/agents"): "agent.create_in_team",
    # api keys and attachments
    ("POST", "/api/api-keys"): "api_key.create",
    ("DELETE", "/api/api-keys/{api_key_id}"): "api_key.revoke",
    ("DELETE", "/api/attachments/{attachment_id}"): "attachment.delete",
    ("POST", "/api/issues/{issue_id}/attachments"): "attachment.upload",
    # the signed-in account
    ("POST", "/api/auth/email"): "account.change_email",
    ("POST", "/api/auth/email-verification"): "account.request_email_verification",
    ("POST", "/api/auth/email-verification/confirm"): "account.confirm_email_verification",
    ("POST", "/api/auth/login"): "session.login",
    ("POST", "/api/auth/password"): "account.change_password",
    ("POST", "/api/auth/signup"): "account.signup",
    ("DELETE", "/api/users/me"): "user.delete",
    ("PATCH", "/api/users/me"): "user.update",
    ("DELETE", "/api/users/me/avatar"): "user.avatar_delete",
    ("PUT", "/api/users/me/avatar"): "user.avatar_upload",
    ("PATCH", "/api/push/preferences"): "push_preferences.update",
    ("DELETE", "/api/push/devices/{installation_id}"): "push_device.delete",
    ("PUT", "/api/push/devices/{installation_id}"): "push_device.register",
    # documents
    ("POST", "/api/teams/{team_id}/documents"): "document.create",
    ("DELETE", "/api/documents/{document_id}"): "document.delete",
    ("PATCH", "/api/documents/{document_id}"): "document.update",
    ("POST", "/api/documents/{document_id}/comments"): "document_comment.create",
    ("DELETE", "/api/documents/{document_id}/comments/{comment_id}"): "document_comment.delete",
    ("PATCH", "/api/documents/{document_id}/comments/{comment_id}"): "document_comment.update",
    ("POST", "/api/documents/{document_id}/issues/{issue_id}"): "document.link_issue",
    ("DELETE", "/api/documents/{document_id}/issues/{issue_id}"): "document.unlink_issue",
    ("POST", "/api/documents/{document_id}/labels/{label_id}"): "document.label_add",
    ("DELETE", "/api/documents/{document_id}/labels/{label_id}"): "document.label_remove",
    # inbox
    ("POST", "/api/inbox/mark-all-read"): "inbox.mark_all_read",
    ("POST", "/api/inbox/{entry_id}/archive"): "inbox.archive",
    ("POST", "/api/inbox/{entry_id}/read"): "inbox.mark_read",
    # issues
    ("POST", "/api/projects/{project_id}/issues"): "issue.create",
    ("POST", "/api/issues/batch-update"): "issue.batch_update",
    ("DELETE", "/api/issues/{issue_id}"): "issue.delete",
    ("PATCH", "/api/issues/{issue_id}"): "issue.update",
    ("POST", "/api/issues/{issue_id}/move"): "issue.move",
    ("POST", "/api/issues/{issue_id}/labels"): "issue.label_add",
    ("DELETE", "/api/issues/{issue_id}/labels/{label_id}"): "issue.label_remove",
    ("POST", "/api/issues/{issue_id}/relations"): "issue.relation_create",
    ("DELETE", "/api/issues/{issue_id}/relations/{relation_id}"): "issue.relation_delete",
    ("POST", "/api/issues/{issue_id}/comments"): "issue_comment.create",
    ("PATCH", "/api/issues/{issue_id}/comments/{comment_id}"): "issue_comment.update",
    ("DELETE", "/api/issues/{issue_id}/comments/{comment_id}"): "issue_comment.delete",
    # labels
    ("POST", "/api/teams/{team_id}/labels"): "label.create",
    ("PATCH", "/api/labels/{label_id}"): "label.update",
    ("DELETE", "/api/labels/{label_id}"): "label.delete",
    # oauth: a connected app's grant, and the approval step
    ("DELETE", "/api/oauth/connections/{connection_id}"): "oauth_connection.revoke",
    ("POST", "/api/oauth/requests/{request_id}/approve"): "oauth_request.approve",
    ("POST", "/api/oauth/requests/{request_id}/deny"): "oauth_request.deny",
    # projects
    ("POST", "/api/teams/{team_id}/projects"): "project.create",
    ("PATCH", "/api/projects/{project_id}"): "project.update",
    ("DELETE", "/api/projects/{project_id}"): "project.delete",
    # rituals and ritual groups
    ("POST", "/api/projects/{project_id}/rituals"): "ritual.create",
    ("PATCH", "/api/rituals/{ritual_id}"): "ritual.update",
    ("DELETE", "/api/rituals/{ritual_id}"): "ritual.delete",
    ("POST", "/api/rituals/{ritual_id}/approve"): "ritual.approve",
    ("POST", "/api/rituals/{ritual_id}/approve-issue/{issue_id}"): "ritual.approve_for_issue",
    ("POST", "/api/rituals/{ritual_id}/attest"): "ritual.attest",
    ("POST", "/api/rituals/{ritual_id}/attest-issue/{issue_id}"): "ritual.attest_for_issue",
    ("POST", "/api/rituals/{ritual_id}/complete"): "ritual.complete",
    ("POST", "/api/rituals/{ritual_id}/complete-issue/{issue_id}"): "ritual.complete_for_issue",
    ("POST", "/api/rituals/{ritual_id}/reject-issue/{issue_id}"): "ritual.reject_for_issue",
    ("POST", "/api/rituals/force-clear-limbo"): "sprint.force_clear_limbo",
    ("POST", "/api/rituals/force-clear-ticket-limbo"): "issue.force_clear_limbo",
    ("POST", "/api/rituals/groups"): "ritual_group.create",
    ("PATCH", "/api/rituals/groups/{group_id}"): "ritual_group.update",
    ("DELETE", "/api/rituals/groups/{group_id}"): "ritual_group.delete",
    # sprints
    ("POST", "/api/projects/{project_id}/sprints"): "sprint.create",
    ("PATCH", "/api/sprints/{sprint_id}"): "sprint.update",
    ("POST", "/api/sprints/{sprint_id}/close"): "sprint.close",
    # teams and their membership
    ("POST", "/api/teams"): "team.create",
    ("PATCH", "/api/teams/{team_id}"): "team.update",
    ("DELETE", "/api/teams/{team_id}"): "team.delete",
    ("POST", "/api/teams/{team_id}/transfer-ownership"): "team.transfer_ownership",
    ("POST", "/api/teams/{team_id}/invitations"): "team_invitation.create",
    ("DELETE", "/api/teams/{team_id}/invitations/{invitation_id}"): "team_invitation.delete",
    ("POST", "/api/teams/{team_id}/invitations/{invitation_id}/verification-code"): "team_invitation.issue_verification_code",
    ("POST", "/api/teams/invitations/{token}/accept"): "team_invitation.accept",
    ("PATCH", "/api/teams/{team_id}/members/{user_id}"): "team_member.update_role",
    ("DELETE", "/api/teams/{team_id}/members/{user_id}"): "team_member.remove",
    # templates
    ("POST", "/api/teams/{team_id}/templates"): "template.create",
    ("POST", "/api/teams/{team_id}/templates/from-project"): "template.create_from_project",
    ("DELETE", "/api/templates/{template_id}"): "template.delete",
    ("POST", "/api/templates/{template_id}/apply"): "template.apply",
    # MCP transport: the tools' own writes are not mapped yet (CHT-1437)
    ("POST", "/mcp"): "mcp.transport",
    ("DELETE", "/mcp"): "mcp.transport",
    ("POST", "/mcp/{api_key}"): "mcp.transport",
    ("DELETE", "/mcp/{api_key}"): "mcp.transport",
    # oauth protocol endpoints
    ("POST", "/oauth/register"): "oauth_client.register",
    ("POST", "/oauth/revoke"): "oauth_token.revoke",
    ("POST", "/oauth/token"): "oauth_token.issue",
}
