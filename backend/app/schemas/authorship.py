"""How a response names the author of something whose author was deleted.

Authorship columns are ON DELETE SET NULL (CHT-1427): deleting a user or
agent keeps what it wrote and clears the reference. A response then
carries a null id, and the companion name says so in words, so every
client renders it without having to know the rule.
"""
from typing import Any

from app.enums import ActivityType

DELETED_USER_NAME = "Deleted user"

#: How the note begins on a review that passed with nobody to ask (CHT-2456),
#: with ": " after it. Its line in the history has no user, though nobody was
#: deleted. The CLI (UNSEEN in ritual_cmd.py) and the web app (passedUnseen
#: and ticket-body.js) look for these words too, and so do old lines.
NOBODY_LOOKED = "Nobody else looked at this"


def name_deleted_author(response: Any, id_field: str, name_field: str) -> Any:
    """Set `name_field` to DELETED_USER_NAME when `id_field` is null and
    no name was supplied. For use in a pydantic `model_validator(mode="after")`."""
    if getattr(response, id_field) is None and getattr(response, name_field) is None:
        setattr(response, name_field, DELETED_USER_NAME)
    return response


def name_actor(activity: Any) -> Any:
    """The same for a line of a ticket's history, which can also be by
    nobody (CHT-2663)."""
    if activity.user_id is None and activity.user_name is None:
        if activity.activity_type == ActivityType.RITUAL_APPROVED:
            if (activity.field_name or "").startswith(f"{NOBODY_LOOKED}: "):
                activity.user_name = "Nobody"
        elif activity.activity_type == ActivityType.EMAIL_DELIVERY_FAILED:
            activity.user_name = "Nobody"
    return name_deleted_author(activity, "user_id", "user_name")
