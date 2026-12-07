#!/usr/bin/env python3
"""Build the move library from the routine files and the hand-made catalog.

The catalog, data/exercise_catalog.json, says which segment names are the same
move. data/exercise_references.json links each move to a published definition,
or marks it as custom. This script checks both files, writes `exercise_id` into
every segment of every routine file, and writes data/exercises.json, the
library that other programs read.

Run:  python3 -I scripts/build_library.py             build; exit code 1 if the catalog has errors
      python3 -I scripts/build_library.py --summary   print every segment name with its usage, as JSON
"""
import json
import re
import statistics
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ROUTINES = ROOT / "data" / "routines"
CATALOG = ROOT / "data" / "exercise_catalog.json"
REFERENCES = ROOT / "data" / "exercise_references.json"
LIBRARY = ROOT / "data" / "exercises.json"

CATALOG_KEYS = {"id", "name", "aliases", "kind", "position", "end_position", "targets", "unilateral", "description"}
MAX_CUES = 8
MAX_VARIATIONS = 12


def load_routines() -> dict[Path, dict]:
    return {path: json.loads(path.read_text()) for path in sorted(ROUTINES.glob("*.json"))}


def top(values, limit: int) -> list:
    """Distinct values, most frequent first, ties in order of first use."""
    return [value for value, _ in Counter(values).most_common(limit)]


def summary(routines: dict[Path, dict]) -> list[dict]:
    by_name = defaultdict(list)
    for routine in routines.values():
        for segment in routine["segments"]:
            by_name[segment["name"]].append((routine["video_id"], segment))
    rows = []
    for name, uses in sorted(by_name.items()):
        segments = [segment for _, segment in uses]
        rows.append({
            "name": name,
            "segments": len(segments),
            "videos": len({video_id for video_id, _ in uses}),
            "positions": top((s["position"] for s in segments), 3),
            "kinds": top((s["kind"] for s in segments), 3),
            "modes": top((s["mode"] for s in segments), 4),
            "one_sided": any(s["side"] in ("left", "right", "side_a", "side_b") for s in segments),
            "targets": top((t for s in segments for t in s["targets"]), 4),
            "variations": top((s["variation"] for s in segments if s.get("variation")), 3),
            "descriptions": top((s["description"] for s in segments), 2),
        })
    return rows


def check_catalog(catalog: list[dict], used_names: set[str], enums: dict[str, set]) -> tuple[dict[str, str], list[str]]:
    errors = []
    name_to_id: dict[str, str] = {}
    seen_ids = set()
    for index, entry in enumerate(catalog):
        label = entry.get("id", f"entry {index}")
        if set(entry) != CATALOG_KEYS:
            errors.append(f"{label}: keys must be exactly {sorted(CATALOG_KEYS)}")
            continue
        if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", entry["id"]):
            errors.append(f"{label}: id must be lowercase words joined by hyphens")
        if entry["id"] in seen_ids:
            errors.append(f"{label}: id is used twice")
        seen_ids.add(entry["id"])
        if entry["kind"] not in enums["kind"]:
            errors.append(f"{label}: kind '{entry['kind']}' is not allowed")
        if entry["position"] not in enums["position"]:
            errors.append(f"{label}: position '{entry['position']}' is not allowed")
        if entry["end_position"] not in enums["position"]:
            errors.append(f"{label}: end_position '{entry['end_position']}' is not allowed")
        if not entry["targets"] or not set(entry["targets"]) <= enums["target"]:
            errors.append(f"{label}: targets must be a non-empty list of allowed values")
        if not isinstance(entry["unilateral"], bool):
            errors.append(f"{label}: unilateral must be true or false")
        if len(entry["description"]) < 20:
            errors.append(f"{label}: description is too short")
        for name in dict.fromkeys([entry["name"], *entry["aliases"]]):
            if name in name_to_id:
                errors.append(f"{label}: name '{name}' is also in {name_to_id[name]}")
            name_to_id[name] = entry["id"]
        unused = [alias for alias in entry["aliases"] if alias not in used_names]
        if unused:
            errors.append(f"{label}: aliases that no routine uses: {unused}")
        if not ({entry["name"], *entry["aliases"]} & used_names):
            errors.append(f"{label}: no routine uses this move")
    missing = sorted(used_names - set(name_to_id))
    if missing:
        errors.append(f"{len(missing)} segment names are not in the catalog: {missing}")
    return name_to_id, errors


def main() -> int:
    routines = load_routines()
    if "--summary" in sys.argv:
        json.dump(summary(routines), sys.stdout, indent=1, ensure_ascii=False)
        return 0

    schema = json.loads((ROOT / "schema" / "routine.schema.json").read_text())
    segment_schema = schema["$defs"]["segment"]["properties"]
    enums = {
        "kind": set(segment_schema["kind"]["enum"]),
        "position": set(segment_schema["position"]["enum"]),
        "target": set(schema["$defs"]["target"]["enum"]),
    }
    catalog = json.loads(CATALOG.read_text())
    used_names = {s["name"] for r in routines.values() for s in r["segments"]}
    name_to_id, errors = check_catalog(catalog, used_names, enums)
    references = json.loads(REFERENCES.read_text())
    catalog_ids = {entry["id"] for entry in catalog}
    for exercise_id in sorted(catalog_ids - set(references)):
        errors.append(f"{exercise_id}: no entry in {REFERENCES.name}")
    for exercise_id in sorted(set(references) - catalog_ids):
        errors.append(f"{exercise_id}: is in {REFERENCES.name} but not in the catalog")
    for exercise_id, reference in references.items():
        if reference.get("status") not in ("standard", "variation", "custom"):
            errors.append(f"{exercise_id}: reference status must be standard, variation or custom")
    if errors:
        for error in errors:
            print(f"- {error}")
        print(f"{len(errors)} errors. Nothing was written.")
        return 1

    uses = defaultdict(list)
    for path, routine in routines.items():
        segments = []
        for segment in routine["segments"]:
            exercise_id = name_to_id[segment["name"]]
            uses[exercise_id].append((routine["video_id"], segment))
            # Rebuild the segment so that exercise_id sits right after name.
            rebuilt = {}
            for key, value in segment.items():
                if key != "exercise_id":
                    rebuilt[key] = value
                if key == "name":
                    rebuilt["exercise_id"] = exercise_id
            segments.append(rebuilt)
        routine["segments"] = segments
        path.write_text(json.dumps(routine, indent=2, ensure_ascii=False) + "\n")

    library = []
    for entry in catalog:
        entry_uses = uses[entry["id"]]
        segments = [segment for _, segment in entry_uses]
        durations = [s["end_s"] - s["start_s"] for s in segments]
        reps = [s["reps"] for s in segments if s["reps"]]
        library.append({
            **entry,
            "reference": references[entry["id"]],
            "usage": {
                "segments": len(segments),
                "videos": len({video_id for video_id, _ in entry_uses}),
                "total_s": sum(durations),
                "median_s": round(statistics.median(durations)),
                "modes": dict(Counter(s["mode"] for s in segments).most_common()),
                "median_reps": round(statistics.median(reps)) if reps else None,
            },
            "variations": top((s["variation"] for s in segments if s.get("variation")), MAX_VARIATIONS),
            "cues": top((cue for s in segments for cue in s["cues"]), MAX_CUES),
            "video_ids": sorted({video_id for video_id, _ in entry_uses}),
        })
    library.sort(key=lambda e: (-e["usage"]["segments"], e["id"]))
    LIBRARY.write_text(json.dumps(library, indent=1, ensure_ascii=False) + "\n")
    print(f"{len(library)} moves from {len(used_names)} segment names, "
          f"{sum(len(u) for u in uses.values())} segments in {len(routines)} routines")
    return 0


if __name__ == "__main__":
    sys.exit(main())
