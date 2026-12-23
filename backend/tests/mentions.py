"""Tell whoever a text @mentions, as the services do around a comment."""
from app.services.inbox_service import InboxService


async def notify_mentions(*, content, team_id, author, issue=None, document=None) -> list[str]:
    inbox = InboxService()
    recipient_ids, warnings = await inbox.resolve_mentions(
        content=content, team_id=team_id, author=author, project_id=(issue or document).project_id,
    )
    await inbox.write_mention_entries(
        recipient_ids=recipient_ids, content=content, team_id=team_id, author=author, issue=issue, document=document,
    )
    return warnings
