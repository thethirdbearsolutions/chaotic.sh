#!/usr/bin/env python3
"""Ask everybody not to merge into main for a while (CHT-2702).

    just hold-main "the release, CHT-1234"            # for two hours
    just hold-main "the release, CHT-1234" --hours 4  # again to hold it longer
    just hold-main --lift

`just before-merge` refuses until it ends. This is public: name the ticket,
which says who to ask, and nobody.
"""
import argparse
import subprocess
import sys
from datetime import datetime, timedelta, timezone

import main_state


def main() -> int:
    parser = argparse.ArgumentParser(description="Ask everybody not to merge into main for a while.")
    parser.add_argument("why", nargs="?", help="what for, with its ticket; everybody can read it")
    parser.add_argument("--hours", type=float, default=2, help="how long, at most 12 (2)")
    parser.add_argument("--lift", action="store_true", help="end the hold")
    args = parser.parse_args()
    why = (args.why or "").strip()
    if bool(why) == args.lift:
        parser.error("say why, or --lift")
    if not 0 < args.hours <= 12:
        parser.error("--hours is more than 0 and at most 12: a hold ends by itself, so hold it again if you need longer")
    before = main_state.held()
    if before and args.lift:
        print(f"Lifting this: {before.why} (said {before.when})")
    elif before and before.why != why:
        sys.exit(f"{before}\nThere is one hold at a time. To hold it longer, give the same reason.")
    elif before and before.until > datetime.now(timezone.utc) + timedelta(hours=args.hours):
        sys.exit(f"{before}\nThat is later than you ask for. To end it sooner, --lift it first.")
    done = main_state.add(main_state.HOLDS, "lifted") if args.lift else main_state.hold(why, args.hours)
    if not done:
        sys.exit("That could not be pushed, so nobody else can see it.")
    print(main_state.held() or "main isn't held.")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except subprocess.CalledProcessError as e:
        sys.exit(f"git {e.cmd[1]} failed.")
