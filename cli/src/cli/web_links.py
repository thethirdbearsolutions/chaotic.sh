"""Links the server built, as this machine can open them.

The server builds every link from APP_BASE_URL, whose default is
http://localhost:24267. A server that never set it hands out links that
only its own machine can open, though this client reached it at a real
address (CHT-1822, CHT-1871).
"""
from urllib.parse import urlsplit

from .local_host import is_local_host

_PAGES = ("/issue/", "/document/")


def _here(web_url: str | None) -> str | None:
    """The origin of ``web_url``, or None when it is no use for a link:
    itself local-only, or not an address."""
    try:
        here = urlsplit(web_url or "")
        host, port = here.hostname, here.port
    except ValueError:
        return None
    if here.scheme not in ("http", "https") or not host or is_local_host(host):
        return None
    # Rebuilt from parsed values: no credentials, no path. The web UI is
    # served at the root.
    host = f"[{host}]" if ":" in host else host
    return f"{here.scheme}://{host}" + (f":{port}" if port is not None else "")


def reachable_link(link: str, web_url: str | None) -> str:
    """``link``, moved to ``web_url``'s origin when it names a local-only
    host (is_local_host) and ``web_url`` does not. Only its path is kept."""
    try:
        parsed = urlsplit(link)
        host = parsed.hostname
    except ValueError:
        return link
    here = _here(web_url)
    if here is None or not is_local_host(host):
        return link
    return f"{here}{parsed.path}"


def reachable_answer(answer, web_url: str | None):
    """A server's answer with each ticket's and document's `url`, and
    `web_base_url`, corrected by the same rule, in place."""
    here = _here(web_url)
    if here is None:
        return answer
    waiting = [answer]
    while waiting:
        value = waiting.pop()
        if isinstance(value, list):
            waiting.extend(value)
        elif isinstance(value, dict):
            waiting.extend(value.values())
            url = value.get("url")
            if isinstance(url, str):
                fixed = reachable_link(url, here)
                if fixed != url and fixed[len(here):].startswith(_PAGES):
                    value["url"] = fixed
            if value.get("web_base_url_is_local") and isinstance(value.get("web_base_url"), str):
                value.update(web_base_url=here, web_base_url_is_local=False)
    return answer
