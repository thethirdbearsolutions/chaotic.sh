"""Oxyde ORM models for rooms (CHT-2628)."""
import uuid

from oxyde import Field, Index, Model

from app.oxyde_models.document import OxydeDocument
from app.oxyde_models.sprint import OxydeSprint
from app.oxyde_models.user import OxydeUser
from app.utils.datetimes import DateTimeUTC


class OxydeRoom(Model):
    """What makes a document a room (app.services.room_service). The
    document has the rest: its title is the reason, its project the
    room's, its comments the conversation."""

    # Its own key, never shown: a room is known by its document's id.
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), db_pk=True)
    document: OxydeDocument | None = Field(default=None, db_nullable=False, db_on_delete="CASCADE")
    # The sprint whose limbo opened it (CHT-2629); none when somebody did.
    sprint: OxydeSprint | None = Field(default=None, db_on_delete="SET NULL")
    ended_at: DateTimeUTC | None = Field(default=None)
    ended_by: OxydeUser | None = Field(default=None, db_on_delete="SET NULL")
    # What was settled, in a line or two.
    outcome: str | None = Field(default=None)

    class Meta:
        is_table = True
        table_name = "rooms"
        indexes = [
            Index(("document_id",), unique=True, name="ux_rooms_document_id"),
            # One room for each sprint's limbo. NULLs do not collide.
            Index(("sprint_id",), unique=True, name="ux_rooms_sprint_id"),
            Index(("ended_by_id",), name="ix_rooms_ended_by_id"),
        ]


class OxydeRoomPerson(Model):
    """Somebody who was wanted in a room, or came."""

    id: str = Field(default_factory=lambda: str(uuid.uuid4()), db_pk=True)
    room: OxydeDocument | None = Field(default=None, db_nullable=False, db_on_delete="CASCADE")
    user: OxydeUser | None = Field(default=None, db_nullable=False, db_on_delete="CASCADE")
    wanted: bool = Field(default=False)
    # When they last came, and left since. Neither: they have not come.
    joined_at: DateTimeUTC | None = Field(default=None)
    left_at: DateTimeUTC | None = Field(default=None)

    class Meta:
        is_table = True
        table_name = "room_people"
        indexes = [
            Index(("room_id", "user_id"), unique=True, name="ux_room_people_room_user"),
            Index(("user_id",), name="ix_room_people_user_id"),
        ]
