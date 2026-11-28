"""Tests for scripts/mobility_day_to_workout.py and the --library and
--motions options of scripts/build_player.py.

Run with:  uv run --with pytest --with jsonschema pytest tests/

The expected steps of the three example days (March 8th Day, October 1st
Day, December Day 31) are written out here by hand from programs.json, so a
wrong rule in the converter cannot hide behind its own helper functions.
"""
import importlib.util
import json
import re
import subprocess
import sys
from pathlib import Path

import pytest
from jsonschema import Draft202012Validator
from referencing import Registry, Resource

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS = ROOT / "scripts"
SOURCE = ROOT / "data" / "sources" / "mobility-bundle"
CARDS = SOURCE / "moves"
MOTIONS = SOURCE / "motions"

sys.path.insert(0, str(SCRIPTS))
spec = importlib.util.spec_from_file_location("mobility_day_to_workout", SCRIPTS / "mobility_day_to_workout.py")
md = importlib.util.module_from_spec(spec)
spec.loader.exec_module(md)
import build_player  # noqa: E402
from move_library import load_library  # noqa: E402

MARCH = "30-day-mobility-challenge-part-1-march"
OCTOBER = "30-day-mobility-resurrection-challenge-october"
DECEMBER = "december-30-day-mobility-challenge-december"


@pytest.fixture(scope="session")
def programs():
    return json.loads((SOURCE / "programs.json").read_text())


@pytest.fixture(scope="session")
def cards():
    cards, problems = md.read_cards(CARDS)
    assert not problems
    return cards


@pytest.fixture(scope="session")
def exercises():
    return {e["id"]: e for e in json.loads((SOURCE / "exercises.json").read_text())}


@pytest.fixture(scope="session")
def validator():
    registry = Registry()
    for name in ("routine.schema.json", "workout.schema.json"):
        registry = registry.with_resource(name, Resource.from_contents(json.loads((ROOT / "schema" / name).read_text())))
    return Draft202012Validator(json.loads((ROOT / "schema" / "workout.schema.json").read_text()), registry=registry)


def convert(programs, cards, program_id, day_id, seed=None):
    program, day = md.find_day(programs, program_id, day_id)
    return md.day_to_workout(program, day, cards, seed)[0]


@pytest.fixture(scope="session")
def all_days(programs, cards):
    """Every day that has exercises, converted: {day id: (day, workout)}."""
    out = {}
    for program in programs["programs"]:
        for day in program["days"]:
            if day["exercises"]:
                out[day["id"]] = (day, md.day_to_workout(program, day, cards)[0])
    return out


def lengths(workout):
    return [s["end_s"] - s["start_s"] for s in workout["steps"]]


# --- The three example days ------------------------------------------------------

def test_march_day_8_timing_rounds_and_sides(programs, cards):
    w = convert(programs, cards, MARCH, "day-08")
    one_round = [("1-4-couch-stretch-hip-flexor-lunges", "side_a"), ("1-4-couch-stretch-hip-flexor-lunges", "side_b"),
                 ("unassisted-90-90-switches", "both"),
                 ("table-top-forward-hip-rotation", "side_a"), ("table-top-forward-hip-rotation", "side_b")]
    assert [(s["exercise_id"], s["side"]) for s in w["steps"]] == one_round * 3
    assert [s["round"] for s in w["steps"]] == [1] * 5 + [2] * 5 + [3] * 5
    assert lengths(w) == [60] * 15 and w["total_s"] == 15 * 60
    assert w["pacing"] == "continuous"
    assert {s["phase"] for s in w["steps"]} == {"main"}
    # Continuous: no gaps, so the player never stops between steps.
    assert all(b["start_s"] == a["end_s"] for a, b in zip(w["steps"], w["steps"][1:]))


def test_october_day_1_pools_and_sections(programs, cards):
    w = convert(programs, cards, OCTOBER, "day-01")
    steps = w["steps"]
    warm = [s for s in steps if s["phase"] == "warmup"]
    main = [s for s in steps if s["phase"] == "main"]
    cool = [s for s in steps if s["phase"] == "cooldown"]
    # Warm up: choose 3 (the first three), 30 s each, 2 rounds.
    assert [s["exercise_id"] for s in warm] == ["squat-raises", "kneeling-torso-twists", "dynamic-cobras"] * 2
    assert lengths({"steps": warm}) == [30] * 6
    # Main: 5 exercises, 3 rounds, 1 minute each.
    first = ["cat-cow", "rotational-spinal-wave", "laying-leg-overs", "jefferson-curl-bodyweight",
             "childs-pose-to-cobra-flow"]
    assert [s["exercise_id"] for s in main] == first * 3
    assert lengths({"steps": main}) == [60] * 15
    assert [s["round"] for s in main] == [1] * 5 + [2] * 5 + [3] * 5
    # Only the circuit with the most rounds is labelled (one N for the workout).
    assert not any("round" in s for s in warm + cool)
    # Cool down: choose 1; the left and right entries of one move are one choice.
    assert [(s["exercise_id"], s["side"]) for s in cool] == [("spinal-twist-holds", "side_a"),
                                                           ("spinal-twist-holds", "side_b")]
    assert sum(lengths({"steps": cool})) <= 2 * 60  # the day says 1 to 2 minutes
    assert w["total_s"] == 3 * 60 + 15 * 60 + 2 * 60
    assert w["pacing"] == "continuous"
    assert "Chosen: Warm Up: Squat Raises, Kneeling Torso Twists, Dynamic Cobras; Cool Down: Spinal Twist Hold." in w["note"]


def test_choose_seed_picks_other_moves_deterministically(programs, cards):
    default = convert(programs, cards, OCTOBER, "day-01")
    picks = {}
    for seed in range(12):
        w = convert(programs, cards, OCTOBER, "day-01", seed)
        assert w == convert(programs, cards, OCTOBER, "day-01", seed)
        warm = [s["exercise_id"] for s in w["steps"] if s["phase"] == "warmup"]
        assert len(warm) == 6 and len(set(warm)) == 3 and warm[:3] == warm[3:]
        cool = [(s["exercise_id"], s["side"]) for s in w["steps"] if s["phase"] == "cooldown"]
        # A two-sided choice keeps both sides; a one-sided choice is one step.
        assert len(cool) == 1 or cool == [("spinal-twist-holds", "side_a"), ("spinal-twist-holds", "side_b")]
        picks[seed] = (tuple(warm[:3]), tuple(cool))
        assert f"choose seed {seed}" in w["note"]
    assert len(set(picks.values())) > 3
    first = tuple(s["exercise_id"] for s in default["steps"] if s["phase"] == "warmup")[:3]
    assert any(warm != first for warm, _ in picks.values())


def test_december_day_31_groups_reps_and_pacing(programs, cards):
    w = convert(programs, cards, DECEMBER, "day-31")
    assert w["pacing"] == "self_paced"
    main = [s for s in w["steps"] if s["phase"] == "main"]
    triple = [("short-foot-exercise", "both", 15), ("single-leg-box-tibialias-raise", "side_a", 12),
              ("single-leg-box-tibialias-raise", "side_b", 12),
              ("single-leg-balance-drill", "side_a", None), ("single-leg-balance-drill", "side_b", None)]
    singles = [("toe-engaged-calf-raises", "both", 15)] * 3 + [("wall-sit-tibialis-raise", "both", 15)] * 3
    assert [(s["exercise_id"], s["side"], s["reps"]) for s in main] == triple * 3 + singles
    # The triple set is a circuit of 3 rounds; the singles are straight sets.
    assert [s.get("round") for s in main] == [1] * 5 + [2] * 5 + [3] * 5 + [None] * 6
    # "3 x 20 sec each side" is timed and runs on its clock; reps wait for Done.
    balance = [s for s in main if s["exercise_id"] == "single-leg-balance-drill"]
    assert all(s["mode"] == "hold" and s["end_s"] - s["start_s"] == 20 for s in balance)
    assert all(s["mode"] == "reps" for s in main if s["reps"])
    warm = [s for s in w["steps"] if s["phase"] == "warmup"]
    assert [s["exercise_id"] for s in warm] == ["standing-good-mornings", "downward-walk-outs"]
    assert lengths({"steps": warm}) == [30, 30]
    cool = [s for s in w["steps"] if s["phase"] == "cooldown"]
    assert [(s["exercise_id"], s["end_s"] - s["start_s"]) for s in cool] == [("diaphragmatic-breathing", 120)]
    # Self-paced: time to get into position where the body position changes.
    for a, b in zip(w["steps"], w["steps"][1:]):
        assert b["start_s"] - a["end_s"] == (0 if a["end_position"] == b["position"] else md.POSITION_CHANGE_S["self_paced"])


def test_rep_step_length_is_an_estimate_from_the_card(programs, cards):
    w = convert(programs, cards, DECEMBER, "day-31")
    for step in w["steps"]:
        if step["reps"]:
            rep_s = cards[step["exercise_id"]]["rep_s"] or md.DEFAULT_REP_S
            assert step["end_s"] - step["start_s"] == max(1, -(-step["reps"] * rep_s // 1))


# --- Every day ---------------------------------------------------------------------

def test_every_day_with_exercises_converts_and_validates(all_days, validator):
    assert len(all_days) > 150
    for day_id, (_, workout) in all_days.items():
        errors = [e.message for e in validator.iter_errors(workout)]
        assert not errors, f"{day_id}: {errors[:3]}"
        assert workout["request"] is None
        steps = workout["steps"]
        assert [s["n"] for s in steps] == list(range(1, len(steps) + 1))
        assert workout["total_s"] == steps[-1]["end_s"]


def test_pacing_choice(all_days):
    """A day with any rep count is self-paced; a day with only times plays
    straight through. Timed steps never use a mode that waits."""
    seen = set()
    for day_id, (day, workout) in all_days.items():
        has_reps = any(s["reps"] for s in workout["steps"])
        assert workout["pacing"] == ("self_paced" if has_reps else "continuous"), day_id
        for step in workout["steps"]:
            assert (step["mode"] in ("reps", "pulse")) == (step["reps"] is not None), day_id
        seen.add(workout["pacing"])
    assert seen == {"continuous", "self_paced"}
    assert all_days["beginner-30-day-mobility-challenge-september--week-1"][1]["pacing"] == "continuous"
    assert all_days["runners-mobility-strengthening-challenge-august--days-01-07"][1]["pacing"] == "self_paced"


def test_sides_follow_the_source(all_days, cards):
    """left and right entries become side_a and side_b (the player draws side_a
    on the left); "each side" on a one-sided move becomes both, left first."""
    for day_id, (day, workout) in all_days.items():
        sides = {s["side"] for s in workout["steps"]}
        if any(e["side"] for e in day["exercises"]):
            assert {"side_a", "side_b"} <= sides, day_id
        for a, b in zip(workout["steps"], workout["steps"][1:]):
            if a["side"] == "side_a" and b["exercise_id"] == a["exercise_id"] and b["side"].startswith("side"):
                assert b["side"] == "side_b"
        for step in workout["steps"]:
            if step["side"] in ("side_a", "side_b"):
                assert cards[step["exercise_id"]]["unilateral"], (day_id, step["exercise_id"])


def test_text_comes_from_the_cards(all_days, cards):
    for day_id, (_, workout) in all_days.items():
        for step in workout["steps"]:
            card = cards[step["exercise_id"]]
            assert (step["name"], step["description"]) == (card["name"], card["description"]), day_id


# --- Copied-text guard ---------------------------------------------------------------

def words(text):
    return re.findall(r"[a-z0-9]+", text.lower().replace("’", "").replace("'", ""))


def word_runs(text, n=8):
    w = words(text)
    return {tuple(w[i:i + n]) for i in range(len(w) - n + 1)}


def source_strings(node, inside=False):
    """Every string under a key ending in _source, written independently of
    the converter's own helper."""
    if isinstance(node, str):
        return [node] if inside else []
    if isinstance(node, dict):
        return [s for k, v in node.items() for s in source_strings(v, inside or k.endswith("_source"))]
    if isinstance(node, list):
        return [s for v in node for s in source_strings(v, inside)]
    return []


def all_strings(node):
    if isinstance(node, str):
        return [node]
    if isinstance(node, dict):
        return [s for v in node.values() for s in all_strings(v)]
    if isinstance(node, list):
        return [s for v in node for s in all_strings(v)]
    return []


def shared_runs(workout, day, exercises):
    coach = set()
    texts = source_strings(day) + [t for e in {x["exercise_id"] for x in day["exercises"]}
                                   for t in source_strings(exercises.get(e, {}))]
    for text in texts:
        coach |= word_runs(text)
    shown = set()
    for text in all_strings(workout):
        shown |= word_runs(text)
    return shown & coach


def test_no_workout_copies_the_coachs_words(all_days, exercises):
    for day_id, (day, workout) in all_days.items():
        copied = shared_runs(workout, day, exercises)
        assert not copied, f"{day_id}: {' '.join(sorted(copied)[0])}"


def test_copied_text_guard_catches_a_copied_sentence(programs, cards, exercises):
    program, day = md.find_day(programs, MARCH, "day-08")
    workout = md.day_to_workout(program, day, cards)[0]
    caption = day["exercises"][0]["caption_source"]
    workout["steps"][0]["description"] = "Do this: " + caption
    assert shared_runs(workout, day, exercises)
    assert md.copied_runs(workout, md.day_coach_texts(day, exercises))
    # Seven words in a row are allowed, eight are not.
    w = caption.split()
    workout["steps"][0]["description"] = "Do this: " + " ".join(w[:7]) + " then rest."
    assert not md.copied_runs(workout, md.day_coach_texts(day, exercises))


# --- Command line and errors ---------------------------------------------------------

def run(*args):
    return subprocess.run([sys.executable, "-I", str(SCRIPTS / "mobility_day_to_workout.py"), *map(str, args)],
                          capture_output=True, text=True, cwd=ROOT)


def test_command_line_writes_a_valid_workout(tmp_path, validator):
    out = tmp_path / "march.json"
    result = run(MARCH, "8th Day", "--out", out)
    assert result.returncode == 0, result.stderr
    assert "15 steps, 15:00, continuous" in result.stderr
    workout = json.loads(out.read_text())
    assert validator.is_valid(workout)
    same = tmp_path / "same.json"
    assert run(MARCH, f"{MARCH}--day-08", "--out", same).returncode == 0
    assert same.read_text() == out.read_text()


@pytest.mark.parametrize("args, message", [
    (("no-such-program", "day-01"), "unknown program id 'no-such-program'"),
    ((MARCH, "day-99"), "unknown day 'day-99'"),
    (("better-mobility-better-sex-may", "day-01"), "only a follow-along video and no exercise list: nothing to play"),
    (("buttery-hips-in-30-days-challenge-june", "week-1"), "only a follow-along video"),
    (("daily-basics-mobility-challenge-november", "untitled-166c91ea"), "has no exercises: nothing to play"),
])
def test_clear_errors(tmp_path, args, message):
    out = tmp_path / "w.json"
    result = run(*args, "--out", out)
    assert result.returncode == 2
    assert message in result.stderr
    assert not out.exists()


# --- build_player.py with the second library ------------------------------------------

def page_data(html: str) -> dict:
    text = re.search(r'<script type="application/json" id="workout-data">(.*?)</script>', html, re.S).group(1)
    return json.loads(text.replace("<\\/", "</"))


def build_with_cards(workout):
    return page_data(build_player.build(workout, load_library(CARDS, MOTIONS)))


def follow_motion(move_id, seen=()):
    """The motion file a card uses, followed by hand."""
    card = json.loads((CARDS / f"{move_id}.json").read_text())
    source = card["animation"]["motion"]
    if source == "own":
        return MOTIONS / f"{move_id}.json"
    if source == "library":
        return ROOT / "data" / "motions" / f"{card['same_as']['library_id']}.json"
    if source == "mobility":
        return follow_motion(card["same_as"]["mobility_id"], seen + (move_id,))
    return None


def test_build_uses_the_cards_motions_and_cues(programs, cards):
    for program_id, day_id in ((OCTOBER, "day-01"), (OCTOBER, "day-02"), (DECEMBER, "day-31"), (DECEMBER, "day-32")):
        workout = convert(programs, cards, program_id, day_id)
        data = build_with_cards(workout)
        for move_id in {s["exercise_id"] for s in workout["steps"]}:
            path = follow_motion(move_id)
            if path is None:
                assert move_id not in data["motions"]
            else:
                assert data["motions"][move_id] == json.loads(path.read_text()), move_id
            cues = cards[move_id]["cues"]
            assert data["moves"][move_id]["cue"] == (cues[0] if cues else "")
        bases = {k["base"] for m in data["motions"].values() for k in m["keyframes"]}
        assert bases <= set(data["basePoses"])
    # Both kinds of reuse occur in these days.
    assert cards["side-lying-banded-hip-abduction"]["animation"]["motion"] == "library"
    assert cards["90-90-hip-switches"]["animation"]["motion"] == "mobility"


def test_card_without_animation_builds_with_the_fallback(programs, cards):
    workout = convert(programs, cards, DECEMBER, "day-31")
    assert cards["short-foot-exercise"]["animation"]["status"] == "none"
    data = build_with_cards(workout)
    assert "short-foot-exercise" not in data["motions"] and "diaphragmatic-breathing" not in data["motions"]
    assert "No animation for this move yet" in build_player.build(workout, load_library(CARDS, MOTIONS))


def test_build_command_line_with_library(tmp_path, programs, cards):
    workout = tmp_path / "w.json"
    workout.write_text(json.dumps(convert(programs, cards, MARCH, "day-08")))
    out = tmp_path / "w.html"
    result = subprocess.run([sys.executable, "-I", str(SCRIPTS / "build_player.py"), workout, "--out", out,
                             "--library", CARDS, "--motions", MOTIONS], capture_output=True, text=True)
    assert result.returncode == 0, result.stderr
    data = page_data(out.read_text())
    assert set(data["motions"]) == {"1-4-couch-stretch-hip-flexor-lunges", "unassisted-90-90-switches",
                                    "table-top-forward-hip-rotation"}


def test_broken_card_stops_the_build(tmp_path, programs, cards):
    moves = tmp_path / "moves"
    moves.mkdir()
    for path in CARDS.glob("*.json"):
        (moves / path.name).write_text(path.read_text())
    broken = json.loads((moves / "cat-cow.json").read_text())
    broken["position"] = "squatting"
    (moves / "cat-cow.json").write_text(json.dumps(broken))
    workout = convert(programs, cards, OCTOBER, "day-01")
    with pytest.raises(SystemExit) as stop:
        build_player.build(workout, load_library(moves, MOTIONS))
    assert "card cat-cow.json: position" in str(stop.value)


def test_default_build_is_unchanged(tmp_path):
    """Without the options, and with the first library named explicitly, the
    page is the same."""
    for name in ("examples/foundation-5min.json", "examples/strength-circuit.sample.json"):
        workout = json.loads((ROOT / name).read_text())
        default = build_player.build(workout)
        explicit = build_player.build(workout, load_library(ROOT / "data" / "exercises.json", ROOT / "data" / "motions"))
        assert default == explicit
        library = {m["id"]: m for m in json.loads((ROOT / "data" / "exercises.json").read_text())}
        for step in workout["steps"]:
            cues = library.get(step["exercise_id"], {}).get("cues") or []
            assert page_data(default)["moves"][step["exercise_id"]]["cue"] == (cues[0] if cues else "")
