"""Load a move library for the motion tools.

A library is either a library file (a JSON list of moves, like
data/exercises.json) or a directory of move cards (one JSON file per move,
schema/mobility_move.schema.json, like data/sources/mobility-bundle/moves).
This module is the one place where a card is turned into the library entry
the tools read. The JavaScript twin is loadLibrary() in player/motion_cli.js;
keep the two in step.

    library = load_library(library_path, motions_dir)
    library.moves         {id: entry}  entries have at least id, name, position,
                                       end_position, unilateral, usage.modes
    library.motion_files  {id: Path}   every motion file in motions_dir (by file
                                       name, even without a move), plus the
                                       file each card reuses
    library.problems      {id: [str]}  cards that cannot be used, with the reasons;
                                       they are left out of moves and motion_files

Checking cards against their schema needs the jsonschema package. The
checking tools run through uv and always have it. The page tools
(build_player.py, mobility_day_to_workout.py) run with plain `python3 -I`, so
they pass schema="if_available": without jsonschema the cards are read
unchecked and a note says so on stderr.
"""
import json
import sys
from pathlib import Path
from typing import NamedTuple

ROOT = Path(__file__).resolve().parent.parent
LIBRARY = ROOT / "data" / "exercises.json"
MOTIONS = ROOT / "data" / "motions"
# The base poses are shared by every library; a motions directory of another
# library does not have its own.
BASE_POSES = MOTIONS / "base_poses.json"
CARD_SCHEMA = ROOT / "schema" / "mobility_move.schema.json"


class Library(NamedTuple):
    moves: dict
    motion_files: dict
    problems: dict


SCHEMA_CHECKS = ("required", "if_available")


def card_validator(schema_check: str = "required"):
    """The card schema validator, or None when jsonschema is not installed
    and schema_check is "if_available"."""
    try:
        from jsonschema import Draft202012Validator
    except ModuleNotFoundError:
        if schema_check == "required":
            raise SystemExit("checking move cards needs the jsonschema package; run this script with uv run")
        print(f"note: jsonschema is not installed, so the move cards were not checked against {CARD_SCHEMA.name}; "
              "uv run scripts/validate_mobility_moves.py checks them", file=sys.stderr)
        return None
    schema = json.loads(CARD_SCHEMA.read_text())
    Draft202012Validator.check_schema(schema)
    return Draft202012Validator(schema)


def schema_errors(validator, document) -> list[str]:
    return [
        f"{'/'.join(str(p) for p in e.absolute_path) or '(root)'}: {e.message}"
        for e in sorted(validator.iter_errors(document), key=lambda e: list(e.absolute_path))
    ]


def card_entry(card: dict) -> dict:
    """The library entry the tools read, derived from a card. The tools need
    usage.modes; a card names the one mode the move is normally done in."""
    return dict(card, usage={"modes": {card["mode"]: 1}})


def motion_files_in(motions_dir: Path) -> dict:
    return {p.stem: p for p in sorted(motions_dir.glob("*.json")) if p.name != BASE_POSES.name}


def read_cards(cards_dir: Path, schema_check: str = "required") -> tuple[dict, dict]:
    """Cards by id, and the cards that are not valid JSON or break the schema."""
    validator = card_validator(schema_check)
    cards, problems = {}, {}
    for path in sorted(cards_dir.glob("*.json")):
        try:
            card = json.loads(path.read_text())
        except json.JSONDecodeError as error:
            problems[path.stem] = [f"card {path.name} is not valid JSON: {error}"]
            continue
        errors = [f"card {path.name}: {e}" for e in schema_errors(validator, card)] if validator else []
        if not errors and card["id"] != path.stem:
            errors.append(f"card {path.name}: id {card['id']} does not match the file name")
        if errors:
            problems[path.stem] = errors
        else:
            cards[path.stem] = card
    return cards, problems


def reused_motion(move_id: str, cards: dict, own: dict, problems: dict, seen: tuple = ()) -> Path | None:
    """The motion file a card uses, following `animation.motion`. Raises
    ValueError when the card points at something that is not there."""
    if move_id in problems:
        raise ValueError(f"it uses the motion of {move_id}, whose card has errors")
    if move_id not in cards:
        raise ValueError(f"it uses the motion of {move_id}, which has no card")
    card = cards[move_id]
    source, same_as = card["animation"]["motion"], card["same_as"]
    if source == "library":
        if same_as["library_id"] is None:
            raise ValueError(f"{move_id}: animation.motion is library but same_as.library_id is null")
        path = MOTIONS / f"{same_as['library_id']}.json"
        if not path.exists():
            raise ValueError(f"{move_id}: library move {same_as['library_id']} has no motion file ({path.name})")
        return path
    if source == "mobility":
        target = same_as["mobility_id"]
        if target is None:
            raise ValueError(f"{move_id}: animation.motion is mobility but same_as.mobility_id is null")
        if target in seen or target == move_id:
            raise ValueError(f"{move_id}: motion reuse goes round in a circle: {' -> '.join(seen + (move_id, target))}")
        return reused_motion(target, cards, own, problems, seen + (move_id,))
    if source == "own" and move_id in own:
        return own[move_id]
    raise ValueError(f"it uses the motion of {move_id}, which has none")


def load_cards(cards_dir: Path, motions_dir: Path, schema_check: str = "required") -> Library:
    cards, problems = read_cards(cards_dir, schema_check)
    own = motion_files_in(motions_dir)
    motion_files = dict(own)
    reusing = [i for i, card in cards.items() if card["animation"]["motion"] in ("library", "mobility")]
    # Conflicts first, so that a card reusing a conflicting card fails too,
    # whatever the order of the files.
    for move_id in reusing:
        if move_id in own:
            problems[move_id] = [f"card {move_id}.json: it has its own motion file {own[move_id].name} and also "
                                 f"uses another move's motion (animation.motion "
                                 f"{cards[move_id]['animation']['motion']}); keep one"]
    for move_id in reusing:
        if move_id in problems:
            continue
        try:
            motion_files[move_id] = reused_motion(move_id, cards, own, problems)
        except ValueError as error:
            problems[move_id] = [f"card {move_id}.json: {error}"]
    for move_id in problems:
        motion_files.pop(move_id, None)
    moves = {move_id: card_entry(card) for move_id, card in cards.items() if move_id not in problems}
    return Library(moves, motion_files, problems)


def load_library(library: Path | None = None, motions: Path | None = None,
                 schema_check: str = "required") -> Library:
    """Load a library file or a directory of move cards, with its motions.
    schema_check applies to move cards only (see the module notes)."""
    library = Path(library) if library else LIBRARY
    motions = Path(motions) if motions else MOTIONS
    if not library.exists():
        raise SystemExit(f"library not found: {library}")
    if not motions.is_dir():
        raise SystemExit(f"motions directory not found: {motions}")
    if library.is_dir():
        return load_cards(library, motions, schema_check)
    moves = {m["id"]: m for m in library_entries(json.loads(library.read_text()))}
    return Library(moves, motion_files_in(motions), {})


SILVER_LIBRARY = ROOT / "data" / "silver" / "exercises.json"


def load_silver_library(path: Path | None = None) -> Library:
    """The silver tier as a library: every record is a move, and its motion file is the record's
    `animation.path`, which may lie in any of the three motions folders (data/motions,
    data/sources/mobility-bundle/motions, data/silver/motions). A record whose animation status is
    `none`, or whose file is missing, has no motion file. Rebuild the tier with scripts/build_silver.py
    when new motion files were added."""
    path = Path(path) if path else SILVER_LIBRARY
    document = json.loads(path.read_text())
    moves = {m["id"]: m for m in library_entries(document)}
    motion_files = {}
    for record in document["exercises"]:
        animation = record.get("animation") or {}
        if animation.get("status") in ("done", "approximate") and animation.get("path"):
            file = ROOT / animation["path"]
            if file.exists():
                motion_files[record["id"]] = file
    return Library(moves, motion_files, {})


def library_entries(document) -> list:
    """The moves of a library file: a list of moves (data/exercises.json), or
    an exercise catalogue {"exercises": [...]}. In the gym catalogue
    (data/sources/sugarwod-catalyst/exercises.json) entries have an id, a name
    and `unilateral` but no body position or usage; they are read as moves
    done in reps, in no known position. In the silver tier
    (data/silver/exercises.json) entries have positions and a default_mode;
    the move is read as done in its default mode (hold stays hold, every
    other mode counts as reps). A silver rep_s is a planning estimate, not a
    reading of the clip, so it has no `mode` and the tools do not check a
    motion's tempo against it. The JavaScript twin is libraryEntries() in
    player/motion_cli.js."""
    if isinstance(document, list):
        return document
    return [{"position": None, "end_position": None, **e, "usage": entry_usage(e)} for e in document["exercises"]]


def entry_usage(entry: dict) -> dict:
    if isinstance(entry.get("usage"), dict) and "modes" in entry["usage"]:
        return entry["usage"]
    if entry.get("default_mode"):
        return {"modes": {"hold" if entry["default_mode"] == "hold" else "reps": 1}}
    return {"modes": {"reps": 1}}


def cli_options(library: Path | None, motions: Path | None) -> list[str]:
    """The same choice of library, as options for node player/motion_cli.js."""
    options = []
    if library:
        options += ["--library", str(Path(library).resolve())]
    if motions:
        options += ["--motions", str(Path(motions).resolve())]
    return options
