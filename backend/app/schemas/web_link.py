"""Where a ticket or document is in the web app (CHT-1871).

A response that is, or is about, a ticket or a document carries `url`,
the address a person can open, so nobody has to guess how one is built.
The base is APP_BASE_URL, as in emails and push notifications.
"""
from typing import ClassVar
from urllib.parse import quote, urlsplit

from pydantic import model_validator

from app.config import get_settings
from app.utils.local_host import is_local_host


def web_base_url() -> str:
    return get_settings().app_base_url.rstrip("/")


def web_base_url_is_local() -> bool:
    """Whether those addresses open only on the server's own machine: the
    default, until APP_BASE_URL is set."""
    try:
        return is_local_host(urlsplit(web_base_url()).hostname)
    except ValueError:
        return False


def issue_url(identifier: str) -> str:
    return f"{web_base_url()}/issue/{quote(identifier, safe='')}"


def document_url(document_id: str) -> str:
    return f"{web_base_url()}/document/{quote(document_id, safe='')}"


class HasWebLink:
    """Mixin for a response with a ``url: str | None = None`` field, which
    it fills in: the ticket named by `web_link_issue`, else the document
    named by `web_link_document` (field names); None when neither is set.

    `web_link_requires` maps one of those fields to another that must be
    set too, for a row that can name something the reader is told nothing
    else about, or that is gone. The address is computed when the row is
    validated: a `url` passed in is replaced, and `model_copy` with another
    identifier keeps the old one."""

    web_link_issue: ClassVar[str | None] = "issue_identifier"
    web_link_document: ClassVar[str | None] = "document_id"
    web_link_requires: ClassVar[dict[str, str]] = {}

    def _web_link_field(self, field: str | None):
        # A row with no such field (one never about a document, say) has none.
        if not field or not getattr(self, self.web_link_requires.get(field, field), None):
            return None
        return getattr(self, field, None)

    @model_validator(mode="after")
    def _fill_web_link(self):
        if identifier := self._web_link_field(self.web_link_issue):
            self.url = issue_url(identifier)
        elif document_id := self._web_link_field(self.web_link_document):
            self.url = document_url(document_id)
        return self
