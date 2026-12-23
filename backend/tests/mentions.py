"""Tell whoever a text @mentions, as the services do around a comment."""
from app.services.inbox_service import InboxService
from app.services.notices import Mentioned, tell


async def notify_mentions(*, content, team_id, author, issue=None, document=None) -> list[str]:
    recipient_ids, warnings = await InboxService().resolve_mentions(
        content=content, team_id=team_id, author=author, project_id=(issue or document).project_id,
    )
    await tell(Mentioned(text=content, to=recipient_ids, by=author, team_id=team_id, issue=issue, document=document))
    return warnings
