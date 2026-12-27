"""API routes."""
from fastapi import APIRouter
from app.api import attachments, auth, avatars, users, teams, projects, issues, sprints, documents, labels, api_keys, rituals, agents, nested, inbox, templates, oauth, owners, push, rooms, crews

api_router = APIRouter()

api_router.include_router(auth.router, prefix="/auth", tags=["auth"])
api_router.include_router(users.router, prefix="/users", tags=["users"])
api_router.include_router(avatars.router, prefix="/avatars", tags=["users"])
api_router.include_router(teams.router, prefix="/teams", tags=["teams"])
api_router.include_router(projects.router, prefix="/projects", tags=["projects"])
api_router.include_router(issues.router, prefix="/issues", tags=["issues"])
# Files attached to issues (CHT-1996).
api_router.include_router(attachments.issue_router, prefix="/issues", tags=["attachments"])
api_router.include_router(attachments.project_router, prefix="/projects", tags=["attachments"])
api_router.include_router(attachments.router, prefix="/attachments", tags=["attachments"])
api_router.include_router(owners.router, prefix="/projects", tags=["owners"])
api_router.include_router(owners.user_router, prefix="/users", tags=["owners"])
api_router.include_router(owners.issue_router, prefix="/issues", tags=["owners"])
api_router.include_router(sprints.router, prefix="/sprints", tags=["sprints"])
api_router.include_router(rituals.router, prefix="/rituals", tags=["rituals"])
api_router.include_router(documents.router, prefix="/documents", tags=["documents"])
api_router.include_router(crews.router, prefix="/teams", tags=["crews"])
api_router.include_router(rooms.project_router, prefix="/projects", tags=["rooms"])
api_router.include_router(rooms.router, prefix="/rooms", tags=["rooms"])
api_router.include_router(labels.router, prefix="/labels", tags=["labels"])
api_router.include_router(api_keys.router, prefix="/api-keys", tags=["api-keys"])
api_router.include_router(agents.router, tags=["agents"])
# Path-nested from the start (CHT-1259), same shape as agents.py:
# /teams/{team_id}/templates + /templates/{template_id}.
api_router.include_router(templates.router, tags=["templates"])
api_router.include_router(inbox.router, prefix="/inbox", tags=["inbox"])
# The OAuth consent API the SPA calls (CHT-1519); the authorization
# server's own endpoints are oauth.public_router, mounted at the root.
api_router.include_router(oauth.router, prefix="/oauth", tags=["oauth"])
# Push device registration and preferences for the native app (CHT-1604).
api_router.include_router(push.router, prefix="/push", tags=["push"])
# Path-nested aliases (CHT-1223) for the query-param routes above --
# same handlers, different URL shape. See nested.py's module docstring.
api_router.include_router(nested.router, tags=["nested-aliases"])
