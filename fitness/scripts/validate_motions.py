#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = ["jsonschema>=4"]
# ///
"""Check the base poses and every motion file in data/motions.

Run:  uv run scripts/validate_motions.py            (all files)
      uv run scripts/validate_motions.py ID ...     (only these moves, plus the base poses)
      uv run scripts/validate_motions.py [ID ...] --library PATH --motions DIR
      uv run scripts/validate_motions.py [ID ...] --silver
      uv run scripts/validate_motions.py [ID ...] [--silver] --sampled [--sampled-json PATH]

--library is a library file like data/exercises.json (or an exercise
catalogue like data/sources/sugarwod-catalyst/exercises.json) or a directory
of move cards (schema/mobility_move.schema.json); --motions is the folder of
motion files that goes with it. Without them: data/exercises.json and
data/motions. --silver checks the motions in data/silver/motions against the
silver tier (short for --library data/silver/exercises.json --motions
data/silver/motions), so each file name must be a silver id.
The base poses are always data/motions/base_poses.json. A card that breaks
its schema is an error; a card that uses another move's motion file
(animation.motion library or mobility) is checked with that file.

Errors make the exit code 1. Warnings do not, but each one usually means a
pose is wrong, so fix it or say in the motion's note why it is right.

Checks: the JSON Schema (schema/motion.schema.json); the exercise id is in
data/exercises.json and matches the file name; base poses and joints exist;
keyframe times are in order; the cycle time is sensible for the loop type;
`sides` matches what the keyframes show; and, measured by the engine in
player/motion.js after it corrects each keyframe: no joint is below the
floor, no knee bends backward, authored bones are close to their fixed
length, and the joints that should touch the floor do.

--sampled adds the sampled check (scripts/sampled_check.js): the engine plays
every file across the whole cycle (the mirror image, the change of sides of an
alternating step, and a hold where they apply) and reports, as warnings, faults
between keyframes: 1 a planted hand, foot or knee that slides; 2 one that drags
along the floor instead of lifting; 3 a knee or 4 an elbow that bends
backward; 5 a planted hand, foot or knee that floats; 6 a torso folded flat on
a thigh while standing; 7 a part that passes through the head, the trunk, a
block, a wall or the floor, or a weight through the body. Each warning gives
the size and the time in the cycle. --sampled-json PATH also writes them as
JSON. They never change the exit code.

A file with `generator` in place of keyframes (the bike exercises, computed by
player/ride.js) is sampled by the engine over every position, effort and type
it can show; the bones must keep their lengths, the feet stay on the pedals,
the hands on the handlebar, and the knees bend between RIDE_KNEE_RANGE_DEG.

A file with `props` (equipment) is held to more checks, all errors: prop ids
are unique and every contact "joint@id" names a static prop (only hands hold
a bar or rings); every keyframe that is not airborne has a contact that
carries the figure (the floor, a box, bench, step, parallel bars, a bar or
rings; a wall carries nothing); every contact is met within
CONTACT_TOLERANCE_M (GRIP_TOLERANCE_M for a bar or rings), so a foot "on the
box" is on its top and a hand "on the bar" is at the bar; no joint is below
the floor or inside a block, or behind a wall. Between keyframes, a prop
contact that both keyframes share must hold too (a warning). The knee bend comes
from kneeBends() in player/motion_cli.js, which allows for a thigh turned
out to the side (fire hydrant, figure four); see the note there.
"""
import argparse
import json
import subprocess
import sys
from pathlib import Path

from jsonschema import Draft202012Validator

from move_library import BASE_POSES, MOTIONS, cli_options, load_library, schema_errors

ROOT = Path(__file__).resolve().parent.parent
SCHEMA = ROOT / "schema" / "motion.schema.json"
CLI = ROOT / "player" / "motion_cli.js"
SAMPLED_CHECK = ROOT / "scripts" / "sampled_check.js"
SAMPLED_KINDS = {1: "planted slide", 2: "drag", 3: "knee backward", 4: "elbow backward", 5: "float", 6: "fold",
                 7: "through"}

# Warn when an authored bone is longer or shorter than its fixed length by
# more than this share: the engine fixes the length, but the pose the author
# had in mind was probably different from what is shown.
BONE_TOLERANCE = 0.15
# Base poses are stored bone-correct; allow only rounding differences.
BASE_BONE_TOLERANCE = 0.01
# Warn when a joint listed as touching the floor is higher than this.
CONTACT_TOLERANCE_M = 0.04
# A joint this far below the floor after correction is an engine error.
FLOOR_TOLERANCE_M = 1e-6
# In a file with props: a hand counts as holding a bar or a ring when its
# centre is this close to it.
GRIP_TOLERANCE_M = 0.05
# Prop types (schema/motion.schema.json) by what they do for contacts.
SUPPORT_PROPS = {"box", "bench", "step", "parallel_bars", "bar", "rings"}
GRIP_PROPS = {"bar", "rings"}
TOUCH_PROPS = {"wall"}
SILVER_LIBRARY = Path(__file__).resolve().parent.parent / "data" / "silver" / "exercises.json"
SILVER_MOTIONS = Path(__file__).resolve().parent.parent / "data" / "silver" / "motions"
# A knee bent backward by more than this many degrees is impossible
# (kneeBends() in player/motion_cli.js measures the bend).
KNEE_BACKWARD_LIMIT_DEG = -10
# Usual cycle times in seconds, by loop type. A controlled rep takes 2 to 4
# seconds; fast pumps (the Hundred, breath of fire) about 0.5; a slow
# breathing rep (cat-cow) up to 10. A cycle may also be a whole flow that
# repeats, and a move played once is a whole flow (a sun salutation takes
# about 14). A hold does not use its cycle time.
CYCLE_RANGE_S = {"cycle": (0.4, 20.0), "pingpong": (0.4, 10.0), "once": (2.0, 25.0)}
# Mirror-image checks for `sides`, as average joint distances in metres:
# a pose closer than this to its own mirror image is symmetric ...
SYMMETRIC_M = 0.02
# ... a pose farther than this is clearly one-sided ...
ONE_SIDED_M = 0.05
# ... and a cycle whose second half is this close to the mirror image of its
# first half contains a left and a right side.
HALF_MIRROR_M = 0.03
# A file with both sides is split at t = 0.5 for one-sided steps; the poses
# at t = 0 and t = 0.5 should be this close for the halves to loop cleanly.
HALF_SEAM_M = 0.05
# A motion's cycle_s may differ this much (as a share) from the cycle that a
# move card's rep_s implies; both are rounded readings of the same clip.
REP_TOLERANCE = 0.2
# A generated motion (schema field `generator`) is computed with exact bone lengths and exact pedal positions;
# allow only rounding. Its knees must bend at least as much as a rider's knee at the bottom of the stroke, never
# locked, and at most as much as at the top (degrees, 0 = straight).
GENERATED_BONE_TOLERANCE_M = 1e-6
PEDAL_TOLERANCE_M = 0.005
RIDE_KNEE_RANGE_DEG = (15, 125)
# The pulse time the engine uses when a motion gives no pulse.cycle_s
# (PULSE_CYCLE_S in player/motion.js).
PULSE_CYCLE_S = 0.8


def measure(options: list[str]) -> dict:
    """Pose measurements from the engine, for all base poses and motions."""
    result = subprocess.run(["node", str(CLI), "check", *options], capture_output=True, text=True)
    if result.returncode != 0:
        sys.exit(f"node {CLI.name} check failed:\n{result.stderr}")
    return json.loads(result.stdout)


def measure_sampled(options: list[str], ids: list[str]) -> dict:
    """The sampled check's result: {"thresholds": ..., "files": {id: {...}}} (scripts/sampled_check.js)."""
    result = subprocess.run(["node", str(SAMPLED_CHECK), *options, *ids], capture_output=True, text=True)
    if result.returncode != 0:
        sys.exit(f"node {SAMPLED_CHECK.name} failed:\n{result.stderr}")
    return json.loads(result.stdout)


def sampled_warnings(entry: dict | None) -> list[str]:
    """Warnings for one file from the sampled check."""
    if not entry:
        return []
    if "error" in entry:
        return [f"sampled check: {entry['error']}"]
    return [f"sampled: {f['message']}" for f in entry.get("findings", [])]


def sampled_summary(files: dict) -> str:
    counts = {kind: 0 for kind in SAMPLED_KINDS}
    flagged = 0
    for entry in files.values():
        found = entry.get("findings", [])
        flagged += bool(found)
        for f in found:
            counts[f["kind"]] += 1
    parts = ", ".join(f"{n} kind {k} ({SAMPLED_KINDS[k]})" for k, n in counts.items() if n)
    return f"sampled check: {flagged} of {len(files)} files with findings" + (f": {parts}" if parts else "")


def pose_findings(where: str, m: dict, bone_tolerance: float) -> tuple[list, list]:
    """Errors and warnings from the engine's measurements of one pose."""
    errors, warnings = [], []
    if m["lowest_m"] < -FLOOR_TOLERANCE_M:
        errors.append(f"{where}: lowest point {m['lowest_m']} m is below the floor")
    for side, bend in m["knee_bend_deg"].items():
        if bend < KNEE_BACKWARD_LIMIT_DEG:
            errors.append(f"{where}: the {side} knee bends backward by {-bend:.0f} degrees")
    for e in m["bone_errors"]:
        if e["share"] > bone_tolerance:
            warnings.append(
                f"{where}: bone {e['parent']} -> {e['joint']} is {e['authored']:.3f} m, "
                f"fixed length {e['expected']} m ({e['share']:.0%} off); the engine changes the pose to fix it")
    for joint, height in m["contacts"].items():
        if height > CONTACT_TOLERANCE_M:
            warnings.append(f"{where}: {joint} should touch the floor but is {height:.2f} m above it")
    return errors, warnings


def prop_types(motion: dict) -> dict:
    return {p["id"]: p["type"] for p in motion.get("props", [])}


def keyframe_contacts(keyframe: dict, base_poses: dict) -> list:
    """The contacts the engine uses (keyframeContacts in player/motion.js)."""
    if "contacts" in keyframe:
        return keyframe["contacts"]
    moved = set(keyframe.get("joints", {})) | set(keyframe.get("shift", {}))
    return [c for c in base_poses[keyframe["base"]]["contacts"] if c not in moved]


def check_props(motion: dict, base_poses: dict) -> list:
    """Errors in how a file uses props, before anything is measured."""
    errors = []
    ids = [p["id"] for p in motion.get("props", [])]
    for prop_id in sorted({i for i in ids if ids.count(i) > 1}):
        errors.append(f"prop id {prop_id} is used more than once")
    types = prop_types(motion)
    for i, keyframe in enumerate(motion["keyframes"]):
        if keyframe["base"] not in base_poses:
            continue
        contacts = keyframe_contacts(keyframe, base_poses)
        carried = False
        for contact in contacts:
            joint, _, prop_id = contact.partition("@")
            if not prop_id:
                carried = True
                continue
            if not types:
                errors.append(f"keyframe {i}: contact {contact} names a prop, but the file has no props")
            elif prop_id not in types:
                errors.append(f"keyframe {i}: contact {contact} names no prop of the file ({', '.join(sorted(types))})")
            elif types[prop_id] not in SUPPORT_PROPS | TOUCH_PROPS:
                errors.append(f"keyframe {i}: contact {contact}: a {types[prop_id]} is held, nothing rests on it")
            elif types[prop_id] in GRIP_PROPS and joint not in ("hand_l", "hand_r"):
                errors.append(f"keyframe {i}: contact {contact}: only a hand holds a {types[prop_id]}")
            else:
                carried = carried or types[prop_id] in SUPPORT_PROPS
        hangs = [c for c in contacts if types.get(c.partition("@")[2]) in GRIP_PROPS]
        if types and keyframe.get("airborne") and hangs:
            errors.append(f"keyframe {i}: it is airborne but hangs from {', '.join(hangs)}")
        if types and not keyframe.get("airborne") and not carried:
            errors.append(f"keyframe {i}: nothing carries the figure; list the joints that rest on the floor or on "
                          "a prop in contacts (a wall carries nothing), or mark a jump airborne")
    return errors


def prop_pose_findings(where: str, m: dict, types: dict) -> list:
    """Errors from the engine's measurements of a keyframe of a file with props."""
    errors = []
    for contact, miss in m["contact_miss_m"].items():
        if miss is None:
            continue
        prop_type = types.get(contact.partition("@")[2])
        tolerance = GRIP_TOLERANCE_M if prop_type in GRIP_PROPS else CONTACT_TOLERANCE_M
        if miss > tolerance:
            joint, _, prop_id = contact.partition("@")
            what = (f"on the {prop_id} top" if prop_type in SUPPORT_PROPS - GRIP_PROPS
                    else f"at the {prop_id}" if prop_type in GRIP_PROPS
                    else f"against the {prop_id}" if prop_type in TOUCH_PROPS else "on the floor")
            errors.append(f"{where}: {joint} should be {what} but is {miss:.2f} m from it")
    if m["wall_depth_m"] > CONTACT_TOLERANCE_M:
        errors.append(f"{where}: a joint is {m['wall_depth_m']:.2f} m behind a wall")
    return errors


def check_base_poses(validator, measured: dict) -> tuple[list, list]:
    document = json.loads(BASE_POSES.read_text())
    errors = schema_errors(validator, document)
    warnings = []
    if errors:
        return errors, warnings
    for name, pose in document["poses"].items():
        e, w = pose_findings(f"base pose {name}", measured[name], BASE_BONE_TOLERANCE)
        errors += e
        warnings += w
    return errors, warnings


def check_structure(motion: dict, move_id: str, library: dict, base_names: set) -> tuple[list, list]:
    """Rules that the schema cannot express."""
    errors, warnings = [], []
    move = library.get(move_id)
    if move is None:
        errors.append(f"unknown exercise id {move_id}")
    keyframes, loop = motion["keyframes"], motion["loop"]
    for i, keyframe in enumerate(keyframes):
        if keyframe["base"] not in base_names:
            errors.append(f"keyframe {i}: unknown base pose {keyframe['base']}")
        both = set(keyframe.get("joints", {})) & set(keyframe.get("shift", {}))
        if both:
            errors.append(f"keyframe {i}: joints {sorted(both)} are in both joints and shift")
    times = [k["t"] for k in keyframes]
    if times[0] != 0:
        errors.append("the first keyframe must have t = 0")
    if any(b <= a for a, b in zip(times, times[1:])):
        errors.append(f"keyframe times must increase: {times}")
    if loop == "hold" and len(keyframes) != 1:
        errors.append("a hold has exactly one keyframe")
    if loop in ("pingpong", "once") and (len(keyframes) < 2 or times[-1] != 1):
        errors.append(f"loop {loop} needs at least two keyframes and the last at t = 1")
    if motion["sides"] == "both" and loop != "cycle":
        errors.append("sides both needs loop cycle (left side before t = 0.5, right side after)")
    if loop == "cycle" and (len(keyframes) < 2 or times[-1] >= 1):
        errors.append("loop cycle needs at least two keyframes, the last before t = 1 (it wraps to the first)")
    pulse = motion.get("pulse", {})
    for field, index in (("hold_key", motion.get("hold_key")), ("pulse.at_key", pulse.get("at_key")),
                         ("pulse.toward_key", pulse.get("toward_key"))):
        if index is not None and index >= len(keyframes):
            errors.append(f"{field} {index} is not a keyframe index")
    via = motion.get("side_switch_via")
    if via is not None and via not in base_names:
        errors.append(f"unknown side_switch_via base pose {via}")
    if move is not None:
        if via is not None and not move["unilateral"]:
            warnings.append("side_switch_via is only used by one-sided moves")
        if loop in CYCLE_RANGE_S:
            lo, hi = CYCLE_RANGE_S[loop]
            if not lo <= motion["cycle_s"] <= hi:
                warnings.append(f"cycle_s {motion['cycle_s']} is outside the usual {lo}-{hi} s for loop {loop}")
        warnings += rep_findings(motion, move)
        modes = move["usage"]["modes"]
        if loop == "hold" and (modes.get("reps", 0) + modes.get("pulse", 0)) > modes.get("hold", 0):
            warnings.append(f"the move is mostly done in reps or pulses ({modes}) but the motion is a hold")
    return errors, warnings


def expected_cycle_s(motion: dict, move: dict) -> float | None:
    """The cycle time that a move card's rep_s implies, or None when there is
    nothing to compare: the card gives no rep_s (first-library moves, holds),
    or the motion is a hold, which never moves. rep_s is one repetition on one
    side for a unilateral move, and both sides for a move that always
    alternates; a `one` file's cycle shows one side, a `both` file's cycle
    shows both sides. A pulse card's rep_s is one pulse."""
    rep_s = move.get("rep_s")
    # Only a move card names a mode; its rep_s was read from the clip. A rep_s
    # in a library file (the silver tier's planning estimate) is not checked.
    if rep_s is None or "mode" not in move or move["mode"] == "hold" or motion["loop"] == "hold":
        return None
    if move.get("mode") == "pulse":
        return rep_s
    if motion["sides"] == "one" and not move["unilateral"]:
        return rep_s / 2
    if motion["sides"] == "both" and move["unilateral"]:
        return rep_s * 2
    return rep_s


def played_cycle_s(motion: dict, move: dict) -> tuple[str, float]:
    """The field that sets the tempo of the card's mode, and its value: a
    pulse step plays pulse.cycle_s, every other step plays cycle_s."""
    if move.get("mode") == "pulse":
        return "pulse.cycle_s", motion.get("pulse", {}).get("cycle_s", PULSE_CYCLE_S)
    return "cycle_s", motion["cycle_s"]


def rep_findings(motion: dict, move: dict) -> list[str]:
    expected = expected_cycle_s(motion, move)
    if expected is None:
        return []
    field, played = played_cycle_s(motion, move)
    # Rounded so that exactly REP_TOLERANCE off still passes.
    if round(abs(played - expected), 6) <= round(REP_TOLERANCE * expected, 6):
        return []
    return [f"{field} {played:g} does not match the card: rep_s {move['rep_s']:g} with mode {move['mode']}, "
            f"unilateral {str(move['unilateral']).lower()} and sides {motion['sides']} gives {expected:g} s"]


def sides_findings(motion: dict, report: dict, move: dict | None) -> list[str]:
    """Warnings when `sides` does not match what the keyframes show."""
    sides = motion["sides"]
    most = max(report["keyframe_asymmetry_m"])
    mirror = report.get("half_mirror_m")
    holds_both = mirror is not None and mirror < HALF_MIRROR_M and most > ONE_SIDED_M
    warnings = []
    if sides == "none" and most > ONE_SIDED_M:
        warnings.append(f"sides is none but a keyframe is one-sided ({most:.2f} m from its mirror image); "
                        "use one, or both if the cycle has both sides")
    if sides == "one" and most < SYMMETRIC_M:
        warnings.append("sides is one but every keyframe is symmetric; use none")
    if sides != "both" and holds_both:
        warnings.append("the second half of the cycle mirrors the first: the file holds both sides; use sides both")
    if sides == "both" and mirror is not None and mirror >= HALF_MIRROR_M:
        warnings.append(f"sides is both but the second half of the cycle is not the mirror image of the first "
                        f"({mirror:.2f} m off); the right side must mirror the left")
    if sides == "both" and move and move["unilateral"] and report.get("half_seam_m", 0) > HALF_SEAM_M:
        warnings.append(f"steps on one side play the first half of the cycle, but the poses at t = 0 and t = 0.5 "
                        f"differ by {report['half_seam_m']:.2f} m, so the half will not loop cleanly")
    return warnings


def check_motion(move_id: str, path: Path, validator, library: dict, base_names: set,
                 measured: dict, base_poses: dict | None = None) -> tuple[list, list]:
    """Check the motion file at `path` as the motion of `move_id`. They differ
    when a card uses another move's motion file."""
    try:
        motion = json.loads(path.read_text())
    except json.JSONDecodeError as error:
        return [f"not valid JSON: {error}"], []
    errors = schema_errors(validator, motion)
    if errors:
        return errors, []
    # A motion file always names its own move, also when another card uses it.
    name_error = ([f"exercise_id {motion['exercise_id']} does not match the file name"]
                  if motion["exercise_id"] != path.stem else [])
    if "generator" in motion:
        return check_generated(motion, move_id, library, measured.get(move_id, {}), name_error)
    errors, warnings = check_structure(motion, move_id, library, base_names)
    errors = name_error + errors
    if errors:
        return errors, warnings
    has_props = "props" in motion
    errors += check_props(motion, base_poses) if base_poses else []
    if errors:
        return errors, warnings
    report = measured.get(move_id, {})
    if "error" in report:
        return [f"engine: {report['error']}"], warnings
    warnings += sides_findings(motion, report, library.get(move_id))
    types = prop_types(motion)
    for i, m in enumerate(report["keyframes"]):
        if has_props:
            # The floor contacts are judged with the prop contacts below.
            m = dict(m, contacts={})
        e, w = pose_findings(f"keyframe {i}", m, BONE_TOLERANCE)
        if has_props:
            e = [line.replace("is below the floor", "is below the floor or inside a prop") for line in e]
            e += prop_pose_findings(f"keyframe {i}", m, types)
        errors += e
        warnings += w
    miss = report.get("path_miss")
    if has_props and miss:
        prop_type = types.get(miss["contact"].partition("@")[2])
        tolerance = GRIP_TOLERANCE_M if prop_type in GRIP_PROPS else CONTACT_TOLERANCE_M
        if miss["miss_m"] > tolerance:
            warnings.append(f"between keyframes (at {miss['t']} of the cycle) {miss['contact']} is "
                            f"{miss['miss_m']:.2f} m off; the limb cannot reach, so move the body closer")
    return errors, warnings


def check_generated(motion: dict, move_id: str, library: dict, m: dict, errors: list) -> tuple[list, list]:
    """A motion computed by a generator (player/ride.js for "ride") has no keyframes; the engine samples it over
    every position, effort and type it can show (measureGenerated in player/motion_cli.js), and every sample must
    keep the bone lengths, the feet on the pedals, the hands on the bar and the knees in a safe range."""
    errors = list(errors)
    if move_id not in library:
        errors.append(f"unknown exercise id {move_id}")
    if "error" in m:
        return errors + [f"engine: {m['error']}"], []
    if not m:
        return errors + ["engine: no measurements"], []
    if m["bone_error_m"] > GENERATED_BONE_TOLERANCE_M:
        errors.append(f"a bone is {m['bone_error_m']} m off its fixed length")
    if m["foot_miss_m"] > PEDAL_TOLERANCE_M:
        errors.append(f"a foot is {m['foot_miss_m']:.3f} m off its pedal")
    if m["hand_miss_m"] > GRIP_TOLERANCE_M:
        errors.append(f"a hand is {m['hand_miss_m']:.3f} m off the handlebar")
    lo, hi = m["knee_bend_deg"]["min"], m["knee_bend_deg"]["max"]
    if lo < RIDE_KNEE_RANGE_DEG[0] or hi > RIDE_KNEE_RANGE_DEG[1]:
        errors.append(f"the knees bend {lo:.0f} to {hi:.0f} degrees, outside the safe {RIDE_KNEE_RANGE_DEG[0]} to "
                      f"{RIDE_KNEE_RANGE_DEG[1]}")
    if m["knee_backward_deg"] < KNEE_BACKWARD_LIMIT_DEG:
        errors.append(f"a knee bends backward by {-m['knee_backward_deg']:.0f} degrees")
    if m["lowest_m"] < -FLOOR_TOLERANCE_M:
        errors.append(f"lowest point {m['lowest_m']} m is below the floor")
    return errors, []


def shown_path(path: Path) -> str:
    return str(path.relative_to(ROOT)) if path.is_relative_to(ROOT) else str(path)


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="Check the base poses and motion files.")
    parser.add_argument("ids", nargs="*", help="Only these moves (default: every motion file).")
    parser.add_argument("--library", help="Library file or directory of move cards (default data/exercises.json).")
    parser.add_argument("--motions", help="Folder of motion files (default data/motions).")
    parser.add_argument("--sampled", action="store_true",
                        help="Also sample every file between keyframes through the engine and warn about faults "
                             "there (scripts/sampled_check.js). Never changes the exit code.")
    parser.add_argument("--sampled-json", metavar="PATH",
                        help="With --sampled: also write the sampled findings as JSON to PATH.")
    parser.add_argument("--silver", action="store_true",
                        help="Check the silver motions: data/silver/motions with the silver tier "
                             "data/silver/exercises.json as the library.")
    args = parser.parse_args(sys.argv[1:] if argv is None else argv)
    if args.silver:
        if args.library or args.motions:
            parser.error("--silver chooses the library and the motions; leave out --library and --motions")
        args.library, args.motions = str(SILVER_LIBRARY), str(SILVER_MOTIONS)
    schema = json.loads(SCHEMA.read_text())
    Draft202012Validator.check_schema(schema)
    motion_validator = Draft202012Validator(schema)
    # The base pose file is described by a definition inside the same schema.
    base_validator = Draft202012Validator({"$defs": schema["$defs"], "$ref": "#/$defs/base_pose_file"})
    loaded = load_library(args.library, args.motions)
    library = loaded.moves
    measured = measure(cli_options(args.library, args.motions))
    if args.sampled_json and not args.sampled:
        parser.error("--sampled-json needs --sampled")
    sampled_result = measure_sampled(cli_options(args.library, args.motions), args.ids) if args.sampled else None
    sampled = sampled_result["files"] if sampled_result else None

    total_errors = total_warnings = 0

    def report(name, errors, warnings):
        nonlocal total_errors, total_warnings
        total_errors += len(errors)
        total_warnings += len(warnings)
        status = "FAIL" if errors else ("WARN" if warnings else "ok")
        print(f"{status:4}  {name}")
        for line in errors:
            print(f"      error: {line}")
        for line in warnings:
            print(f"      warning: {line}")

    errors, warnings = check_base_poses(base_validator, measured["base_poses"])
    report(BASE_POSES.name, errors, warnings)
    base_poses = json.loads(BASE_POSES.read_text())["poses"] if not errors else {}
    base_names = set(base_poses)

    motions_dir = Path(args.motions).resolve() if args.motions else MOTIONS.resolve()
    ids = args.ids or sorted(set(loaded.motion_files) | set(loaded.problems))
    unanimated = 0
    for move_id in ids:
        path = loaded.motion_files.get(move_id)
        if move_id in loaded.problems:
            report(f"{move_id}.json", loaded.problems[move_id], [])
        elif path is None and library.get(move_id, {}).get("animation", {}).get("status") == "none":
            # A card may say on purpose that the move is not animated.
            unanimated += 1
            print(f"none  {move_id}: the card has no animation (animation.status none), nothing to check")
        elif path is None:
            report(f"{move_id}.json", ["file not found"], [])
        else:
            # A card that uses another move's motion file says so.
            reused = path.resolve().parent != motions_dir or path.stem != move_id
            name = f"{move_id} (uses {shown_path(path)})" if reused else path.name
            errors, warnings = check_motion(move_id, path, motion_validator, library, base_names, measured["motions"],
                                            base_poses)
            if sampled is not None:
                warnings = warnings + sampled_warnings(sampled.get(move_id))
            report(name, errors, warnings)

    skipped = f" ({unanimated} without animation)" if unanimated else ""
    print(f"\n{len(ids) - unanimated} motion files and the base poses checked{skipped}: "
          f"{total_errors} errors, {total_warnings} warnings")
    if sampled is not None:
        print(sampled_summary(sampled))
        if args.sampled_json:
            Path(args.sampled_json).write_text(json.dumps(sampled_result, indent=1) + "\n")
            print(f"sampled findings written to {args.sampled_json}")
    return 1 if total_errors else 0


if __name__ == "__main__":
    sys.exit(main())
