#!/usr/bin/env python3
"""Build a follow-along workout player as one self-contained HTML file.

Run:  python3 -I scripts/build_player.py WORKOUT.json --out PLAYER.html
      python3 -I scripts/build_player.py WORKOUT.json --out PLAYER.html --library PATH --motions DIR

The page inlines the workout, the motions and base poses it needs, one
technique cue per move, the motion engine (player/motion.js, with the bike
rider of player/ride.js), the workout
session (player/session.js), the figure renderer (player/figure.js), the
page script and the styles. It makes no network requests, so it works when
opened from disk and on a phone. A move without a motion file still plays:
the page shows its name and description in place of the figure.

--silver uses the silver tier (data/silver/exercises.json) as the library:
each move's motion file is its record's animation.path, in whichever of the
three motions folders it lies. A workout made from a session plan
(scripts/plan_to_workout.py) is built this way.

A step with a figure_pose (a base pose name) whose move has no motion file
gets a still figure in that pose: a one-keyframe hold made here, marked
"neutral" for the page, which then shows the figure and, over it, the move's
description and the note that the move has no animation yet. A step without
figure_pose and without a motion shows only the text, as before.

--library and --motions choose the move library, as in the motion tools
(scripts/move_library.py): a library file like data/exercises.json (the
default) or a directory of move cards like data/sources/mobility-bundle/moves,
with its motions directory (default data/motions). With move cards, a step
gets the motion its card names (its own, another card's, or a first-library
move's), and a card without an animation shows the page's fallback. The page
takes only the cue from the library; the names, descriptions, sides and
positions come from the workout file.

The workout must say how it is paced ("pacing", see
schema/workout.schema.json); the page refuses to guess.
"""
import argparse
import json
import sys
from pathlib import Path

# `python3 -I` leaves the script's folder off the import path.
sys.path.insert(0, str(Path(__file__).resolve().parent))
from move_library import BASE_POSES, Library, load_library, load_silver_library  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
PLAYER = ROOT / "player"


def check_moves(workout: dict, library: Library) -> None:
    """Stop on a step whose move card cannot be used: the page would show the
    fallback for a move that is meant to have an animation."""
    broken = sorted({s["exercise_id"] for s in workout["steps"] if s["exercise_id"] in library.problems})
    if broken:
        lines = [line for move_id in broken for line in library.problems[move_id]]
        sys.exit("the workout uses move cards with errors:\n  " + "\n  ".join(lines))


def needed_motions(workout: dict, library: Library) -> dict:
    """Motion files for the workout's moves, by exercise id (missing ones left out)."""
    motions = {}
    for step in workout["steps"]:
        path = library.motion_files.get(step["exercise_id"])
        if step["exercise_id"] not in motions and path:
            motions[step["exercise_id"]] = json.loads(path.read_text())
    return motions


def neutral_motions(workout: dict, motions: dict) -> dict:
    """A still hold in the step's figure_pose for each move that has no motion file but a figure_pose."""
    poses = json.loads(BASE_POSES.read_text())["poses"]
    neutral = {}
    for step in workout["steps"]:
        pose = step.get("figure_pose")
        move_id = step["exercise_id"]
        if not pose or move_id in motions or move_id in neutral or step.get("rest"):
            continue
        if pose not in poses:
            sys.exit(f"step {step['n']}: figure_pose {pose!r} is not a base pose of {BASE_POSES.name}")
        neutral[move_id] = {
            "exercise_id": move_id,
            "note": f"Neutral pose ({pose}): the move has no animation yet. Made by scripts/build_player.py.",
            "sides": "none", "loop": "hold", "cycle_s": 4, "camera": "side",
            "keyframes": [{"t": 0, "base": pose}],
        }
    return neutral


def needed_base_poses(motions: dict) -> dict:
    """Only the base poses the motions build on or pass through."""
    poses = json.loads(BASE_POSES.read_text())["poses"]
    names = set()
    for motion in motions.values():
        # A generated motion (the bike rider, player/ride.js) has no keyframes.
        names.update(k["base"] for k in motion.get("keyframes", []))
        if "side_switch_via" in motion:
            names.add(motion["side_switch_via"])
    return {name: poses[name] for name in sorted(names)}


def move_facts(workout: dict, library: Library, neutral: dict | None = None) -> dict:
    """One short technique cue per move, from the library, and whether the move is drawn in a neutral pose."""
    facts = {}
    for step in workout["steps"]:
        move = library.moves.get(step["exercise_id"], {})
        cues = move.get("cues") or []
        facts[step["exercise_id"]] = {"cue": cues[0] if cues else ""}
        if neutral and step["exercise_id"] in neutral:
            facts[step["exercise_id"]]["neutral"] = True
    return facts


def inline_script(path: Path) -> str:
    text = path.read_text()
    if "</script" in text.lower():
        sys.exit(f"{path} contains '</script', which would end the inline script early")
    return text


PACINGS = ("continuous", "self_paced")


def build(workout: dict, library: Library | None = None) -> str:
    if workout.get("pacing") not in PACINGS:
        sys.exit(f"the workout has no valid pacing (one of {', '.join(PACINGS)}); "
                 "regenerate it with scripts/compose_workout.py")
    library = library or load_library()
    check_moves(workout, library)
    motions = needed_motions(workout, library)
    neutral = neutral_motions(workout, motions)
    motions.update(neutral)
    data = {
        "workout": workout,
        "motions": motions,
        "basePoses": needed_base_poses(motions),
        "moves": move_facts(workout, library, neutral),
    }
    # "</" inside the JSON would end the <script> element; "<\/" reads the same.
    data_text = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    minutes = round(workout["total_s"] / 60)
    title = workout.get("title") or "Workout"
    replacements = {
        "{{TITLE}}": f"{title}, {minutes} min",
        "{{STYLE}}": (PLAYER / "player.css").read_text(),
        "{{DATA}}": data_text,
        "{{RIDE_JS}}": inline_script(PLAYER / "ride.js"),
        "{{MOTION_JS}}": inline_script(PLAYER / "motion.js"),
        "{{SESSION_JS}}": inline_script(PLAYER / "session.js"),
        "{{FIGURE_JS}}": inline_script(PLAYER / "figure.js"),
        "{{PLAYER_JS}}": inline_script(PLAYER / "player.js"),
    }
    page = (PLAYER / "player.html").read_text()
    for token, value in replacements.items():
        page = page.replace(token, value)
    return page


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="Build a self-contained workout player page.")
    parser.add_argument("workout", help="A workout JSON file, for example from scripts/compose_workout.py "
                                        "or scripts/mobility_day_to_workout.py.")
    parser.add_argument("--out", required=True, help="The HTML file to write.")
    parser.add_argument("--library", type=Path,
                        help="A library file or a directory of move cards (default: data/exercises.json).")
    parser.add_argument("--motions", type=Path, help="The motions directory of that library (default: data/motions).")
    parser.add_argument("--silver", action="store_true",
                        help="Use the silver tier data/silver/exercises.json and each record's animation.path.")
    args = parser.parse_args(argv)
    workout = json.loads(Path(args.workout).read_text())
    if args.silver and (args.library or args.motions):
        parser.error("--silver chooses the library and the motions; leave out --library and --motions")
    library = load_silver_library() if args.silver else load_library(args.library, args.motions, schema_check="if_available")
    Path(args.out).write_text(build(workout, library))
    moves = {s["exercise_id"] for s in workout["steps"] if not s.get("rest")}
    missing = sorted(moves - set(needed_motions(workout, library)))
    if missing:
        neutral = sorted(set(missing) & {s["exercise_id"] for s in workout["steps"] if s.get("figure_pose")})
        shown = "shown as text" + (f"; {len(neutral)} of them with a neutral figure" if neutral else "")
        print(f"note: no motion file for {len(missing)} moves ({shown}): {', '.join(missing)}", file=sys.stderr)
    print(args.out)
    return 0


if __name__ == "__main__":
    sys.exit(main())
