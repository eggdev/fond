"""Build data/silver/position_transitions.json: how one body position leads to another.

    python3 -I scripts/build_position_transitions.py [--check]

For every ordered pair of positions in data/silver/vocab.json the output holds
`{seconds, natural, basis, ...}`:

- `natural`: the change is direct; a person moves from one position to the
  other without passing through a third one (standing to deep_squat: yes;
  supine to standing: no, it goes through seated).
- `seconds`: how long the change takes. For a change that is not natural it is
  the time of the quickest chain of natural changes, and `via` lists the
  positions in between (empty when none is known).
- `basis`: `same` (the position does not change), `observed` (the change is
  common in the playlist videos), `judgement` (a hand-written decision in
  data/silver/curation/position_judgement.json, which wins over the videos) or
  `derived` (not observed and not judged: not natural).

The observed part comes from `position_changes` in data/transitions.json (the
end position of one video segment and the start position of the next, with
counts). A change is observed as natural when it happens at least MIN_COUNT
times in at least MIN_VIDEOS different videos. Its seconds are OBSERVED_BASE_S
plus the median pause between the two segments, at most OBSERVED_MAX_S: in the
videos the change happens in the first seconds of the next segment.

The playlist has no hanging, support, inverted, on_bench, on_machine or
deep_squat positions, and it has few changes out of side-lying or prone. The
judgement file fills those in. Standard library only; two runs give the same
file. --check only compares the output with the file on disk (exit 1 when they
differ).
"""
import argparse
import heapq
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VOCAB = ROOT / "data" / "silver" / "vocab.json"
TRANSITIONS = ROOT / "data" / "transitions.json"
JUDGEMENT = ROOT / "data" / "silver" / "curation" / "position_judgement.json"
OUT = ROOT / "data" / "silver" / "position_transitions.json"

MIN_COUNT = 3
MIN_VIDEOS = 2
OBSERVED_BASE_S = 2
OBSERVED_MAX_S = 6
# A pair with no chain of natural changes (only "other" has none).
UNKNOWN_S = 10


class BuildError(Exception):
    pass


def observed(transitions: dict, positions: list) -> dict:
    """{(from, to): row} of the observed changes between two different vocab positions."""
    rows = {}
    for row in transitions["position_changes"]:
        a, b = row["from"], row["to"]
        if a == b:
            continue
        if a not in positions or b not in positions:
            raise BuildError(f"position transitions failed: {a!r} or {b!r} in data/transitions.json "
                             "is not a word of vocab.json positions")
        rows[(a, b)] = row
    return rows


def judgements(doc: dict, positions: list) -> dict:
    out = {}
    errors = []
    for n, j in enumerate(doc["pairs"]):
        a, b = j.get("from"), j.get("to")
        where = f"position_judgement.json pair {n} ({a} -> {b})"
        if a not in positions or b not in positions:
            errors.append(f"{where}: unknown position")
        elif a == b:
            errors.append(f"{where}: a position does not change into itself")
        elif (a, b) in out:
            errors.append(f"{where}: the pair is judged twice")
        elif not isinstance(j.get("natural"), bool) or not j.get("why"):
            errors.append(f"{where}: needs natural (true or false) and why")
        elif j["natural"] and not (isinstance(j.get("seconds"), int) and 1 <= j["seconds"] <= 15):
            errors.append(f"{where}: a natural change needs seconds, a whole number from 1 to 15")
        else:
            out[(a, b)] = j
    if errors:
        raise BuildError("position transitions failed:\n  " + "\n  ".join(errors))
    return out


def quickest(edges: dict, positions: list, start: str, goal: str):
    """(seconds, [positions in between]) of the quickest chain of natural changes, or None.
    Ties go to fewer changes, then to the alphabetically first chain, so the result is fixed."""
    heap = [(0, 0, [start])]
    done = set()
    while heap:
        seconds, steps, path = heapq.heappop(heap)
        here = path[-1]
        if here == goal:
            return seconds, path[1:-1]
        if here in done:
            continue
        done.add(here)
        for there in positions:
            if there not in done and (here, there) in edges:
                heapq.heappush(heap, (seconds + edges[(here, there)], steps + 1, path + [there]))
    return None


def build(vocab: dict, transitions: dict, judgement_doc: dict) -> dict:
    positions = list(vocab["positions"])
    seen = observed(transitions, positions)
    judged = judgements(judgement_doc, positions)

    direct = {}
    for a in positions:
        for b in positions:
            if a == b:
                direct[(a, b)] = {"seconds": 0, "natural": True, "basis": "same"}
                continue
            entry = {}
            row = seen.get((a, b))
            if row:
                entry["count"], entry["videos"] = row["count"], row["videos"]
            if (a, b) in judged:
                j = judged[(a, b)]
                entry.update({"natural": j["natural"], "basis": "judgement", "why": j["why"]})
                if j["natural"]:
                    entry["seconds"] = j["seconds"]
            elif row and row["count"] >= MIN_COUNT and row["videos"] >= MIN_VIDEOS:
                entry.update({"natural": True, "basis": "observed",
                              "seconds": min(OBSERVED_MAX_S, OBSERVED_BASE_S + row["median_gap_s"])})
            else:
                entry.update({"natural": False, "basis": "derived"})
            direct[(a, b)] = entry

    edges = {k: v["seconds"] for k, v in direct.items() if v["natural"] and k[0] != k[1]}
    pairs = {}
    for a in positions:
        pairs[a] = {}
        for b in positions:
            entry = direct[(a, b)]
            if not entry["natural"]:
                found = quickest(edges, positions, a, b)
                entry["seconds"], entry["via"] = (found if found else (UNKNOWN_S, []))
            ordered = {"seconds": entry["seconds"], "natural": entry["natural"], "basis": entry["basis"]}
            for key in ("via", "count", "videos", "why"):
                if key in entry:
                    ordered[key] = entry[key]
            pairs[a][b] = ordered
    return {
        "about": ("How long a change from one body position (the outer key) to another (the inner key) takes, and "
                  "whether it is natural: a direct change with no third position in between. A flow may only "
                  "chain natural changes. Made by scripts/build_position_transitions.py from data/transitions.json "
                  "and data/silver/curation/position_judgement.json; do not edit by hand. See data/silver/SILVER.md, "
                  "'Blocks, plans and the checker'."),
        "rule": {"min_count": MIN_COUNT, "min_videos": MIN_VIDEOS, "observed_base_s": OBSERVED_BASE_S,
                 "observed_max_s": OBSERVED_MAX_S, "unknown_s": UNKNOWN_S},
        "positions": positions,
        "pairs": pairs,
    }


def render(doc: dict) -> str:
    return json.dumps(doc, indent=1, ensure_ascii=False) + "\n"


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--check", action="store_true", help="compare with the file on disk; write nothing")
    args = parser.parse_args(argv)
    try:
        doc = build(json.loads(VOCAB.read_text()), json.loads(TRANSITIONS.read_text()),
                    json.loads(JUDGEMENT.read_text()))
    except BuildError as error:
        print(error, file=sys.stderr)
        return 1
    text = render(doc)
    if args.check:
        same = OUT.exists() and OUT.read_text() == text
        print(f"{OUT} is {'up to date' if same else 'out of date: run scripts/build_position_transitions.py'}")
        return 0 if same else 1
    OUT.write_text(text)
    natural = sum(v["natural"] for row in doc["pairs"].values() for k, v in row.items())
    print(f"wrote {OUT}: {len(doc['positions'])} positions, {natural} natural ordered pairs (with the same position)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
