"""Where a ticket or document is in the web app (CHT-1871).

A response that is, or is about, a ticket or a document carries `url`,
the address a person can open, so nobody has to guess how one is built.
The base is APP_BASE_URL, as in emails and push notifications.
"""
from typing import ClassVar
from urllib.parse import quote

from pydantic import model_validator

from app.config import get_settings


def web_base_url() -> str:
    return get_settings().app_base_url.rstrip("/")


def issue_url(identifier: str) -> str:
    return f"{web_base_url()}/issue/{quote(identifier, safe='')}"


def document_url(document_id: str) -> str:
    return f"{web_base_url()}/document/{quote(document_id, safe='')}"


class HasWebLink:
    """Mixin for a response with a ``url: str | None = None`` field, which
    it fills in: the ticket named by `web_link_issue`, else the document
    named by `web_link_document` (field names); None when neither is set."""

    web_link_issue: ClassVar[str | None] = "issue_identifier"
    web_link_document: ClassVar[str | None] = "document_id"

    @model_validator(mode="after")
    def _fill_web_link(self):
        if self.web_link_issue and (identifier := getattr(self, self.web_link_issue)):
            self.url = issue_url(identifier)
        elif self.web_link_document and (document_id := getattr(self, self.web_link_document)):
            self.url = document_url(document_id)
        return self
