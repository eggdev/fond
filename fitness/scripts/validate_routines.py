#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = ["jsonschema>=4"]
# ///
"""Check routine files against schema/routine.schema.json and the timeline rules.

Run:  uv run scripts/validate_routines.py                 (all files in data/routines)
      uv run scripts/validate_routines.py VIDEO_ID ...    (only these videos)
Exit code 0 means every checked file is valid.
"""
import json
import sys
from pathlib import Path

from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parent.parent
ROUTINES = ROOT / "data" / "routines"

# A segment shorter than this is almost always a mistake in the times.
MIN_SEGMENT_S = 3


def check(path: Path, validator: Draft202012Validator, videos: dict) -> list[str]:
    try:
        routine = json.loads(path.read_text())
    except json.JSONDecodeError as error:
        return [f"not valid JSON: {error}"]

    errors = [
        f"{'/'.join(str(p) for p in e.absolute_path) or '(root)'}: {e.message}"
        for e in sorted(validator.iter_errors(routine), key=lambda e: list(e.absolute_path))
    ]
    if errors:
        return errors

    video = videos.get(routine["video_id"])
    if path.stem != routine["video_id"]:
        errors.append(f"video_id {routine['video_id']} does not match the file name")
    if video is None:
        errors.append(f"video_id {routine['video_id']} is not in data/videos.json")
    elif routine["duration_s"] != video["duration_s"]:
        errors.append(f"duration_s must be {video['duration_s']}")

    start, end = routine["workout_start_s"], routine["workout_end_s"]
    if not start < end <= routine["duration_s"]:
        errors.append("need workout_start_s < workout_end_s <= duration_s")

    previous_end = start
    for index, segment in enumerate(routine["segments"], start=1):
        label = f"segment {index} ({segment['name']})"
        if segment["n"] != index:
            errors.append(f"{label}: n must be {index}")
        if segment["end_s"] - segment["start_s"] < MIN_SEGMENT_S:
            errors.append(f"{label}: shorter than {MIN_SEGMENT_S} s")
        if segment["start_s"] < previous_end:
            errors.append(f"{label}: starts at {segment['start_s']} before the previous end {previous_end}")
        if segment["end_s"] > end:
            errors.append(f"{label}: ends after workout_end_s")
        if ("sequence" in segment) != (segment["mode"] == "flow"):
            errors.append(f"{label}: 'sequence' is required for mode flow and not allowed otherwise")
        previous_end = max(previous_end, segment["end_s"])
    return errors


def main() -> int:
    validator = Draft202012Validator(json.loads((ROOT / "schema" / "routine.schema.json").read_text()))
    videos = {v["video_id"]: v for v in json.loads((ROOT / "data" / "videos.json").read_text())}
    wanted = sys.argv[1:]
    paths = [ROUTINES / f"{video_id}.json" for video_id in wanted] or sorted(ROUTINES.glob("*.json"))

    failed = 0
    for path in paths:
        errors = check(path, validator, videos) if path.exists() else ["file is missing"]
        if errors:
            failed += 1
            print(f"FAIL {path.name}")
            for error in errors:
                print(f"  - {error}")
    print(f"{len(paths) - failed} of {len(paths)} routine files are valid")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
