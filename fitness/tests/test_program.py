"""Tests for fitness/programs/shred-upper-lower-4day.json and fitness/scripts/program.py."""
from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path

import pytest
from jsonschema import Draft202012Validator
from referencing import Registry, Resource

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS = ROOT / "scripts"
if str(SCRIPTS) not in sys.path:
    sys.path.insert(0, str(SCRIPTS))

import program  # noqa: E402
import validate_session  # noqa: E402
from session_rules import Data, load_profile, profile_path  # noqa: E402


@pytest.fixture(scope="module")
def fitness_data():
    data = Data()
    prof_path, _ = profile_path(None)
    counts, _ = load_profile(prof_path, data)
    return data, counts


@pytest.fixture(scope="module")
def default_program():
    return program.load_program()


def test_program_schedule_and_metadata(default_program):
    assert default_program["id"] == "shred-upper-lower-4day"
    assert default_program["training_days"] == ["monday", "tuesday", "thursday", "friday"]
    assert default_program["zone2_days"] == ["wednesday", "saturday"]
    assert set(default_program["schedule"].keys()) == {
        "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday",
    }
    assert default_program["schedule"]["sunday"] == "rest"
    for day_name, slot in default_program["schedule"].items():
        if slot == "rest":
            continue
        assert slot in default_program["days"]
        assert default_program["days"][slot]["weekday"] == day_name

    # Every main-block exercise on lifting days must have progression metadata.
    for day_id, day in default_program["days"].items():
        if day["kind"] != "strength":
            continue
        for block in day["plan"]["blocks"]:
            if block["kind"] in ("warm_up", "cool_down", "ride"):
                continue
            for item in block["items"]:
                eid = item["exercise_id"]
                assert eid in default_program["progression"], f"{day_id}: missing progression for {eid}"
                meta = default_program["progression"][eid]
                for key in ("rep_min", "rep_max", "target_sets", "increment_lb", "default_weight_lb", "unit"):
                    assert key in meta, f"{eid}: missing progression field {key}"
                assert meta["rep_min"] <= meta["rep_max"]
                assert meta["target_sets"] >= 1


@pytest.mark.parametrize("day_id", ["upper-a", "lower-a", "zone2-a", "upper-b", "lower-b", "zone2-b"])
def test_every_day_template_passes_validate_session_cleanly(default_program, fitness_data, day_id):
    data, counts = fitness_data
    plan = default_program["days"][day_id]["plan"]
    result = validate_session.check_plan(plan, data, counts)
    assert result["ok"] is True, f"{day_id} errors: {result['errors']}"
    assert result["errors"] == []
    assert result["warnings"] == [], f"{day_id} warnings: {result['warnings']}"


def test_progression_lifecycle_new_building_ready_and_regression(default_program, tmp_path):
    # 1. New lift (no logs yet)
    p_new = program.exercise_progression(default_program, [], "dumbbell-floor-press")
    assert p_new["status"] == "new"
    assert p_new["last_date"] is None
    assert p_new["recommended_weight_lb"] == 25
    assert p_new["recommended_reps"] == 8

    # 2. Building (logged 4 sets, did not hit rep_max=10 on every set)
    e1 = program.log_lift(
        tmp_path, "dumbbell-floor-press", 25, [10, 9, 8, 8], day="2026-04-01", rpe=8, note="solid",
    )
    assert e1["volume"] == 25 * 35
    assert e1["e1rm"] == round(25 * (1 + (35 / 4) / 30), 2)
    assert e1["rpe"] == 8
    assert e1["note"] == "solid"

    lifts = program.read_lifts(tmp_path)
    p_build = program.exercise_progression(default_program, lifts, "dumbbell-floor-press")
    assert p_build["status"] == "building"
    assert p_build["last_weight_lb"] == 25
    assert p_build["recommended_weight_lb"] == 25
    assert p_build["recommended_reps"] == 9

    # 3. Ready to increase (completed >= 4 sets and every set >= 10)
    program.log_lift(tmp_path, "dumbbell-floor-press", 25, [10, 10, 10, 10], day="2026-04-08")
    lifts = program.read_lifts(tmp_path)
    p_ready = program.exercise_progression(default_program, lifts, "dumbbell-floor-press")
    assert p_ready["status"] == "ready_to_increase"
    assert p_ready["recommended_weight_lb"] == 30
    assert p_ready["recommended_reps"] == 8
    assert "30 lb" in p_ready["cue"]

    # 4. Regression alert (>= 2 prior sessions and > 10% below trailing 3-session peak e1RM)
    # Trailing prior peak is 25 * (1 + 10/30) = 33.33 lb.
    # Dropping to 20 lb x [8,8,8,8] gives e1RM = 25.33 lb (~24% drop -> alert).
    program.log_lift(tmp_path, "dumbbell-floor-press", 20, [8, 8, 8, 8], day="2026-04-15")
    lifts = program.read_lifts(tmp_path)
    p_reg = program.exercise_progression(default_program, lifts, "dumbbell-floor-press")
    assert p_reg["status"] == "regression_alert"
    assert p_reg["baseline_e1rm"] == 33.33
    assert p_reg["last_e1rm"] == 25.33
    assert p_reg["recommended_weight_lb"] == 20
    assert "Down 24% vs baseline" in p_reg["cue"]

    status = program.program_status(default_program, lifts)
    assert len(status["cut_safety_alerts"]) == 1
    assert status["cut_safety_alerts"][0]["exercise_id"] == "dumbbell-floor-press"


def test_bodyweight_ready_to_increase(default_program, tmp_path):
    program.log_lift(tmp_path, "push-up", 0, [15, 15, 15, 15], day="2026-04-03")
    lifts = program.read_lifts(tmp_path)
    prog = program.exercise_progression(default_program, lifts, "push-up")
    assert prog["status"] == "ready_to_increase"
    assert prog["recommended_weight_lb"] == 0
    assert "Ready to add load or harder variation" in prog["cue"]


def test_regression_requires_two_prior_sessions_and_uses_trailing_three_window(default_program, tmp_path):
    # Only 1 prior session -> must NOT trigger regression_alert even on big drop
    program.log_lift(tmp_path, "goblet-squat", 45, [10, 10, 10, 10], day="2026-04-01")
    program.log_lift(tmp_path, "goblet-squat", 30, [8, 8, 8, 8], day="2026-04-08")
    p_two = program.exercise_progression(default_program, program.read_lifts(tmp_path), "goblet-squat")
    assert p_two["status"] == "building"

    # Add 3 steady sessions at 30 lb x [9,9,9,9] so the old 45 lb session falls outside trailing-3 prior window
    program.log_lift(tmp_path, "goblet-squat", 30, [9, 9, 9, 9], day="2026-04-15")
    program.log_lift(tmp_path, "goblet-squat", 30, [9, 9, 9, 9], day="2026-04-22")
    program.log_lift(tmp_path, "goblet-squat", 30, [9, 9, 9, 9], day="2026-04-29")
    program.log_lift(tmp_path, "goblet-squat", 30, [8, 8, 8, 8], day="2026-05-06")
    # Trailing 3 prior are all 30x9 (e1rm 39.0); latest is 30x8 (e1rm 38.0 -> 2.6% drop, NOT alert)
    p_window = program.exercise_progression(default_program, program.read_lifts(tmp_path), "goblet-squat")
    assert p_window["status"] == "building"
    assert p_window["baseline_e1rm"] == 39.0


def test_render_plan_with_loads_injects_bump_and_validates(default_program, fitness_data, tmp_path):
    data, counts = fitness_data
    program.log_lift(tmp_path, "dumbbell-floor-press", 25, [10, 10, 10, 10], day="2026-04-01")
    lifts = program.read_lifts(tmp_path)

    rendered = program.render_plan_with_loads(default_program, lifts, "upper-a")
    # Original program dict must not be mutated
    orig_item = default_program["days"]["upper-a"]["plan"]["blocks"][1]["items"][0]
    assert orig_item["load_note"] == "two 25 lb dumbbells"

    rendered_item = rendered["blocks"][1]["items"][0]
    assert rendered_item["exercise_id"] == "dumbbell-floor-press"
    assert "two 30 lb dumbbells" in rendered_item["load_note"]
    assert "bump +5 lb" in rendered_item["load_note"]

    res = validate_session.check_plan(rendered, data, counts)
    assert res["ok"] is True, res["errors"]
    assert res["errors"] == []
    assert res["warnings"] == []


@pytest.fixture(scope="module")
def workout_validator():
    registry = Registry()
    for name in ("routine.schema.json", "workout.schema.json"):
        registry = registry.with_resource(
            name, Resource.from_contents(json.loads((ROOT / "schema" / name).read_text())),
        )
    schema = json.loads((ROOT / "schema" / "workout.schema.json").read_text())
    return Draft202012Validator(schema, registry=registry)


def test_build_day_session_strength_and_zone2(workout_validator, tmp_path):
    state_dir = tmp_path / "state"
    program.log_lift(state_dir, "dumbbell-floor-press", 25, [10, 10, 10, 10], day="2026-04-01")

    upper_out = tmp_path / "upper-a-out"
    upper_res = program.build_day_session(
        "upper-a", out_dir=upper_out, state_dir=state_dir, session_date="2026-04-06",
    )
    assert Path(upper_res["plan_path"]).is_file()
    assert Path(upper_res["workout_path"]).is_file()
    assert Path(upper_res["text_path"]).is_file()
    assert Path(upper_res["html_path"]).is_file()

    workout = json.loads(Path(upper_res["workout_path"]).read_text())
    workout_validator.validate(workout)

    floor_press_steps = [s for s in workout["steps"] if s["exercise_id"] == "dumbbell-floor-press"]
    assert len(floor_press_steps) == 4
    assert "two 30 lb dumbbells" in floor_press_steps[0]["load"]

    upper_html = Path(upper_res["html_path"]).read_text()
    assert 'id="peloton-saddle-style"' in upper_html
    assert 'class="peloton-mode"' not in upper_html  # inactive unless ?mode=peloton or peloton_mode=True

    zone2_out = tmp_path / "zone2-a-out"
    zone2_res = program.build_day_session(
        "zone2-a", out_dir=zone2_out, state_dir=state_dir, peloton_mode=True, session_date="2026-04-08",
    )
    zone2_workout = json.loads(Path(zone2_res["workout_path"]).read_text())
    workout_validator.validate(zone2_workout)
    assert all(s.get("ride") for s in zone2_workout["steps"])
    zone2_html = Path(zone2_res["html_path"]).read_text()
    assert '<html lang="en" class="peloton-mode">' in zone2_html


def test_cli_end_to_end_with_env_state_dir(tmp_path):
    state_dir = tmp_path / "cli_state"
    build_dir = tmp_path / "cli_build"
    env = dict(os.environ, FOND_FITNESS_STATE=str(state_dir))

    def run_cli(*args):
        return subprocess.run(
            [sys.executable, "-I", str(SCRIPTS / "program.py"), *args],
            cwd=str(ROOT),
            env=env,
            capture_output=True,
            text=True,
            check=True,
        )

    show = json.loads(run_cli("show", "--json").stdout)
    assert show["id"] == "shred-upper-lower-4day"

    logged = json.loads(
        run_cli(
            "log", "dumbbell-floor-press", "--weight", "25", "--reps", "10,10,10,10",
            "--date", "2026-04-06", "--rpe", "8.5", "--note", "felt snappy", "--json",
        ).stdout
    )
    assert logged["progression"]["status"] == "ready_to_increase"
    assert logged["progression"]["recommended_weight_lb"] == 30

    status = json.loads(run_cli("status", "--json").stdout)
    assert status["total_logged_entries"] == 1
    assert status["progression"]["dumbbell-floor-press"]["status"] == "ready_to_increase"

    built = json.loads(
        run_cli("build", "upper-a", "--out", str(build_dir), "--date", "2026-04-13", "--json").stdout
    )
    assert Path(built["html_path"]).is_file()
    assert Path(built["workout_path"]).is_file()


def test_list_programs_includes_shred_and_pilates():
    progs = program.list_programs()
    ids = [p["id"] for p in progs]
    assert "shred-upper-lower-4day" in ids
    assert "pilates-sculpt-peloton-4day" in ids
    for item in progs:
        assert set(item.keys()) == {"id", "name", "description", "training_days", "zone2_days"}
        assert len(item["training_days"]) == 4


def test_pilates_program_metadata_and_progression():
    pilates = program.load_program("pilates-sculpt-peloton-4day")
    assert pilates["id"] == "pilates-sculpt-peloton-4day"
    assert pilates["schedule"] == {
        "monday": "sculpt-lower",
        "tuesday": "pilates-core",
        "wednesday": "peloton-endurance",
        "thursday": "sculpt-upper",
        "friday": "full-body-flow",
        "saturday": "peloton-climb",
        "sunday": "rest",
    }
    for day_id, day in pilates["days"].items():
        if day["kind"] != "strength":
            continue
        for block in day["plan"]["blocks"]:
            if block["kind"] in ("warm_up", "cool_down", "ride"):
                continue
            for item in block["items"]:
                eid = item["exercise_id"]
                assert eid in pilates["progression"], f"{day_id}: missing progression for {eid}"


@pytest.mark.parametrize(
    "day_id",
    [
        "sculpt-lower",
        "pilates-core",
        "peloton-endurance",
        "sculpt-upper",
        "full-body-flow",
        "peloton-climb",
    ],
)
def test_pilates_every_day_passes_validate_session_cleanly(fitness_data, day_id):
    data, counts = fitness_data
    pilates = program.load_program("pilates-sculpt-peloton-4day")
    plan = pilates["days"][day_id]["plan"]
    result = validate_session.check_plan(plan, data, counts)
    assert result["ok"] is True, f"{day_id} errors: {result['errors']}"
    assert result["errors"] == []
    assert result["warnings"] == [], f"{day_id} warnings: {result['warnings']}"


def test_pilates_build_and_per_profile_state_dirs(workout_validator, tmp_path):
    owner_dir = program.profile_state_dir("brendan", state_dir=tmp_path, is_owner=True)
    partner_dir = program.profile_state_dir("partner", state_dir=tmp_path, is_owner=False)
    assert owner_dir == tmp_path
    assert partner_dir == tmp_path / "profiles" / "partner"

    program.log_lift(owner_dir, "goblet-squat", 35, [12, 12, 12, 12], day="2026-04-06")
    program.log_lift(partner_dir, "goblet-squat", 15, [15, 15, 15], day="2026-04-06")

    assert len(program.read_lifts(owner_dir)) == 1
    assert len(program.read_lifts(partner_dir)) == 1
    assert program.read_lifts(owner_dir)[0]["weight_lb"] == 35
    assert program.read_lifts(partner_dir)[0]["weight_lb"] == 15

    out_dir = tmp_path / "pilates-build"
    built = program.build_day_session(
        "sculpt-lower",
        out_dir=out_dir,
        state_dir=partner_dir,
        program_id="pilates-sculpt-peloton-4day",
        session_date="2026-04-13",
    )
    workout = json.loads(Path(built["workout_path"]).read_text())
    workout_validator.validate(workout)
    goblet_steps = [s for s in workout["steps"] if s["exercise_id"] == "goblet-squat"]
    assert len(goblet_steps) == 3
    assert "one 20 lb dumbbell" in goblet_steps[0]["load"]

