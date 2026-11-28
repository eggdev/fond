#!/usr/bin/env python3
"""Build the transition map from the routine files.

A transition is what the instructor does between two consecutive segments of
one video. This script counts them and writes data/transitions.json:

- `pairs`: move A was followed by move B. How often, in how many videos, and
  the usual pause between them.
- `position_changes`: the body position at the end of one segment and at the
  start of the next. How often each change happens and how long it takes.

A workout generator uses this to order moves the way the instructor does, and
to avoid position changes that never happen in the videos.

Run after build_library.py:  python3 -I scripts/build_transitions.py
"""
import json
import statistics
import sys
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ROUTINES = ROOT / "data" / "routines"
LIBRARY = ROOT / "data" / "exercises.json"
OUT = ROOT / "data" / "transitions.json"


def end_position(segment: dict, move: dict) -> str:
    """The body position when the segment ends.

    Most moves end where they start, so the segment's own position is used.
    A move that travels (for example "Downward Dog to Plank") ends in the
    move's end_position.
    """
    if move["end_position"] != move["position"]:
        return move["end_position"]
    return segment["position"]


def stats(rows: list[tuple[str, int]]) -> dict:
    gaps = [gap for _, gap in rows]
    return {
        "count": len(rows),
        "videos": len({video_id for video_id, _ in rows}),
        "median_gap_s": round(statistics.median(gaps)),
        "max_gap_s": max(gaps),
    }


def main() -> int:
    library = {move["id"]: move for move in json.loads(LIBRARY.read_text())}
    pairs = defaultdict(list)
    position_changes = defaultdict(list)
    for path in sorted(ROUTINES.glob("*.json")):
        routine = json.loads(path.read_text())
        segments = routine["segments"]
        for current, following in zip(segments, segments[1:]):
            gap = following["start_s"] - current["end_s"]
            row = (routine["video_id"], gap)
            pairs[(current["exercise_id"], following["exercise_id"])].append(row)
            from_position = end_position(current, library[current["exercise_id"]])
            position_changes[(from_position, following["position"])].append(row)

    result = {
        "position_changes": sorted(
            ({"from": a, "to": b, **stats(rows)} for (a, b), rows in position_changes.items()),
            key=lambda r: (r["from"], -r["count"], r["to"]),
        ),
        "pairs": sorted(
            ({"from": a, "to": b, **stats(rows)} for (a, b), rows in pairs.items()),
            key=lambda r: (-r["count"], r["from"], r["to"]),
        ),
    }
    OUT.write_text(json.dumps(result, indent=1) + "\n")
    total = sum(r["count"] for r in result["pairs"])
    print(f"{total} transitions, {len(result['pairs'])} distinct move pairs, "
          f"{len(result['position_changes'])} distinct position changes")
    return 0


if __name__ == "__main__":
    sys.exit(main())
