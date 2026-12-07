"""Which silver exercises an equipment profile allows.

    python3 -I scripts/silver_available.py [--profile PATH] [--json]

Prints, for the profile: how many of the exercises in data/silver/exercises.json are available, by block kind, by
region and by main pattern; how many available exercises have an animation; and, for the unavailable ones, the
equipment that would open the most exercises ("buy one item": the item added in the count the exercises need,
everything else unchanged) and the missing sets that block the most exercises.

An exercise is available when at least one of its equipment options has every item in the profile with a count
at least as high (data/silver/block_kinds.json, equipment_counts_as, lets some items stand in for others).

--json prints the available exercises as [{"id", "option"}]: option is the index of the first equipment option
the profile allows, or null for an exercise that needs no equipment. The profile defaults to
profile/equipment.json, else the example profile with a warning. Standard library only; deterministic.
"""
import argparse
import json
import sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from session_rules import (Data, InputError, counts_as_rule, first_allowed_option, load_profile,  # noqa: E402
                           missing_items, profile_path)

TOP = 10


def availability(data: Data, counts: dict) -> dict:
    """{id: option index or None} of the available exercises, in the order of exercises.json."""
    counts_as = counts_as_rule(data.rules)
    out = {}
    for eid, e in data.exercises.items():
        ok, option = first_allowed_option(e, counts, counts_as)
        if ok:
            out[eid] = option
    return out


def buy_one(data: Data, counts: dict, available: dict) -> list:
    """[(item, count to own, exercises it opens)] for each item, the most first."""
    counts_as = counts_as_rule(data.rules)
    blocked = [e for eid, e in data.exercises.items() if eid not in available]
    rows = []
    for item in data.vocab["equipment"]:
        need = max((n["count"] for e in blocked for o in e["equipment"] for n in o if n["item"] == item), default=0)
        if need <= counts.get(item, 0):
            continue
        trial = dict(counts, **{item: need})
        opened = sum(first_allowed_option(e, trial, counts_as)[0] for e in blocked)
        if opened:
            rows.append((item, need, opened))
    rows.sort(key=lambda r: (-r[2], r[0]))
    return rows


def missing_sets(data: Data, counts: dict, available: dict) -> Counter:
    """For each unavailable exercise, the smallest set of missing items over its options."""
    counts_as = counts_as_rule(data.rules)
    sets = Counter()
    for eid, e in data.exercises.items():
        if eid in available:
            continue
        best = min((tuple(sorted(item for item, _, _ in missing_items(o, counts, counts_as))) for o in e["equipment"]),
                   key=lambda s: (len(s), s))
        sets[" + ".join(best)] += 1
    return sets


def report(data: Data, counts: dict, path: Path) -> str:
    available = availability(data, counts)
    exs = data.exercises
    total = len(exs)
    lines = [f"profile: {path}", f"available: {len(available)} of {total} exercises", "", "by block kind (available / all):"]
    for kind in data.vocab["block_kinds"]:
        all_n = sum(kind in e["fits"] for e in exs.values())
        ok_n = sum(kind in exs[i]["fits"] for i in available)
        lines.append(f"  {kind:<14} {ok_n:>4} / {all_n}")
    lines.append("by region (available / all):")
    for region in ("upper", "lower", "core", "full"):
        all_n = sum(e["region"] == region for e in exs.values())
        ok_n = sum(exs[i]["region"] == region for i in available)
        lines.append(f"  {region:<14} {ok_n:>4} / {all_n}")
    lines.append("by main pattern (available / all):")
    for pattern in data.vocab["patterns"]:
        all_n = sum(e["patterns"][:1] == [pattern] for e in exs.values())
        ok_n = sum(exs[i]["patterns"][:1] == [pattern] for i in available)
        if all_n:
            lines.append(f"  {pattern:<16} {ok_n:>4} / {all_n}")
    status = Counter(exs[i]["animation"]["status"] for i in available)
    lines.append(f"with an animation: {status['done'] + status['approximate']} of {len(available)} available "
                 f"({status['done']} done, {status['approximate']} approximate)")
    lines.append("")
    lines.append(f"buy one item (top {TOP}): the item, the count to own, the exercises it would open")
    for item, need, opened in buy_one(data, counts, available)[:TOP]:
        lines.append(f"  {item:<16} {need:>2}  +{opened}")
    lines.append(f"missing sets that block the most exercises (top {TOP}):")
    for items, n in sorted(missing_sets(data, counts, available).items(), key=lambda kv: (-kv[1], kv[0]))[:TOP]:
        lines.append(f"  {items:<34} {n:>4}")
    return "\n".join(lines)


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--profile", help="equipment profile (default profile/equipment.json, else the example)")
    parser.add_argument("--json", action="store_true", help="print the available ids and option indexes as JSON")
    args = parser.parse_args(argv)
    path, note = profile_path(args.profile)
    if note:
        print(note, file=sys.stderr)
    try:
        data = Data()
        counts, warnings = load_profile(path, data)
    except InputError as error:
        print(f"cannot read the data: {error}", file=sys.stderr)
        return 2
    for w in warnings:
        print(f"warning: {w}", file=sys.stderr)
    if args.json:
        print(json.dumps([{"id": i, "option": o} for i, o in availability(data, counts).items()], indent=1))
    else:
        print(report(data, counts, path))
    return 0


if __name__ == "__main__":
    sys.exit(main())
