#!/usr/bin/env python3
"""Turn one day of a mobility program into a workout the player can play.

Run:  python3 -I scripts/mobility_day_to_workout.py PROGRAM_ID DAY_ID --out FILE.json [--choose-seed N]
      python3 -I scripts/build_player.py FILE.json --out FILE.html \\
          --library data/sources/mobility-bundle/moves --motions data/sources/mobility-bundle/motions

PROGRAM_ID is a program id in data/sources/mobility-bundle/programs.json.
DAY_ID is a day id, the part after "--" (for example day-08), or the day's
title (for example "8th Day"). The output follows schema/workout.schema.json.

How a day becomes steps:
- Each section (warm up, main, cool down) is a block, in page order. A day
  without sections is one main block with the day's format.
- An entry with a time (its dose, or the block's seconds per exercise) is a
  timed step of that length. An entry with reps is a rep step.
- A block with rounds plays its entries in page order, once per round. A
  December group ("Super Set", "Triple Set") plays its entries in turn for
  its sets; a "Single" group does each entry's sets back to back.
- "Choose N" pools take the first N choices, or N picked by --choose-seed.
  The two sides of one move count as one choice. Of the options for one slot
  (easy, difficult), the first is taken.
- An entry marked left or right is one step on that side; a dose "each side"
  on a one-sided move is two steps, left then right. The workout format has
  no left and right, only side_a and side_b; the player always shows side_a
  on the left and side_b on the right (player/motion.js), so left becomes
  side_a and right side_b.
- Pacing: a day with any rep step is self_paced (the person marks reps
  done); a day with only timed steps is continuous.

All text shown to the person (names, descriptions) comes from the move cards
(data/sources/mobility-bundle/moves), which are written in new words. No
`_source` field of the source is copied; the script refuses to write a
workout that shares COPY_RUN_WORDS words in a row with the day's coach text.
What the workout format cannot hold (rests, pools, group names, rep ranges)
is listed on stderr and in the workout's note.
"""
import argparse
import json
import math
import random
import sys
from pathlib import Path

# `python3 -I` leaves the script's folder off the import path.
sys.path.insert(0, str(Path(__file__).resolve().parent))
from compose_workout import PHASES, POSITION_CHANGE_S  # noqa: E402
from move_library import read_cards  # noqa: E402
from validate_mobility_moves import COPY_RUN_WORDS, runs  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
SOURCE_DIR = ROOT / "data" / "sources" / "mobility-bundle"
PROGRAMS = SOURCE_DIR / "programs.json"
EXERCISES = SOURCE_DIR / "exercises.json"
CARDS = SOURCE_DIR / "moves"

PHASE_OF_ROLE = {"warm_up": "warmup", "main": "main", "cool_down": "cooldown", "other": "main", None: "main"}
# Card targets that the workout format (routine.schema.json) has no word for:
# the nearest area, or None to leave the target out.
TARGET_MAP = {"hip_flexors": "hips", "feet": "ankles", "knees": None, "shins": None, "elbows": None}
# Seconds per repetition when a card has no rep_s (a hold done for reps).
DEFAULT_REP_S = 3
SIDE_OF = {"left": "side_a", "right": "side_b"}


class DayError(Exception):
    """A day that cannot be turned into a workout, with the reason."""


# --- Reading the source --------------------------------------------------------

def find_day(programs: dict, program_id: str, day_id: str) -> tuple[dict, dict]:
    by_id = {p["id"]: p for p in programs["programs"]}
    if program_id not in by_id:
        raise DayError(f"unknown program id {program_id!r}; the programs are:\n  " + "\n  ".join(by_id))
    program = by_id[program_id]
    for day in program["days"]:
        if day_id in (day["id"], day["id"].split("--", 1)[1], day["title"]):
            return program, day
    days = [f"{d['id'].split('--', 1)[1]}  ({d['title']})" for d in program["days"]]
    raise DayError(f"unknown day {day_id!r} in {program_id}; its days are:\n  " + "\n  ".join(days))


def first_option_per_slot(entries: list, dropped: list, cards: dict) -> list:
    """Entries that share a slot are options (easy, difficult); keep the first."""
    kept, seen = [], set()
    for entry in entries:
        if entry["slot"] in seen:
            dropped.append(f"option {name_of(entry, cards)} (another option of the same slot was taken)")
            continue
        seen.add(entry["slot"])
        kept.append(entry)
    return kept


def name_of(entry: dict, cards: dict) -> str:
    card = cards.get(entry["exercise_id"])
    return card["name"] if card else entry["exercise_id"]


def blocks_of(day: dict) -> list:
    """The day's blocks in page order: {role, title, format, entries}. A main
    section without its own rounds or time takes them from the day's format,
    which describes the main workout."""
    if not day["sections"]:
        return [{"role": None, "title": None, "format": day["format"], "entries": day["exercises"]}]
    blocks = []
    for section in day["sections"]:
        entries = [e for e in day["exercises"] if e["section"] == section["title"]]
        fmt = dict(section["format"])
        if section["role"] in ("main", "other"):
            for key in ("rounds", "seconds_per_exercise"):
                if fmt[key] is None:
                    fmt[key] = day["format"][key]
        if entries:
            blocks.append({"role": section["role"], "title": section["title"], "format": fmt, "entries": entries})
    orphans = [e for e in day["exercises"] if e["section"] not in {s["title"] for s in day["sections"]}]
    if orphans:
        blocks.append({"role": None, "title": None, "format": day["format"], "entries": orphans})
    return blocks


def units_of(entries: list) -> list:
    """Entries grouped into choices: the left and right entries of one move
    that follow each other are one choice, every other entry is its own."""
    units = []
    for entry in entries:
        last = units[-1] if units else None
        if (last and entry["side"] and last[-1]["side"] and len(last) == 1
                and last[0]["exercise_id"] == entry["exercise_id"] and last[0]["side"] != entry["side"]):
            last.append(entry)
        else:
            units.append([entry])
    return units


def choose_units(units: list, count: int, seed: int | None, rng: random.Random) -> list:
    """The first `count` choices, or `count` picked at random (kept in page order)."""
    if count >= len(units):
        return units
    if seed is None:
        return units[:count]
    picked = sorted(rng.sample(range(len(units)), count))
    return [units[i] for i in picked]


# --- Steps -----------------------------------------------------------------------

def step_sides(entry: dict, card: dict) -> list:
    if entry["side"]:
        return [SIDE_OF[entry["side"]]]
    per_side = bool((entry["dose"] or {}).get("per_side"))
    if per_side and card["unilateral"]:
        return ["side_a", "side_b"]
    if per_side:
        # The card says the move has no one-sided version: it alternates.
        return ["alternating"]
    return ["both"]


def measure_of(entry: dict, fmt: dict, pool_seconds: int | None) -> tuple[str, int] | None:
    """("timed", seconds) or ("reps", count) for one side of an entry."""
    dose = entry["dose"] or {}
    if dose.get("seconds"):
        return "timed", dose["seconds"]
    if dose.get("reps"):
        return "reps", dose["reps"]
    if fmt["seconds_per_exercise"]:
        return "timed", fmt["seconds_per_exercise"]
    if pool_seconds:
        return "timed", pool_seconds
    return None


def targets_of(card: dict) -> list:
    out = []
    for target in card["targets"]:
        target = TARGET_MAP.get(target, target)
        if target and target not in out:
            out.append(target)
    return out


def make_step(card: dict, phase: str, side: str, measure: tuple) -> dict:
    kind, amount = measure
    if kind == "timed":
        # A timed step must run on its clock in both pacing models: hold for
        # a still pose, flow for anything that moves (the player loops the
        # motion the same way for flow and reps, and counts the time down).
        mode, reps, seconds = ("hold" if card["mode"] == "hold" else "flow"), None, amount
    else:
        mode = "pulse" if card["mode"] == "pulse" else "reps"
        reps, seconds = amount, max(1, math.ceil(amount * (card["rep_s"] or DEFAULT_REP_S)))
    return {
        "phase": phase, "exercise_id": card["id"], "name": card["name"], "kind": card["kind"],
        "mode": mode, "side": side, "reps": reps, "position": card["position"],
        "end_position": card["end_position"], "targets": targets_of(card), "bridge": False,
        "description": card["description"], "_seconds": seconds,
    }


def entry_steps(entry: dict, cards: dict, phase: str, fmt: dict, pool_seconds: int | None) -> list:
    card = cards[entry["exercise_id"]]
    measure = measure_of(entry, fmt, pool_seconds)
    if measure is None:
        raise DayError(f"no time or reps for {card['name']} ({entry['exercise_id']}): "
                       "neither its dose nor its section says how long")
    return [make_step(card, phase, side, measure) for side in step_sides(entry, card)]


def is_single_group(label: str) -> bool:
    return "single" in label.lower()


def block_steps(block: dict, cards: dict, choose_seed: int | None, rng: random.Random,
                chosen: list, dropped: list) -> list:
    """The steps of one block, each with a private "_circuit" (id, rounds,
    round) so that rounds can be labelled once the whole day is known."""
    fmt, phase = block["format"], PHASE_OF_ROLE[block["role"]]
    label = block["title"] or "the day"
    entries = first_option_per_slot(block["entries"], dropped, cards)
    units = units_of(entries)
    pool_seconds = None
    if fmt["choose"]:
        picked = choose_units(units, fmt["choose"], choose_seed, rng)
        left_out = [u for u in units if u not in picked]
        chosen.append(f"{label}: {', '.join(name_of(u[0], cards) for u in picked)}")
        if left_out:
            dropped.append(f"{label}: the other choices ({', '.join(name_of(u[0], cards) for u in left_out)}); "
                           f"the day says to choose {fmt['choose']}")
        units = picked
        if not fmt["seconds_per_exercise"] and fmt["total_minutes"]:
            # Each choice gets its share of the stated time, on each side of a
            # two-sided choice, as long as the pool stays within its upper limit;
            # otherwise the sides share it.
            pool_seconds = fmt["total_minutes"] * 60 // fmt["choose"]
            limit_s = (fmt["total_minutes_max"] or fmt["total_minutes"]) * 60
            if pool_seconds * sum(len(u) for u in units) > limit_s:
                pool_seconds //= max(len(u) for u in units)
            if fmt["total_minutes_max"]:
                used = pool_seconds * sum(len(u) for u in units)
                dropped.append(f"{label}: a range of {fmt['total_minutes']} to {fmt['total_minutes_max']} minutes; "
                               f"it takes {used // 60}:{used % 60:02d} here")
    if fmt["rest_seconds"]:
        dropped.append(f"{label}: {fmt['rest_seconds']} s of rest (the player has no rest here)")
    for entry in (e for u in units for e in u):
        dose = entry["dose"] or {}
        if dose.get("reps_max") or dose.get("seconds_max"):
            dropped.append(f"{name_of(entry, cards)}: the upper end of its range")
        if "rest" in dose.get("text", "").lower():
            dropped.append(f"{name_of(entry, cards)}: a rest or repeat inside its dose")
        if dose.get("per_side") and not entry["side"] and not cards[entry["exercise_id"]]["unilateral"]:
            dropped.append(f"{name_of(entry, cards)}: \"each side\" (the move card has no one-sided version, "
                           "so it is one alternating step)")

    sets = [(e["dose"] or {}).get("sets") for u in units for e in u]
    sets = [s for s in sets if s]
    grouped = any(e["group"] for u in units for e in u)
    steps = []
    if not grouped:
        rounds = fmt["rounds"] or (max(sets) if sets else 1)
        if fmt["rounds"] and sets and set(sets) != {fmt["rounds"]}:
            dropped.append(f"{label}: sets per exercise that differ from its {fmt['rounds']} rounds")
        for r in range(1, rounds + 1):
            for entry in (e for u in units for e in u):
                for step in entry_steps(entry, cards, phase, fmt, pool_seconds):
                    steps.append(dict(step, _circuit=(id(block), rounds, r)))
        return steps
    # Groups: consecutive entries with the same group index.
    groups = []
    for entry in (e for u in units for e in u):
        key = (entry["group"] or {}).get("index")
        if groups and key is not None and groups[-1][0] == key:
            groups[-1][1].append(entry)
        else:
            groups.append((key, [entry]))
    labels = sorted({e["group"]["label"] for _, g in groups for e in g if e["group"]})
    dropped.append(f"{label}: the group names ({', '.join(labels)}); a group plays as rounds of its moves, "
                   "a \"Single\" group as sets of one move after another")
    for index, (key, group) in enumerate(groups):
        group_sets = max([(e["dose"] or {}).get("sets") or 0 for e in group] + [fmt["rounds"] or 0]) or 1
        single = group[0]["group"] is None or is_single_group(group[0]["group"]["label"])
        if single:
            for entry in group:
                for r in range(1, group_sets + 1):
                    for step in entry_steps(entry, cards, phase, fmt, pool_seconds):
                        steps.append(dict(step, _circuit=None))
        else:
            for r in range(1, group_sets + 1):
                for entry in group:
                    for step in entry_steps(entry, cards, phase, fmt, pool_seconds):
                        steps.append(dict(step, _circuit=((id(block), index), group_sets, r)))
    return steps


def label_rounds(steps: list, dropped: list) -> None:
    """Give `round` to the steps of the circuits with the most rounds. The
    player shows "Round r of N" with one N for the whole workout, so a
    circuit with fewer rounds would get a wrong label; it gets none."""
    counts = {c[1] for c in (s["_circuit"] for s in steps) if c}
    most = max(counts, default=1)
    if most < 2:
        return
    if len(counts - {1}) > 1:
        dropped.append(f"round numbers of the parts with fewer than {most} rounds (the steps are there, unlabelled)")
    for step in steps:
        circuit = step["_circuit"]
        if circuit and circuit[1] == most:
            step["round"] = circuit[2]


def place_steps(steps: list, pacing: str) -> list:
    """Number the steps, give them times, and the link to the step before."""
    clock, out = 0, []
    for n, step in enumerate(steps, 1):
        prev = out[-1] if out else None
        same_position = prev is not None and prev["end_position"] == step["position"]
        if prev and not same_position:
            clock += POSITION_CHANGE_S[pacing]
        # There is no evidence from videos for these days, so evidence is 0.
        link = {"kind": "start" if prev is None else "same_position" if same_position else "position_change",
                "evidence": 0, "videos": 0}
        placed = {"n": n, "start_s": clock, "end_s": clock + step["_seconds"]}
        placed.update({k: v for k, v in step.items() if not k.startswith("_")})
        placed["link"] = link
        clock = placed["end_s"]
        out.append(placed)
    return out


def check_phase_order(steps: list) -> None:
    order = [PHASES.index(s["phase"]) for s in steps]
    if order != sorted(order):
        raise DayError("the day's sections are not in the order warm up, main, cool down")


# --- Copied-text guard -------------------------------------------------------------

def source_texts(node) -> list:
    """Every string under a key that ends in _source, at any depth."""
    found = []
    if isinstance(node, dict):
        for key, value in node.items():
            if key.endswith("_source"):
                found += strings_in(value)
            else:
                found += source_texts(value)
    elif isinstance(node, list):
        for item in node:
            found += source_texts(item)
    return found


def strings_in(node) -> list:
    if isinstance(node, str):
        return [node]
    if isinstance(node, dict):
        return [s for v in node.values() for s in strings_in(v)]
    if isinstance(node, list):
        return [s for v in node for s in strings_in(v)]
    return []


def day_coach_texts(day: dict, exercises: dict) -> list:
    """The coach's own words for a day: its _source fields and those of its
    exercises in exercises.json."""
    texts = source_texts(day)
    for exercise_id in {e["exercise_id"] for e in day["exercises"]}:
        texts += source_texts(exercises.get(exercise_id, {}))
    return texts


def copied_runs(workout: dict, coach_texts: list) -> set:
    coach = set().union(*(runs(t) for t in coach_texts)) if coach_texts else set()
    shown = set().union(*(runs(t) for t in strings_in(workout)))
    return shown & coach


# --- The workout -------------------------------------------------------------------

def day_to_workout(program: dict, day: dict, cards: dict, choose_seed: int | None = None) -> tuple[dict, list]:
    """The workout for one day, and the list of what it leaves out."""
    if not day["exercises"]:
        if day["follow_along_videos"]:
            raise DayError(f"{day['id']} has only a follow-along video and no exercise list: nothing to play")
        raise DayError(f"{day['id']} has no exercises: nothing to play")
    missing = sorted({e["exercise_id"] for e in day["exercises"]} - set(cards))
    if missing:
        raise DayError(f"no usable move card for: {', '.join(missing)}")
    rng = random.Random(choose_seed)
    chosen, dropped = [], []
    steps = []
    for block in blocks_of(day):
        steps += block_steps(block, cards, choose_seed, rng, chosen, dropped)
    check_phase_order(steps)
    label_rounds(steps, dropped)
    pacing = "self_paced" if any(s["mode"] in ("reps", "pulse") for s in steps) else "continuous"
    placed = place_steps(steps, pacing)
    if day["follow_along_videos"]:
        dropped.append("the day's follow-along video")
    dropped.append("the coach's notes, captions and tips (not shown in the app)")
    program_name = program["title"].replace(f"({program['month_label']})", "").strip()
    if program_name.isupper():  # a title written in capitals reads as shouting on the page
        program_name = program_name.title()
    note = [f"Made by scripts/mobility_day_to_workout.py from {program['id']}, {day['id']}"
            + (f", choose seed {choose_seed}" if choose_seed is not None else "") + ".",
            f"Pacing {pacing}: " + ("the day has rep counts." if pacing == "self_paced" else "every step is timed.")]
    if chosen:
        note.append("Chosen: " + "; ".join(chosen) + ".")
    note.append("Left out: " + "; ".join(dropped) + ".")
    note.append("Link evidence is 0: these steps do not come from the videos of data/exercises.json.")
    workout = {
        "title": f"{day['heading'] or day['title']} · {program_name}",
        "note": " ".join(note),
        "request": None,
        "pacing": pacing,
        "total_s": placed[-1]["end_s"],
        "steps": placed,
    }
    return workout, dropped


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="Turn one day of a mobility program into a workout.")
    parser.add_argument("program", help="A program id in data/sources/mobility-bundle/programs.json.")
    parser.add_argument("day", help="A day id, the part after '--' (day-08), or the day's title ('8th Day').")
    parser.add_argument("--out", required=True, help="The workout JSON file to write.")
    parser.add_argument("--choose-seed", type=int, help="Pick the exercises of 'choose N' pools at random with "
                                                        "this seed (default: the first N).")
    args = parser.parse_args(argv)
    programs = json.loads(PROGRAMS.read_text())
    cards, problems = read_cards(CARDS, schema_check="if_available")
    try:
        program, day = find_day(programs, args.program, args.day)
        bad = sorted({e["exercise_id"] for e in day["exercises"]} & set(problems))
        if bad:
            raise DayError("move cards with errors: " + "; ".join(p for i in bad for p in problems[i]))
        workout, dropped = day_to_workout(program, day, cards, args.choose_seed)
    except DayError as error:
        print(f"error: {error}", file=sys.stderr)
        return 2
    exercises = {e["id"]: e for e in json.loads(EXERCISES.read_text())}
    copied = copied_runs(workout, day_coach_texts(day, exercises))
    if copied:
        sample = " ".join(sorted(copied)[0])
        print(f"error: the workout shares {COPY_RUN_WORDS} or more words in a row with the coach's text "
              f"(\"{sample} ...\"); fix the move card", file=sys.stderr)
        return 1
    Path(args.out).write_text(json.dumps(workout, indent=2, ensure_ascii=False) + "\n")
    minutes, seconds = divmod(workout["total_s"], 60)
    print(f"{len(workout['steps'])} steps, {minutes}:{seconds:02d}, {workout['pacing']}", file=sys.stderr)
    for line in dropped:
        print(f"left out: {line}", file=sys.stderr)
    print(args.out)
    return 0


if __name__ == "__main__":
    sys.exit(main())
