"""Has this run away? The same answer on a slow machine as on a fast one.

A limit in seconds measures the machine: a busy one, or an older Python with
coverage on, goes past it with nothing wrong. This runs the same work at two
sizes, one after the other, and looks at how the cost grows. A machine half as
fast is half as fast at both.

Where the code can say how much it did (steps, rows, characters), count that
instead: it needs no clock at all. For the cli and backend suites; the web
apps' is run-away.js.
"""
from __future__ import annotations

import gc
import signal
import time
from collections.abc import Callable


class RanAway(AssertionError):
    pass


def _cost(work: Callable[[], object], stop_after: float | None = None) -> float:
    """CPU seconds, so that waiting for a busy machine costs nothing. Past
    `stop_after` the work is stopped, not waited for: a regular expression
    that has run away can take hours.

    This thread's own clock: while a timer runs on the process's, Linux only
    moves that one on every few milliseconds, which is most of what is timed."""
    def stop(signum, frame):
        raise RanAway

    collects = gc.isenabled()
    gc.disable()
    previous = signal.signal(signal.SIGPROF, stop) if stop_after else None
    began = time.thread_time()
    try:
        if stop_after:
            signal.setitimer(signal.ITIMER_PROF, stop_after)
        work()
    except RanAway:
        pass  # what it had cost by then is the answer
    finally:
        cost = time.thread_time() - began
        if stop_after:
            signal.setitimer(signal.ITIMER_PROF, 0)
            signal.signal(signal.SIGPROF, previous)
        if collects:
            gc.enable()
    return cost


def assert_keeps_pace(prepare: Callable[[int], Callable[[], object]], small: int, large: int) -> None:
    """The work ``prepare(n)`` returns costs in proportion to `n`, or less.

    From `small` to `large`, k times the size, work in proportion costs k
    times as much and work that has run away at least k * k. The line is
    halfway between, k ** 1.5, so choose sizes far apart: at k = 16 a
    measurement has to be wrong by four times to give the wrong answer.
    `small` has to be small enough to finish even when the code is broken.
    A busy moment is measured again; what has run away does so every time.
    """
    times = large / small
    allowed = times ** 1.5
    assert times >= 8, "the two sizes are too close to tell"
    little, much = prepare(small), prepare(large)
    seen = []
    for _ in range(3):
        base = min(_cost(little) for _ in range(5))
        # The timer only stops it: it counts in ticks, so it is set well past the line.
        grew = _cost(much, stop_after=2 * allowed * base + 1) / base
        if grew < allowed:
            return
        seen.append(f"{grew:.0f}")
    raise RanAway(
        f"{times:.0f} times the work cost {', then '.join(seen)} times as much "
        f"(stopped there, if it was still running); up to {allowed:.0f} is in proportion")
