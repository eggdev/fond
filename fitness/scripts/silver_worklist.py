"""Write worklists for the writers of the silver tier's hand-written fields.

    python3 -I scripts/silver_worklist.py --out DIR [--size 45]

Reads data/silver/exercises.json (run scripts/build_silver.py first) and the
three sources. Writes DIR/batch-NN.json, each with about --size silver
exercises, and DIR/index.json with every silver id, its name and its batch.

Each entry holds what a writer needs without opening the sources: the silver
id, name, aliases, related ids, animation status, and per source exercise the
facts that source states. Gym entries also list up to 5 exercises that the
gym's workouts give as alternatives to it (in either direction), as silver
ids with counts. No field whose name ends in _source is copied.

Batches keep relatives together: the exercises are sorted by main implement,
then by kind, then by name, and cut into batches of nearly equal size.
Standard library only; two runs give the same files.
"""
import argparse
import json
import math
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SILVER = ROOT / "data" / "silver" / "exercises.json"
PLAYLIST = ROOT / "data" / "exercises.json"
MOBILITY_MOVES = ROOT / "data" / "sources" / "mobility-bundle" / "moves"
GYM = ROOT / "data" / "sources" / "sugarwod-catalyst"

# Main implement of an exercise, in this order of precedence. Words are the
# sources' own equipment words, lower case.
IMPLEMENTS = [
    ("barbell", ["barbell", "ez bar", "landmine", "barbell or dumbbell", "barbell or plate", "barbell or pvc"]),
    ("dumbbell", ["dumbbell", "dumbbell or kettlebell", "kettlebell or dumbbell", "dumbbell or band"]),
    ("kettlebell", ["kettlebell"]),
    ("medicine ball", ["medicine ball", "ball", "stability ball"]),
    ("sandbag or sled", ["sandbag", "sled"]),
    ("other weight", ["weight", "plate", "plates", "weighted vest", "weight vest"]),
    ("machine", ["rower", "bike", "bike erg", "echo bike", "assault bike", "assault runner", "ski erg",
                 "cable", "cable machine", "ghd", "ghd or back extension bench", "reverse hyper"]),
    ("band", ["band"]),
    ("rings, bar or rope", ["rings", "rings or bar", "pull up bar", "bar", "rope", "pegboard", "parallel bars",
                            "parallettes"]),
    ("jump rope", ["jump rope"]),
    ("box, bench or step", ["box", "bench", "box or bench", "step", "plate or step", "chair", "couch", "wedge"]),
    ("wall", ["wall", "box or wall"]),
    ("small props", ["pvc", "foam roller", "sliders", "abmat", "other"]),
]
IMPLEMENT_OF = {word: n for n, (_, words) in enumerate(IMPLEMENTS) for word in words}
NO_EQUIPMENT = len(IMPLEMENTS)

GYM_KIND = {"bodyweight": "strength", "core": "strength", "mobility": "mobility", "gymnastics": "skill",
            "monostructural": "cardio", "machine": "cardio"}


def drop_source_text(value):
    """A copy without any key that ends in _source."""
    if isinstance(value, dict):
        return {k: drop_source_text(v) for k, v in value.items() if not k.endswith("_source")}
    if isinstance(value, list):
        return [drop_source_text(v) for v in value]
    return value


def gym_alternatives(workouts: dict, silver_of: dict) -> dict:
    """{gym id: Counter(silver id)} of the alternatives seen with each gym exercise, both ways."""
    seen = defaultdict(Counter)
    for workout in workouts["workouts"]:
        for block in workout.get("blocks", []):
            for item in block.get("items", []):
                main = item.get("exercise_id")
                for alt in item.get("alternatives", []):
                    other = alt.get("exercise_id")
                    if not main or not other or main == other:
                        continue
                    if silver_of.get(other) != silver_of.get(main):
                        seen[main][silver_of[other]] += 1
                        seen[other][silver_of[main]] += 1
    return seen


def facts(source: str, raw: dict, alternatives: Counter | None) -> dict:
    if source == "playlist":
        usage = raw.get("usage", {})
        out = {k: raw.get(k) for k in ("kind", "position", "end_position", "targets", "unilateral", "description",
                                       "cues")}
        out["usage"] = {k: usage[k] for k in ("modes", "median_s", "median_reps", "segments", "videos") if k in usage}
        out["variations"] = raw.get("variations", [])
    elif source == "mobility-bundle":
        out = {k: raw.get(k) for k in ("kind", "position", "end_position", "targets", "equipment", "unilateral",
                                       "mode", "rep_s", "description", "cues")}
    else:
        out = {k: raw.get(k) for k in ("category", "equipment", "unilateral", "measures", "common_loads", "in_kinds",
                                       "use_count")}
        out["alternatives_seen"] = [{"id": sid, "count": n}
                                    for sid, n in sorted((alternatives or Counter()).items(),
                                                         key=lambda kv: (-kv[1], kv[0]))[:5]]
    return drop_source_text(out)


def sort_key(entry: dict) -> tuple:
    implement, kind = NO_EQUIPMENT, ""
    for s in entry["sources"]:
        f = s["facts"]
        for word in f.get("equipment") or []:
            implement = min(implement, IMPLEMENT_OF.get(word.lower(), len(IMPLEMENTS) - 1))
    for source in ("playlist", "mobility-bundle", "sugarwod-catalyst"):
        for s in entry["sources"]:
            if s["source"] == source and not kind:
                f = s["facts"]
                kind = f.get("kind") or GYM_KIND.get(f.get("category"), f.get("category") or "")
    return (implement, kind, entry["name"].casefold(), entry["id"])


def build_entries(silver: dict) -> list:
    playlist = {e["id"]: e for e in json.loads(PLAYLIST.read_text())}
    cards = {p.stem: json.loads(p.read_text()) for p in sorted(MOBILITY_MOVES.glob("*.json"))}
    gym = {e["id"]: e for e in json.loads((GYM / "exercises.json").read_text())["exercises"]}
    raw = {"playlist": playlist, "mobility-bundle": cards, "sugarwod-catalyst": gym}
    silver_of = {s["id"]: r["id"] for r in silver["exercises"] for s in r["sources"]
                 if s["source"] == "sugarwod-catalyst"}
    alternatives = gym_alternatives(json.loads((GYM / "workouts.json").read_text()), silver_of)

    entries = []
    for r in silver["exercises"]:
        entries.append({
            "id": r["id"],
            "name": r["name"],
            "aliases": r["aliases"],
            "related": r["related"],
            "animation": r["animation"]["status"],
            "sources": [{"source": s["source"], "id": s["id"],
                         "name": raw[s["source"]][s["id"]]["name"],
                         "facts": facts(s["source"], raw[s["source"]][s["id"]], alternatives.get(s["id"]))}
                        for s in r["sources"]],
        })
    entries.sort(key=sort_key)
    return entries


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--out", type=Path, required=True, help="directory for batch-NN.json and index.json")
    parser.add_argument("--size", type=int, default=45, help="about this many exercises per batch")
    args = parser.parse_args(argv)
    if not SILVER.exists():
        print(f"{SILVER} is missing; run python3 -I scripts/build_silver.py first", file=sys.stderr)
        return 1
    entries = build_entries(json.loads(SILVER.read_text()))
    count = max(1, math.ceil(len(entries) / args.size))
    base, extra = divmod(len(entries), count)
    args.out.mkdir(parents=True, exist_ok=True)
    for old in args.out.glob("batch-*.json"):
        old.unlink()
    index, start = [], 0
    for n in range(1, count + 1):
        size = base + (1 if n <= extra else 0)
        batch = entries[start:start + size]
        start += size
        doc = {"batch": n, "count": len(batch), "exercises": batch}
        (args.out / f"batch-{n:02d}.json").write_text(json.dumps(doc, indent=1, ensure_ascii=False) + "\n")
        index += [{"id": e["id"], "name": e["name"], "batch": n} for e in batch]
    index.sort(key=lambda e: e["id"])
    (args.out / "index.json").write_text(json.dumps(index, indent=1, ensure_ascii=False) + "\n")
    print(f"wrote {count} batches of {base} to {base + (1 if extra else 0)} exercises and index.json to {args.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
