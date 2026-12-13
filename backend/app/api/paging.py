"""Bounds for the offset paging parameters every list route takes (CHT-1861).

A ``skip`` or ``limit`` is bound into SQL as a 64-bit integer, so an
unbounded one past that range raised OverflowError (a 500), and a
negative one a ValueError. These bounds make either a 422 that names
the parameter. MAX_PAGE_NUMBER is far above any real page: no list here
holds two billion rows. A route that needs a tighter bound (the activity
feed's MAX_FEED_SKIP, a capped page size) declares its own.

The metadata sits in ``Annotated`` and each route keeps a real Python
default, so in-process callers (the MCP adapter, ADR-0005) still get a
plain int (CHT-1375).
"""
from typing import Annotated

from fastapi import Query

MAX_PAGE_NUMBER = 2**31 - 1

SkipParam = Annotated[int, Query(
    ge=0, le=MAX_PAGE_NUMBER, description="How many rows to skip before the page.",
)]
LimitParam = Annotated[int, Query(
    ge=0, le=MAX_PAGE_NUMBER, description="The most rows to return.",
)]
