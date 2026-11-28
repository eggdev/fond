"""Invariant tests for scripts/compose_workout.py.

Run with:  uv run --with pytest --with jsonschema pytest tests/

Each test generates many workouts (several seeds, lengths and focus areas)
and checks a rule that every generated workout must follow. Links and the
supported position changes are recomputed here from data/transitions.json,
independently of the generator's own helper functions, so that a bug in those
helpers cannot hide itself.
"""
import importlib.util
import json
import subprocess
import sys
from collections import Counter
from pathlib import Path

import pytest
from jsonschema import Draft202012Validator
from referencing import Registry, Resource

ROOT = Path(__file__).resolve().parent.parent
SCRIPT = ROOT / "scripts" / "compose_workout.py"

spec = importlib.util.spec_from_file_location("compose_workout", SCRIPT)
cw = importlib.util.module_from_spec(spec)
sys.modules["compose_workout"] = cw
spec.loader.exec_module(cw)

# 36 requests: 12 seeds for each length, half with a focus.
FOCUSES = [None, ["core"], ["core", "glutes"], ["hamstrings", "hips"], None, ["arms", "shoulders"]]
REQUESTS = [
    (minutes, FOCUSES[(seed + i) % len(FOCUSES)], None if seed % 4 else "pilates", seed)
    for i, minutes in enumerate((10, 20, 45))
    for seed in range(1, 13)
]


def request_id(request):
    minutes, focus, style, seed = request
    return f"{minutes}min-{'+'.join(focus or ['full'])}-{style or 'any'}-seed{seed}"


@pytest.fixture(scope="session")
def kb():
    return cw.load_knowledge()


@pytest.fixture(scope="session")
def data():
    library = {m["id"]: m for m in json.loads((ROOT / "data" / "exercises.json").read_text())}
    transitions = json.loads((ROOT / "data" / "transitions.json").read_text())
    pairs = {(r["from"], r["to"]): r for r in transitions["pairs"]}
    changes = {(r["from"], r["to"]): r for r in transitions["position_changes"]}
    leaving = Counter()
    for (a, b), r in changes.items():
        if a != b:
            leaving[a] += r["count"]
    supported = {
        (a, b) for (a, b), r in changes.items()
        if a != b
        and r["count"] >= cw.SUPPORT_MIN_COUNT
        and r["videos"] >= cw.SUPPORT_MIN_VIDEOS
        and r["count"] >= cw.SUPPORT_MIN_SHARE * leaving[a]
    }
    return {"library": library, "pairs": pairs, "changes": changes, "supported": supported}


@pytest.fixture(scope="session")
def workouts(kb):
    return {request_id(r): cw.compose_workout(r[0], r[1], r[2], r[3], kb) for r in REQUESTS}


@pytest.fixture(scope="session")
def validator():
    registry = Registry()
    for name in ("routine.schema.json", "workout.schema.json"):
        schema = json.loads((ROOT / "schema" / name).read_text())
        registry = registry.with_resource(name, Resource.from_contents(schema))
    schema = json.loads((ROOT / "schema" / "workout.schema.json").read_text())
    Draft202012Validator.check_schema(schema)
    return Draft202012Validator(schema, registry=registry)


def pairs_of_steps(workout):
    steps = workout["steps"]
    return list(zip(steps, steps[1:]))


def test_enough_distinct_requests():
    assert len({r[3] for r in REQUESTS}) >= 12
    assert len(REQUESTS) >= 30
    assert {r[0] for r in REQUESTS} == {10, 20, 45}


def test_validates_against_schema(workouts, validator):
    for name, workout in workouts.items():
        errors = [e.message for e in validator.iter_errors(workout)]
        assert not errors, f"{name}: {errors[:3]}"


def test_generated_workouts_play_continuously(workouts):
    # The source routines are follow-along classes; see PACING in the generator.
    assert cw.PACING == "continuous"
    for name, workout in workouts.items():
        assert workout["pacing"] == "continuous", name


WORKOUT_FILES = sorted((ROOT / "examples").glob("*.json")) + sorted((ROOT / "workouts").glob("*.json"))
STRENGTH_SAMPLE = ROOT / "examples" / "strength-circuit.sample.json"


def test_workout_files_validate(validator):
    assert STRENGTH_SAMPLE in WORKOUT_FILES and len(WORKOUT_FILES) >= 5
    for path in WORKOUT_FILES:
        workout = json.loads(path.read_text())
        errors = [e.message for e in validator.iter_errors(workout)]
        assert not errors, f"{path.name}: {errors[:3]}"
        if workout["request"] is not None:
            assert workout["pacing"] == cw.PACING, path.name


def test_strength_sample_exercises_the_self_paced_path(data):
    """The hand-made sample is the only self-paced workout. It must keep the
    cases the player needs: rounds, loads, rests, rep steps that wait, timed
    holds, and a move without a motion file."""
    workout = json.loads(STRENGTH_SAMPLE.read_text())
    steps = workout["steps"]
    assert workout["pacing"] == "self_paced" and workout["request"] is None
    assert "SAMPLE DATA" in workout["note"]
    rests = [s for s in steps if s.get("rest")]
    moves = [s for s in steps if not s.get("rest")]
    assert rests and all(s["mode"] == "hold" and s["reps"] is None for s in rests)
    assert any(s["mode"] == "reps" and s["reps"] for s in moves)
    assert any(s["mode"] == "hold" for s in moves)
    assert any(s.get("load") for s in steps)
    assert {s["round"] for s in steps if "round" in s} == {1, 2, 3}
    assert any(s["exercise_id"] not in cw.animated_ids() for s in moves)
    for step in moves:
        move = data["library"][step["exercise_id"]]
        assert (step["position"], step["end_position"]) == (move["position"], move["end_position"])
    assert [s["n"] for s in steps] == list(range(1, len(steps) + 1)) and steps[0]["start_s"] == 0
    for prev, step in pairs_of_steps(workout):
        expected = 0 if prev["end_position"] == step["position"] else cw.POSITION_CHANGE_S[workout["pacing"]]
        assert step["start_s"] - prev["end_s"] == expected, f"step {step['n']}"
    assert workout["total_s"] == steps[-1]["end_s"]


def test_every_move_exists(workouts, data):
    for name, workout in workouts.items():
        for step in workout["steps"]:
            move = data["library"].get(step["exercise_id"])
            assert move, f"{name} step {step['n']}: unknown move {step['exercise_id']}"
            assert step["position"] == move["position"]
            assert step["end_position"] == move["end_position"]


def test_only_supported_position_changes(workouts, data):
    for name, workout in workouts.items():
        for prev, step in pairs_of_steps(workout):
            change = (prev["end_position"], step["position"])
            assert change[0] == change[1] or change in data["supported"], (
                f"{name} step {step['n']}: unsupported change {change}")


def test_links_are_truthful(workouts, data):
    for name, workout in workouts.items():
        steps = workout["steps"]
        assert steps[0]["link"] == {"kind": "start", "evidence": 0, "videos": 0}
        for prev, step in pairs_of_steps(workout):
            link = step["link"]
            pair = data["pairs"].get((prev["exercise_id"], step["exercise_id"]))
            change = (prev["end_position"], step["position"])
            row = data["changes"].get(change, {"count": 0, "videos": 0})
            if pair:
                expected = {"kind": "observed", "evidence": pair["count"], "videos": pair["videos"]}
            elif change[0] == change[1]:
                expected = {"kind": "same_position", "evidence": row["count"], "videos": row["videos"]}
            else:
                expected = {"kind": "position_change", "evidence": row["count"], "videos": row["videos"]}
            assert link == expected, f"{name} step {step['n']}: {link} != {expected}"


def check_side_series(name, workout, library):
    """One-sided moves come as side series: k side_a steps (k at most
    SIDE_SERIES_MAX_MOVES), then the same k moves as side_b in the same order,
    with equal mode, reps and duration, all in one phase and one position
    block. A single travelling one-sided move may change position between its
    sides (only through a supported change, checked elsewhere)."""
    steps = workout["steps"]
    i = 0
    while i < len(steps):
        step = steps[i]
        if not library[step["exercise_id"]]["unilateral"]:
            assert step["side"] in ("both", "alternating"), f"{name} step {step['n']}"
            i += 1
            continue
        assert step["side"] == "side_a", f"{name} step {step['n']}: side_b without its side_a"
        k = 0
        while i + k < len(steps) and steps[i + k]["side"] == "side_a":
            k += 1
        first, second = steps[i:i + k], steps[i + k:i + 2 * k]
        assert k <= cw.SIDE_SERIES_MAX_MOVES, f"{name} step {step['n']}: series of {k} moves"
        assert len(second) == k, f"{name} step {step['n']}: second side missing at the end"
        for a, b in zip(first, second):
            assert b["side"] == "side_b" and b["exercise_id"] == a["exercise_id"], (
                f"{name} step {b['n']}: expected side_b of {a['exercise_id']}")
            for key in ("mode", "reps", "phase", "bridge"):
                assert b[key] == a[key], f"{name} step {b['n']}: {key} differs"
            assert b["end_s"] - b["start_s"] == a["end_s"] - a["start_s"], f"{name} step {b['n']}"
        series = first + second
        travelling = k == 1 and step["position"] != step["end_position"]
        if not travelling:
            for prev, nxt in zip(series, series[1:]):
                assert nxt["phase"] == step["phase"], f"{name} step {nxt['n']}: series crosses a phase"
                assert prev["end_position"] == nxt["position"] == step["position"], (
                    f"{name} step {nxt['n']}: series leaves its position block")
        i += 2 * k


def test_one_sided_moves_come_as_side_series(workouts, animated_workouts, data):
    for group in (workouts, animated_workouts):
        for name, workout in group.items():
            check_side_series(name, workout, data["library"])


def test_side_series_are_used(workouts):
    # Guards against the layout silently falling back to a, b back to back.
    longest = max(sum(1 for _ in run) for w in workouts.values()
                  for run in runs_of_side_a(w["steps"]))
    assert longest >= 2


def runs_of_side_a(steps):
    run = []
    for step in steps:
        if step["side"] == "side_a":
            run.append(step)
        else:
            if run:
                yield run
            run = []


def test_no_immediate_repeats(workouts):
    for name, workout in workouts.items():
        for prev, step in pairs_of_steps(workout):
            if prev["exercise_id"] == step["exercise_id"]:
                assert (prev["side"], step["side"]) == ("side_a", "side_b"), (
                    f"{name} step {step['n']}: {step['exercise_id']} repeated")


def test_variety(workouts):
    for name, workout in workouts.items():
        uses = Counter(s["exercise_id"] for s in workout["steps"] if s["side"] != "side_b")
        move, count = uses.most_common(1)[0]
        assert count <= cw.MAX_USES_PER_MOVE, f"{name}: {move} used {count} times"


def test_total_time_within_tolerance(workouts):
    for name, workout in workouts.items():
        wanted = workout["request"]["minutes"] * 60
        assert abs(workout["total_s"] - wanted) <= cw.TOTAL_TOLERANCE * wanted, (
            f"{name}: {workout['total_s']} s for {wanted} s")


def test_times_are_consistent(workouts):
    for name, workout in workouts.items():
        steps = workout["steps"]
        assert steps[0]["start_s"] == 0
        assert [s["n"] for s in steps] == list(range(1, len(steps) + 1))
        for prev, step in pairs_of_steps(workout):
            gap = step["start_s"] - prev["end_s"]
            expected = 0 if prev["end_position"] == step["position"] else cw.POSITION_CHANGE_S[workout["pacing"]]
            assert gap == expected, f"{name} step {step['n']}: gap {gap}"
        assert workout["total_s"] == steps[-1]["end_s"]


def test_phases_in_order(workouts):
    order = {"warmup": 0, "main": 1, "cooldown": 2}
    for name, workout in workouts.items():
        phases = [order[s["phase"]] for s in workout["steps"]]
        assert phases == sorted(phases), f"{name}: phases out of order"
        assert set(phases) == {0, 1, 2}, f"{name}: a phase is missing"


def test_focus_covers_most_of_main(workouts):
    for name, workout in workouts.items():
        focus = set(workout["request"]["focus"])
        if not focus:
            continue
        main = [s for s in workout["steps"] if s["phase"] == "main" and not s["bridge"]]
        total = sum(s["end_s"] - s["start_s"] for s in main)
        on_focus = sum(s["end_s"] - s["start_s"] for s in main if focus & set(s["targets"]))
        assert on_focus >= cw.FOCUS_MIN_SHARE * total, f"{name}: {on_focus}/{total} s on focus"


def test_same_seed_same_workout(kb, workouts):
    for request in REQUESTS[::6]:
        again = cw.compose_workout(request[0], request[1], request[2], request[3], kb)
        assert again == workouts[request_id(request)]


def test_different_seeds_differ(workouts):
    twenty = [json.dumps([s["exercise_id"] for s in w["steps"]])
              for name, w in workouts.items() if name.startswith("20min")]
    assert len(set(twenty)) == len(twenty)


def test_command_line_is_deterministic(tmp_path):
    args = [sys.executable, "-I", str(SCRIPT), "--minutes", "12", "--focus", "core", "--seed", "9"]
    first = subprocess.run(args, capture_output=True, text=True, check=True).stdout
    second = subprocess.run(args, capture_output=True, text=True, check=True).stdout
    assert first == second and json.loads(first)["request"]["seed"] == 9
    assert json.loads(first)["pacing"] == "continuous"
    out = tmp_path / "w.txt"
    subprocess.run(args + ["--format", "text", "--out", str(out)], check=True)
    text = out.read_text()
    assert "Workout: 12.0 min" in text and "pacing continuous" in text


def test_unknown_focus_is_rejected():
    result = subprocess.run([sys.executable, "-I", str(SCRIPT), "--minutes", "10", "--focus", "toes"],
                            capture_output=True, text=True)
    assert result.returncode == 2 and "unknown focus" in result.stderr


@pytest.mark.xfail(strict=True, reason=(
    "Data limit, not a generator bug: the library has only 2 moves that target the wrists "
    "(and 3 for the neck, 4 for the ankles), so a focus on them cannot fill 70% of the main "
    "part without breaking the variety rules. The generator prints a warning in this case."))
def test_rare_focus_cannot_fill_main(kb):
    workout = cw.compose_workout(20, ["wrists"], None, 1, kb)
    assert cw.focus_share(workout) >= cw.FOCUS_MIN_SHARE


ANIMATED_REQUESTS = [(minutes, None, None, seed) for minutes in (5, 15) for seed in range(1, 6)]


@pytest.fixture(scope="session")
def animated_workouts(kb):
    animated_kb = cw.restrict_knowledge(kb, cw.animated_ids())
    return {request_id(r): cw.compose_workout(r[0], r[1], r[2], r[3], animated_kb) for r in ANIMATED_REQUESTS}


def test_animated_only_uses_moves_with_motion_files(animated_workouts, validator, data):
    animated = cw.animated_ids()
    assert animated and "base_poses" not in animated
    for name, workout in animated_workouts.items():
        assert not [e.message for e in validator.iter_errors(workout)], name
        for step in workout["steps"]:
            assert step["exercise_id"] in animated, f"{name} step {step['n']}: {step['exercise_id']} has no motion"
        for prev, step in pairs_of_steps(workout):
            change = (prev["end_position"], step["position"])
            assert change[0] == change[1] or change in data["supported"], f"{name} step {step['n']}"


def test_animated_only_command_line():
    args = [sys.executable, "-I", str(SCRIPT), "--minutes", "5", "--seed", "2", "--animated-only"]
    workout = json.loads(subprocess.run(args, capture_output=True, text=True, check=True).stdout)
    animated = cw.animated_ids()
    assert {s["exercise_id"] for s in workout["steps"]} <= animated


FULL_BODY_ANIMATED = [(minutes, None, None, seed) for minutes in (20, 30, 45) for seed in range(1, 13)]


@pytest.fixture(scope="session")
def full_body_animated(kb):
    animated_kb = cw.restrict_knowledge(kb, cw.animated_ids())
    return {"animated-" + request_id(r): cw.compose_workout(r[0], r[1], r[2], r[3], animated_kb)
            for r in FULL_BODY_ANIMATED}


def position_shares(workout):
    seconds = Counter()
    for step in workout["steps"]:
        if step["phase"] == "main":
            seconds[step["position"]] += step["end_s"] - step["start_s"]
    total = sum(seconds.values())
    return {pos: s / total for pos, s in seconds.items()}


def test_full_body_spreads_positions(workouts, full_body_animated):
    """In a full-body workout of 20 minutes or more, no body position takes
    more than MAX_POSITION_SHARE of the main part (bridge steps included)."""
    cases = {n: w for n, w in workouts.items()
             if not w["request"]["focus"] and w["request"]["minutes"] >= 20}
    cases.update(full_body_animated)
    assert len(cases) >= 30
    over = {}
    for name, workout in cases.items():
        pos, share = max(position_shares(workout).items(), key=lambda x: x[1])
        if share > cw.MAX_POSITION_SHARE:
            over[name] = (pos, round(share, 3))
    assert not over, over
