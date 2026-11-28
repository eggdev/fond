#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = ["jsonschema>=4"]
# ///
"""Check the move cards of the mobility source and print the coverage.

Run:  uv run scripts/validate_mobility_moves.py            (all cards)
      uv run scripts/validate_mobility_moves.py ID ...     (only these cards)
      Options: --moves DIR, --motions DIR, --source FILE (defaults: the
      moves/ and motions/ folders and exercises.json of
      data/sources/mobility-bundle).

A card is data/sources/mobility-bundle/moves/<id>.json, described by
schema/mobility_move.schema.json. Checks for each card: the schema; the id is
an exercise in exercises.json; its videos belong to that exercise; the
same_as ids exist; rep_s is null exactly for a hold; a card with an
animation (status done or approximate) has a motion file or uses another
move's, and says what is missing when approximate; a card without one
(status none) says why. A motion file without a card is an error too.

It also guards against copied text: a card fails when its description or a
cue shares COPY_RUN_WORDS or more consecutive words with any coach text
(captions_source, tips_source) in exercises.json. Words are compared in
lower case, without punctuation.

This script does not check the motions themselves; run
scripts/validate_motions.py with --library and --motions for that.
Errors make the exit code 1.
"""
import argparse
import json
import re
import sys
from pathlib import Path

from move_library import load_cards, read_cards

ROOT = Path(__file__).resolve().parent.parent
SOURCE_DIR = ROOT / "data" / "sources" / "mobility-bundle"
LIBRARY = ROOT / "data" / "exercises.json"

# Eight words in a row is longer than common phrases ("keep your back
# straight"), but short enough to catch a coach's sentence with one or two
# words changed.
COPY_RUN_WORDS = 8


def words(text: str) -> list[str]:
    return re.findall(r"[a-z0-9]+", text.lower().replace("’", "").replace("'", ""))


def runs(text: str, n: int = COPY_RUN_WORDS) -> set[tuple]:
    w = words(text)
    return {tuple(w[i:i + n]) for i in range(len(w) - n + 1)}


def coach_runs(exercises: dict) -> dict:
    """Every run of COPY_RUN_WORDS words in the coach's text, with the
    exercise it comes from."""
    found = {}
    for exercise in exercises.values():
        for text in exercise.get("captions_source", []) + exercise.get("tips_source", []):
            for run in runs(text):
                found.setdefault(run, exercise["id"])
    return found


def copy_errors(card: dict, coach: dict) -> list[str]:
    errors = []
    texts = [("description", card["description"])] + [(f"cue {i + 1}", c) for i, c in enumerate(card["cues"])]
    for field, text in texts:
        for run in sorted(runs(text)):
            if run in coach:
                errors.append(f"{field} copies the coach's text of {coach[run]}: \"{' '.join(run)} ...\"; "
                              "write it in new words")
                break
    return errors


def card_errors(card: dict, exercises: dict, library_ids: set, own_file: bool, coach: dict) -> list[str]:
    """Rules that join a card to the source, the first library and the motions."""
    errors = []
    exercise = exercises.get(card["id"])
    if exercise is None:
        errors.append(f"unknown exercise id {card['id']} (not in exercises.json)")
    else:
        known = {v["id"] for v in exercise["videos"]}
        for video in card["videos"]:
            if video not in known:
                errors.append(f"video {video} is not a video of {card['id']} (its videos: {sorted(known)})")
    same = card["same_as"]
    if same["library_id"] is not None and same["library_id"] not in library_ids:
        errors.append(f"same_as.library_id {same['library_id']} is not in data/exercises.json")
    if same["mobility_id"] is not None:
        if same["mobility_id"] == card["id"]:
            errors.append("same_as.mobility_id is the card's own id")
        elif same["mobility_id"] not in exercises:
            errors.append(f"same_as.mobility_id {same['mobility_id']} is not in exercises.json")
    if (card["mode"] == "hold") != (card["rep_s"] is None):
        errors.append(f"rep_s must be null for a hold and a number otherwise (mode {card['mode']}, rep_s {card['rep_s']})")
    if card["end_position"] != card["position"] and card["mode"] == "hold":
        errors.append("a hold cannot end in another position than it starts")
    animation = card["animation"]
    status, source = animation["status"], animation["motion"]
    if status == "none":
        if source is not None:
            errors.append("animation.status is none, so animation.motion must be null")
        if own_file:
            errors.append(f"animation.status is none but there is a motion file {card['id']}.json")
        if not animation["limits"].strip():
            errors.append("animation.status is none: say why in animation.limits")
    else:
        if source is None:
            errors.append(f"animation.status is {status}: set animation.motion (own, library or mobility)")
        # A motion reused from another move that cannot be found is reported
        # by the loader, with the reason.
        elif source == "own" and not own_file:
            errors.append(f"animation.status is {status} but there is no motion file {card['id']}.json "
                          "in the motions folder")
        if status == "approximate" and not animation["limits"].strip():
            errors.append("animation.status is approximate: say what is missing in animation.limits")
    errors += copy_errors(card, coach)
    return errors


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="Check the mobility move cards and print the coverage.")
    parser.add_argument("ids", nargs="*", help="Only these cards (default: all).")
    parser.add_argument("--moves", default=str(SOURCE_DIR / "moves"), help="Folder of move cards.")
    parser.add_argument("--motions", default=str(SOURCE_DIR / "motions"), help="Folder of their motion files.")
    parser.add_argument("--source", default=str(SOURCE_DIR / "exercises.json"), help="The source's exercises.json.")
    args = parser.parse_args(sys.argv[1:] if argv is None else argv)
    moves_dir, motions_dir = Path(args.moves), Path(args.motions)
    for folder in (moves_dir, motions_dir):
        if not folder.is_dir():
            sys.exit(f"folder not found: {folder}")

    exercises = {e["id"]: e for e in json.loads(Path(args.source).read_text())}
    library_ids = {m["id"] for m in json.loads(LIBRARY.read_text())}
    loaded = load_cards(moves_dir, motions_dir)
    own = {p.stem for p in motions_dir.glob("*.json")}
    coach = coach_runs(exercises)
    # Cards that follow the schema, also those whose motion reuse fails.
    readable, _ = read_cards(moves_dir)

    total_errors = 0
    checked = args.ids or sorted(set(readable) | set(loaded.problems) | own)
    for move_id in checked:
        if move_id in readable or move_id in loaded.problems:
            errors = list(loaded.problems.get(move_id, []))
            if move_id in readable:
                errors += card_errors(readable[move_id], exercises, library_ids, move_id in own, coach)
        elif move_id in own:
            errors = [f"motion file {move_id}.json has no card ({move_id}.json in the moves folder)"]
        else:
            errors = ["no card"]
        total_errors += len(errors)
        print(f"{'FAIL' if errors else 'ok':4}  {move_id}")
        for line in errors:
            print(f"      error: {line}")

    print_coverage(exercises, loaded)
    print(f"\n{len(checked)} cards checked: {total_errors} errors")
    return 1 if total_errors else 0


def print_coverage(exercises: dict, loaded):
    """How much of the source has a card and an animation."""
    cards = {i: m for i, m in loaded.moves.items() if i in exercises}
    statuses = {"done": 0, "approximate": 0, "none": 0}
    sources = {"own": 0, "library": 0, "mobility": 0}
    for card in cards.values():
        statuses[card["animation"]["status"]] += 1
        if card["animation"]["motion"] in sources and card["id"] in loaded.motion_files:
            sources[card["animation"]["motion"]] += 1
    animated = statuses["done"] + statuses["approximate"]
    uses = sum(e["use_count"] for e in exercises.values())
    covered_uses = sum(exercises[i]["use_count"] for i in cards)
    animated_uses = sum(exercises[i]["use_count"] for i, c in cards.items() if c["animation"]["status"] != "none")
    print(f"\nCoverage of {len(exercises)} exercises:")
    print(f"  with a valid card:   {len(cards)}  ({len(loaded.problems)} cards with errors not counted)")
    print(f"  animation done:        {statuses['done']}")
    print(f"  animation approximate: {statuses['approximate']}")
    print(f"  no animation:          {statuses['none']}")
    print(f"  without a card:      {len(exercises) - len(cards)}")
    print(f"  motion files: {sources['own']} own, {sources['library']} from the first library, "
          f"{sources['mobility']} from another mobility move")
    print(f"  of the {uses} exercise slots in the programs, {covered_uses} have a card "
          f"and {animated_uses} an animation")


if __name__ == "__main__":
    sys.exit(main())
