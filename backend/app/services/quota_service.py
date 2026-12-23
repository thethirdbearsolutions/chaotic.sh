"""How a person's weekly AI quota stands (CHT-2371, epic CHT-2361).

Sessions report what they read of their account's weekly limit, and
whoever is about to pick up a ticket gets one line about it. It informs;
nothing here refuses anything.

Used against gone is not enough to go by. A week can be 77% used with 90%
of it gone, *under* pace, and still run out three hours later at 8% an
hour. So the recent rate decides, and "go faster" is never said unless
that rate is known (tests/test_quota.py).

A free reset (it fills the week back up at once; the ordinary reset stays
where it is) is not on any gauge a session can read: a person has to say
so. While one is in hand nobody needs to slow down, and what is left
unused when it expires is lost, so its expiry is the deadline.
"""
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException

from app.db.transactions import atomic
from app.oxyde_models.quota import OxydeQuotaReading
from app.schemas.quota import QuotaReport, QuotaStatus

WEEK = timedelta(days=7)
HOUR = timedelta(hours=1)
DAY = timedelta(days=1)
# Past this a line asks for a fresh reading. At 8% an hour, half an hour
# is 4% of the week.
STALE_AFTER = timedelta(minutes=30)
# A reading this old no longer supports a forecast.
FORECAST_FROM = timedelta(hours=3)
# Older rows are deleted, and someone who stopped reporting this long ago
# is left alone.
KEEP = timedelta(days=14)
# Two reports of one reset can differ a little (one typed by hand).
SAME_RESET = HOUR
# Readings closer together than this are mostly rounding and lag.
AGREE_FOR = timedelta(minutes=10)
# The lookbacks a rate is taken over: this long for what is happening now,
# and a whole day so that nights count.
RECENT = timedelta(hours=3)
# Readings looked at: more than a day's worth at one per claim.
NEWEST = 200
# "Go faster" needs at least this much of the week going unused.
WORTH_USING = 10
# A drop this large within a week is a free reset being used.
A_RESET = 20
# With the ordinary reset this close, a free one that outlasts it is kept.
NOT_WORTH_IT = timedelta(hours=6)
# A free reset said to last longer than this is a mistyped date.
FREE_AT_MOST = timedelta(days=90)


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def format_when(at: datetime) -> str:
    return f"{at:%a} {at.day} {at:%b %H:%M} UTC"


def owner_id(user) -> str:
    """Whose account ``user`` counts for: an agent's owner, else itself."""
    return (user.parent_user_id if user.is_agent else None) or user.id


def _span(delta: timedelta) -> str:
    """A length of time, to the minute under three hours, else to the hour."""
    minutes = max(0, round(delta.total_seconds() / 60))
    if minutes < 60:
        return f"{minutes}m"
    if minutes < 180:
        hours, minutes = divmod(minutes, 60)
        return f"{hours}h {minutes}m" if minutes else f"{hours}h"
    days, hours = divmod(round(minutes / 60), 24)
    return " ".join(part for part in (f"{days}d" if days else "", f"{hours}h" if hours else "") if part)


def _this_week(rows: list[OxydeQuotaReading]) -> list[OxydeQuotaReading]:
    """The readings of the newest one's week that agree with each other,
    oldest first. ``rows`` is oldest first.

    The share only grows within a week, so a drop means that one of the
    readings is wrong: reported late from an old log entry, or mistyped.
    Kept is the longest run that never drops, so one stray reading changes
    nothing. But when lower readings after it agree with each other for a
    while, the share really dropped (a limit raised or reset early, or the
    high ones were wrong), and they are the ones to go by."""
    week = [r for r in rows if abs(r.resets_at - rows[-1].resets_at) <= SAME_RESET]
    run = _longest_run(week)
    while True:
        since = _longest_run(week[week.index(run[-1]) + 1:])
        if not since or since[-1].read_at - since[0].read_at < AGREE_FOR:
            return run
        run = since


def _longest_run(week: list[OxydeQuotaReading]) -> list[OxydeQuotaReading]:
    """The longest run that never drops; between equals, the one ending
    latest, then the one through the higher readings."""
    if not week:
        return []
    length, before = [], []
    for i, row in enumerate(week):
        fits = [j for j in range(i) if week[j].used_percent <= row.used_percent]
        best = max(fits, key=lambda j: (length[j], week[j].used_percent, j), default=None)
        length.append(1 if best is None else length[best] + 1)
        before.append(best)
    at = max(range(len(week)), key=lambda i: (length[i], i))
    run = []
    while at is not None:
        run.append(week[at])
        at = before[at]
    return run[::-1]


def _was_used(free: datetime | None, rows: list[OxydeQuotaReading]) -> bool:
    """Whether the free reset in hand has been used: the share was well
    above where it has now been for a while. Forgetting one too early only
    makes people careful; counting on one that is gone does harm. So this
    also forgets one that is stated again, with the same expiry, after
    such a drop."""
    run = _this_week(rows)
    return run[-1].read_at - run[0].read_at >= AGREE_FOR and any(
        r.free_reset_until == free and r.read_at < run[0].read_at
        and r.used_percent - run[0].used_percent >= A_RESET
        and abs(r.resets_at - run[0].resets_at) <= SAME_RESET
        for r in rows
    )


def _movement(run: list[OxydeQuotaReading], over: timedelta) -> tuple[float, timedelta] | None:
    """How far the share moved over the last ``over``, and how long that
    took; None when the readings are too close together to tell."""
    newest = run[-1]
    first = next(r for r in run if newest.read_at - r.read_at <= over)
    span = newest.read_at - first.read_at
    moved = newest.used_percent - first.used_percent
    if over > RECENT:
        enough = span >= RECENT
    else:
        enough = span >= HOUR or (moved >= 3 and span >= AGREE_FOR)
    return (moved, span) if enough else None


def describe(rows: list[OxydeQuotaReading], now: datetime, *, wished: bool = False) -> QuotaStatus:
    """``rows``: one person's readings, oldest first. ``wished``: the
    person has said how fast to go (CHT-2372), so the numbers stand
    without advice that could contradict it."""
    if not rows or now - rows[-1].read_at > KEEP:
        return QuotaStatus()
    run = _this_week(rows)
    newest = run[-1]
    used, resets_at, age = newest.used_percent, newest.resets_at, now - newest.read_at
    status = QuotaStatus(
        used_percent=used, resets_at=resets_at, read_at=newest.read_at, stale=age > STALE_AFTER,
    )
    free = rows[-1].free_reset_until
    if free is not None and free <= now:
        free = None
    status.free_reset_until = free
    if resets_at <= now:
        status.stale = True
        status.line = f"The week's quota reset at {format_when(resets_at)}; no reading since."
        return status

    if free and free > resets_at and resets_at - now < NOT_WORTH_IT:
        free = None
    until = min(resets_at, free) if free else resets_at
    left, to_go = 100 - used, until - now
    if left < 0.5 and free:
        status.line = (
            f"The week's quota is used up until {format_when(resets_at)} (in {_span(resets_at - now)}), but a free reset, "
            f"good until {format_when(free)}, fills it at once: ask the account's owner to use it."
        )
        return status
    if left < 0.5:
        status.line = f"The week's quota is used up until {format_when(resets_at)} (in {_span(to_go)})."
        return status

    gone = 100 * (1 - (resets_at - now) / WEEK)
    read = f" (read {_span(age)} ago)" if status.stale else ""
    text = [
        f"Week's quota: {used:.0f}% used{read}, {max(0, gone):.0f}% of the week gone. "
        f"{left:.0f}% left until {format_when(until)}"
        + (f", about {left / (to_go / DAY):.0f}% a day." if to_go > DAY else f" (in {_span(to_go)}).")
    ]

    if free:
        text.append(
            f"{'A' if wished else 'No need to slow down: a'} free reset, good until {format_when(free)}, "
            "fills the week again, "
            "unless it has been used by now."
        )
        if until == free and to_go <= DAY:
            text.append("What is left then is lost: ask the account's owner to use it just before.")
    if age <= FORECAST_FROM:
        text += _forecast(run, resets_at, now, status.stale, free, wished)
    status.line = " ".join(text)
    return status


def _forecast(
    run: list[OxydeQuotaReading], resets_at: datetime, now: datetime, stale: bool, free: datetime | None,
    wished: bool = False,
) -> list[str]:
    """What to do about the week, if the rate it is going at says anything.
    What is left is lost at the reset, or when a ``free`` one in hand
    expires if that is sooner.

    Readings are whole percents, so a movement is only known to a point
    either way: running out counts one less, going unused one more."""
    newest = run[-1]
    until = min(resets_at, free) if free else resets_at
    left, to_go = 100 - newest.used_percent, until - newest.read_at
    recent, day = _movement(run, RECENT), _movement(run, DAY)
    last_day = until - now <= DAY
    for movement in ([recent or day] if last_day else [recent, day]):
        if movement is None or movement[0] <= 1:
            continue
        moved, span = movement
        lasts = span * (left / (moved - 1))
        # A few hours' rate says nothing about the nights to come, so it
        # is trusted for a day; a longer one for the whole week.
        if span < 6 * HOUR and lasts > DAY:
            continue
        # Clearly before the reset: by an hour, and by a tenth of the time left.
        if to_go - lasts < max(HOUR, to_go / 10):
            continue
        at = newest.read_at + lasts
        when = f"about {format_when(at)}, {_span(resets_at - at)} before the reset" if at > now else "about now"
        if free:
            return [
                f"At the rate of the last {_span(span)} it runs out {when}: "
                "ask the account's owner to use the free reset then."
            ]
        return [
            f"At the rate of the last {_span(span)} it runs out {when}: "
            # Being stopped halfway is what does the harm, at any pace.
            + ("push work as you go, so that none is lost." if wished
               else "finish what's in hand before starting more.")
        ]
    movement = recent or day
    if last_day and movement is not None and not stale and until - now >= HOUR:
        moved, span = movement
        unused = left - (moved + 1) * (to_go / span)
        if unused >= WORTH_USING:
            return [
                f"At the rate of the last {_span(span)} at least {unused:.0f}% goes unused"
                + ("." if wished else ": if chosen work is waiting, go faster.")
            ]
    return []


class QuotaService:
    """Readings are kept per person; an agent reads and reports its owner's."""

    async def status(self, user, now: datetime | None = None, project_id: str | None = None) -> QuotaStatus:
        """How the week stands, after what its owner said about the pace
        (app.services.pace_service): for ``project_id`` the one wish that
        counts there, else every one that counts somewhere."""
        from app.services import pace_service
        from app.services.user_service import UserService

        now = now or _utcnow()
        rows = await self._rows(owner_id(user), now)
        paces = [
            p for p in await pace_service.PaceService().current(user, now)
            if not p.covered and (project_id is None or p.project_id in (None, project_id))
        ]
        if project_id is not None:
            # A project's own, when it still counts, was said after the one for everything.
            paces = paces[-1:]
        if not paces:
            return describe(rows, now)
        # A wish that holds wherever this is read takes the place of the
        # quota line's own advice; one for some projects only does not.
        everywhere = project_id is not None or paces[0].project_id is None
        status = describe(rows, now, wished=everywhere)
        owner = await UserService().get_by_id(owner_id(user))
        text = pace_service.lines(paces, owner.name)
        if status.line:
            text += [status.line] if everywhere else ["Elsewhere, go by the quota.", status.line]
        status.line = " ".join(text)
        return status

    async def next_reset(self, user, now: datetime) -> datetime | None:
        """When the week resets, if a reading has said so."""
        resets_at = describe(await self._rows(owner_id(user), now), now).resets_at
        return resets_at if resets_at and resets_at > now else None

    @staticmethod
    async def _rows(owner_id: str, now: datetime) -> list[OxydeQuotaReading]:
        """The newest readings, oldest first."""
        rows = await OxydeQuotaReading.objects.filter(
            user_id=owner_id, read_at__gte=now - KEEP,
        ).order_by("-read_at").limit(NEWEST).all()
        return rows[::-1]

    async def report(self, user, reading: QuotaReport, now: datetime | None = None) -> QuotaStatus:
        now = now or _utcnow()
        account = owner_id(user)
        resets_at = reading.resets_at
        if resets_at is None:
            last = await OxydeQuotaReading.objects.filter(user_id=account).order_by("-read_at").first()
            if last is None or last.resets_at <= now:
                raise HTTPException(422, "Say when the week resets too (resets_at): no reset still ahead is known.")
            resets_at = last.resets_at
        if resets_at <= now:
            raise HTTPException(422, "That reset has already passed, so this reading is from an earlier week.")
        if resets_at > now + WEEK + DAY:
            raise HTTPException(422, "That reset is more than a week ahead; report the weekly limit's reset.")
        free = reading.free_reset_until
        if free is not None and free > now + FREE_AT_MOST:
            raise HTTPException(422, "That free reset is more than 90 days ahead; check its expiry (free_reset_until).")
        async with atomic():
            await self._store(account, reading, resets_at, now)
        status = await self.status(user, now)
        if free is not None and free <= now:
            status.line += f" No free reset is counted: {format_when(free)} has passed."
        return status

    async def _store(self, owner_id: str, reading: QuotaReport, resets_at: datetime, now: datetime) -> None:
        # The delete comes first: it takes the write lock, so two reports at
        # once cannot lose what one of them says about a free reset.
        await OxydeQuotaReading.objects.filter(user_id=owner_id, read_at__lt=now - KEEP).delete()
        used = min(reading.used_percent, 100)
        rows = await self._rows(owner_id, now)
        last_two = rows[-2:]
        new = OxydeQuotaReading(user_id=owner_id, used_percent=used, resets_at=resets_at, read_at=now)
        free = reading.free_reset_until
        if free is None and rows and not _was_used(rows[-1].free_reset_until, [*rows, new]):
            free = rows[-1].free_reset_until
        if len(last_two) == 2 and all(
            r.used_percent == used and abs(r.resets_at - resets_at) <= SAME_RESET for r in last_two
        ):
            # When a level began and when it was last seen are enough.
            await OxydeQuotaReading.objects.filter(id=last_two[-1].id).update(read_at=now, free_reset_until=free)
        else:
            await OxydeQuotaReading.objects.create(
                user_id=owner_id, used_percent=used, resets_at=resets_at, read_at=now, free_reset_until=free,
            )
