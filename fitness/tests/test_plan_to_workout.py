"""Tests for scripts/plan_to_workout.py (session plan to player workout) and the silver options of
scripts/build_player.py.

Run with:  uv run --with pytest --with jsonschema pytest tests/

The main promise: the page plays for the length the checker estimated. Every passing example plan, and one
plan of each conditioning format, is converted and its planned length compared with the checker's.
"""
import copy
import importlib.util
import json
import sys
from pathlib import Path

import pytest
from jsonschema import Draft202012Validator
from referencing import Registry, Resource

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS = ROOT / "scripts"
PLANS = ROOT / "examples" / "plans"
BUILT = PLANS / "built"
EXAMPLE_PROFILE = ROOT / "profile" / "equipment.example.json"
INDEX = json.loads((PLANS / "index.json").read_text())
sys.path.insert(0, str(SCRIPTS))


def load(name):
    spec = importlib.util.spec_from_file_location(name, SCRIPTS / f"{name}.py")
    module = importlib.util.module_from_spec(spec)
    sys.modules[name] = module
    spec.loader.exec_module(module)
    return module


sr = load("session_rules")
ptw = load("plan_to_workout")
validate = sys.modules["validate_session"]
bp = load("build_player")
ml = sys.modules["move_library"]


@pytest.fixture(scope="module")
def data():
    return sr.Data()


@pytest.fixture(scope="module")
def counts(data):
    return sr.load_profile(EXAMPLE_PROFILE, data)[0]


@pytest.fixture(scope="module")
def validator():
    registry = Registry()
    for name in ("routine.schema.json", "workout.schema.json"):
        registry = registry.with_resource(name, Resource.from_contents(json.loads((ROOT / "schema" / name).read_text())))
    schema = json.loads((ROOT / "schema" / "workout.schema.json").read_text())
    Draft202012Validator.check_schema(schema)
    return Draft202012Validator(schema, registry=registry)


def entry_counts(entry, data, counts):
    """The counts an example is built with: its own profile when the index names one, else the example's."""
    if "profile" not in entry:
        return counts
    path = ROOT / entry["profile"]
    if not path.exists():
        pytest.skip(f"no {entry['profile']}")
    return sr.load_profile(path, data)[0]


def keys(value):
    if isinstance(value, dict):
        for k, v in value.items():
            yield k
            yield from keys(v)
    elif isinstance(value, list):
        for v in value:
            yield from keys(v)


def check_workout(workout, result, validator):
    """The checks every converted workout must pass."""
    errors = sorted(validator.iter_errors(workout), key=lambda e: list(e.absolute_path))
    assert not errors, [f"{list(e.absolute_path)}: {e.message}" for e in errors[:3]]
    assert not [k for k in keys(workout) if k.endswith("_source")]
    steps = workout["steps"]
    for a, b in zip(steps, steps[1:]):
        assert b["start_s"] >= a["end_s"], f"steps {a['n']} and {b['n']} overlap"
        if a.get("clock") and b.get("clock") and a["clock"]["id"] == b["clock"]["id"]:
            assert b["start_s"] - a["end_s"] <= 1, "the steps of a clock group follow each other"
    # The page plans the checker's length (within a few seconds of rounding). The first block's equipment setup
    # (the time before the first step) is the one known gap: the player's own "get ready" stands in for it.
    assert abs(ptw.planned_length(workout) + steps[0]["start_s"] - result["summary"]["total_s"]) <= 3


@pytest.mark.parametrize("entry", INDEX["pass"], ids=lambda e: e["file"])
def test_examples_play_for_the_checkers_length(entry, data, counts, validator):
    plan = json.loads((PLANS / entry["file"]).read_text())
    workout, result = ptw.convert(plan, data, entry_counts(entry, data, counts), Path(entry["file"]).name)
    check_workout(workout, result, validator)


@pytest.mark.parametrize("entry", INDEX["pass"], ids=lambda e: e["file"])
def test_built_examples_are_current(entry, data, counts):
    name = Path(entry["file"]).stem
    plan = json.loads((PLANS / entry["file"]).read_text())
    workout, result = ptw.convert(plan, data, entry_counts(entry, data, counts), Path(entry["file"]).name)
    assert json.loads((BUILT / f"{name}.json").read_text()) == workout, \
        ("rebuild: python3 -I scripts/plan_to_workout.py PLAN --profile "
         f"{entry.get('profile', 'profile/equipment.example.json')} --out examples/plans/built --html")
    assert (BUILT / f"{name}.txt").read_text() == ptw.render_text(workout, result["summary"]["total_s"])
    assert (BUILT / f"{name}.html").exists()


def test_failing_plans_are_refused(data, counts, tmp_path, capsys):
    plan = json.loads((PLANS / INDEX["fail"][0]["file"]).read_text())
    with pytest.raises(ptw.PlanRejected):
        ptw.convert(plan, data, counts)
    code = ptw.main([str(PLANS / INDEX["fail"][0]["file"]), "--profile", str(EXAMPLE_PROFILE), "--out", str(tmp_path)])
    assert code == 1 and "fix them first" in capsys.readouterr().err
    assert not list(tmp_path.iterdir())


def test_cli_writes_json_text_and_page(tmp_path):
    plan = PLANS / INDEX["pass"][3]["file"]
    assert ptw.main([str(plan), "--profile", str(EXAMPLE_PROFILE), "--out", str(tmp_path), "--html"]) == 0
    names = sorted(p.name for p in tmp_path.iterdir())
    assert names == sorted(f"{plan.stem}.{ext}" for ext in ("json", "txt", "html"))


def mat_flow(data, counts):
    plan = json.loads((PLANS / "pass" / "mat-flow-30min.json").read_text())
    return plan, ptw.convert(plan, data, counts)[0]


def test_cli_name_option_and_refuses_to_overwrite_the_plan(tmp_path, capsys):
    """The coach keeps plan.json and the page in one folder: --name names the outputs, and the converter never
    writes the workout over its own input."""
    plan = tmp_path / "plan.json"
    plan.write_text((PLANS / "pass" / "mat-flow-30min.json").read_text())
    assert ptw.main([str(plan), "--profile", str(EXAMPLE_PROFILE), "--out", str(tmp_path)]) == 2
    assert "refusing to overwrite" in capsys.readouterr().err
    assert json.loads(plan.read_text())["blocks"], "the plan is untouched"
    assert ptw.main([str(plan), "--profile", str(EXAMPLE_PROFILE), "--out", str(tmp_path), "--name", "session"]) == 0
    assert sorted(p.name for p in tmp_path.iterdir()) == ["plan.json", "session.json", "session.txt"]


def test_rest_after_a_block_is_a_rest_step(data, counts):
    plan = copy.deepcopy(json.loads((PLANS / "pass" / "dumbbell-circuits-40min.json").read_text()))
    plan["blocks"][1]["rest_after_s"] = 120
    workout, result = ptw.convert(plan, data, counts)
    assert ptw.planned_length(workout) == result["summary"]["total_s"]
    last_a = max(i for i, s in enumerate(workout["steps"]) if s["section"] == plan["blocks"][1]["title"])
    rest = workout["steps"][last_a]
    assert rest.get("rest") and rest["end_s"] - rest["start_s"] == 120
    assert workout["steps"][last_a + 1]["section"] == plan["blocks"][2]["title"]


def test_sides(data, counts):
    _, workout = mat_flow(data, counts)
    by_name = {}
    for s in workout["steps"]:
        by_name.setdefault(s["exercise_id"], []).append(s)
    # high-lunge is one_then_other: two steps, side_a then side_b, each with the hold per side.
    lunge = by_name["high-lunge"]
    assert [s["side"] for s in lunge] == ["side_a", "side_b"]
    assert [s["end_s"] - s["start_s"] for s in lunge] == [40, 40]
    # dead-bug is alternating: one step for both sides, reps per side.
    bug = by_name["dead-bug"]
    assert len(bug) == 1 and bug[0]["side"] == "alternating" and bug[0]["amount"] == "8 reps each side"
    rep_s = data.exercises["dead-bug"]["rep_s"]
    assert bug[0]["end_s"] - bug[0]["start_s"] == round(8 * rep_s * 2)
    assert {s["side"] for s in by_name["squat"]} == {"both"}


def test_flow_position_changes(data, counts):
    plan, workout = mat_flow(data, counts)
    pairs = data.transitions
    flow = [s for s in workout["steps"] if s["section"] == plan["blocks"][1]["title"]]
    for a, b in zip(flow, flow[1:]):
        gap = b["start_s"] - a["end_s"]
        change = pairs[a["end_position"]][b["position"]]
        assert abs(gap - change["seconds"]) <= 1, (a["name"], b["name"])
        assert change["natural"]
        assert b["link"]["kind"] == ("same_position" if a["end_position"] == b["position"] else "position_change")
        assert b["pace"] == "timed"
    assert any(s["link"]["kind"] == "position_change" for s in flow)


def test_paces_and_rests(data, counts):
    plan = json.loads((PLANS / "pass" / "strength-and-conditioning-45min.json").read_text())
    workout, _ = ptw.convert(plan, data, counts)
    steps = workout["steps"]
    squats = [s for s in steps if s["section"] == "Goblet squat" and not s.get("rest")]
    assert [s["round"] for s in squats] == [1, 2, 3, 4] and {s["pace"] for s in squats} == {"waits"}
    rests = [s for s in steps if s.get("rest") and s["section"] == "Goblet squat"]
    assert len(rests) == 3 and {s["end_s"] - s["start_s"] for s in rests} == {120}
    assert {s["pace"] for s in steps if s["phase"] == "warmup"} == {"timed"}
    assert squats[0]["load"] == "the 35 lb kettlebell"
    amrap = [s for s in steps if s.get("clock")]
    assert {s["clock"]["kind"] for s in amrap} == {"amrap"} and amrap[0]["clock"]["length_s"] == 480
    assert amrap[0]["clock"]["list"][0] == "15 reps · Kettlebell Swing"


CONDITIONING = {
    "for_time scheme": {"kind": "conditioning", "format": "for_time", "rep_scheme": [21, 15, 9], "time_cap_s": 600,
                        "items": [{"exercise_id": "kettlebell-swing", "mode": "reps"}, {"exercise_id": "burpee", "mode": "reps"}]},
    "for_time capped": {"kind": "conditioning", "format": "for_time", "rounds": 5, "time_cap_s": 300,
                        "items": [{"exercise_id": "run", "mode": "distance", "distance_m": 400},
                                  {"exercise_id": "push-up", "mode": "reps", "reps": 15}]},
    "emom": {"kind": "conditioning", "format": "emom", "interval_s": 60, "duration_s": 600, "alternate": True,
             "items": [{"exercise_id": "burpee", "mode": "reps", "reps": 10}, {"exercise_id": "plank", "mode": "hold", "hold_s": 40}]},
    "emom together": {"kind": "conditioning", "format": "emom", "interval_s": 90, "duration_s": 720,
                      "items": [{"exercise_id": "squat", "mode": "reps", "reps": 12}, {"exercise_id": "push-up", "mode": "reps", "reps": 8}]},
    "intervals": {"kind": "conditioning", "format": "intervals", "work_s": 20, "rest_s": 10, "rounds": 8,
                  "items": [{"exercise_id": "squat", "mode": "reps"}, {"exercise_id": "mountain-climber", "mode": "work_time"}]},
}


def conditioning_plan(block, data, counts):
    """A plan around one conditioning block, with the minutes set to the checker's estimate."""
    warm = {"kind": "warm_up", "items": [{"exercise_id": e, "mode": "reps", "reps": 10}
                                         for e in ("squat", "inchworm", "alt-gate-openers", "glute-bridge")]}
    cool = {"kind": "cool_down", "items": [{"exercise_id": e, "mode": "hold", "hold_s": 60}
                                           for e in ("childs-pose", "knees-to-chest-pose", "corpse-pose")]}
    plan = {"title": "test", "request": {"minutes": 20, "focus": []}, "blocks": [warm, copy.deepcopy(block), cool]}
    from validate_session import check_plan
    total = check_plan(plan, data, counts).get("summary", {}).get("total_s", 1200)
    plan["request"]["minutes"] = round(total / 60, 2)
    return plan


@pytest.mark.parametrize("name", list(CONDITIONING))
def test_conditioning_formats(name, data, counts, validator):
    plan = conditioning_plan(CONDITIONING[name], data, counts)
    workout, result = ptw.convert(plan, data, counts)
    check_workout(workout, result, validator)
    block_steps = [s for s in workout["steps"] if s["section"] == "Conditioning"]
    fmt = CONDITIONING[name]["format"]
    if fmt == "intervals":
        assert {s["pace"] for s in block_steps} == {"timed"} and not any(s.get("clock") for s in block_steps)
        work = [s for s in block_steps if not s.get("rest")]
        assert len(work) == 16 and {s["end_s"] - s["start_s"] for s in work} == {20}
        return
    groups = {}
    for s in block_steps:
        groups.setdefault(s["clock"]["id"], []).append(s)
    for steps in groups.values():
        clock = steps[0]["clock"]
        assert steps[-1]["end_s"] <= steps[0]["start_s"] + clock["length_s"], "a group fits its length"
    if fmt == "emom":
        assert len(groups) == CONDITIONING[name]["duration_s"] // CONDITIONING[name]["interval_s"]
        assert all(steps[-1].get("rest") for steps in groups.values()), "each interval ends with its rest"
        for st in block_steps:
            if not st.get("rest"):
                assert st["pace"] == ("timed" if st["mode"] == "hold" else "waits")
    if name == "for_time scheme":
        assert [s["reps"] for s in block_steps if s["exercise_id"] == "burpee"] == [21, 15, 9]
        assert block_steps[0]["clock"]["cap_s"] == 600


def test_neutral_figure_for_a_move_without_animation(data, counts, monkeypatch):
    plan = json.loads((PLANS / "pass" / "dumbbell-circuits-40min.json").read_text())
    # The test must not depend on which exercises have an animation today: hide the animation of one move.
    hidden = next(i["exercise_id"] for b in plan["blocks"] if b["kind"] == "circuit" for i in b["items"])
    monkeypatch.setitem(data.exercises, hidden, {**data.exercises[hidden], "animation": {"status": "none"}})
    workout, _ = ptw.convert(plan, data, counts)
    library = ml.load_silver_library()
    library.motion_files.pop(hidden, None)
    no_motion = [s for s in workout["steps"] if not s.get("rest") and s["exercise_id"] not in library.motion_files]
    assert no_motion, "the example needs a move without animation"
    assert all(s["figure_pose"] == ptw.FIGURE_POSE[s["position"]] for s in no_motion)
    page = bp.build(workout, library)
    blob = json.loads(page.split('id="workout-data">')[1].split("</script>")[0].replace("<\\/", "</"))
    move = no_motion[0]["exercise_id"]
    assert blob["moves"][move]["neutral"] is True
    motion = blob["motions"][move]
    assert motion["keyframes"] == [{"t": 0, "base": no_motion[0]["figure_pose"]}] and motion["loop"] == "hold"
    assert no_motion[0]["figure_pose"] in blob["basePoses"]
    animated = next(s for s in workout["steps"] if s["exercise_id"] in library.motion_files)
    assert "neutral" not in blob["moves"][animated["exercise_id"]]


def test_without_figure_pose_a_missing_motion_shows_text_only():
    """Existing workouts have no figure_pose: a move without a motion stays text only, as before."""
    workout = json.loads((ROOT / "examples" / "strength-circuit.sample.json").read_text())
    library = ml.load_library()
    motions = bp.needed_motions(workout, library)
    assert bp.neutral_motions(workout, motions) == {}
    missing = {s["exercise_id"] for s in workout["steps"] if not s.get("rest")} - set(motions)
    assert missing, "the sample has a move without a motion file"
    facts = bp.move_facts(workout, library)
    assert not any(f.get("neutral") for f in facts.values())


def test_a_bad_figure_pose_stops_the_build():
    workout = {"steps": [{"n": 1, "exercise_id": "x", "figure_pose": "levitating"}]}
    with pytest.raises(SystemExit):
        bp.neutral_motions(workout, {})


def test_silver_library_uses_all_three_motion_folders():
    library = ml.load_silver_library()
    folders = {p.parent.relative_to(ROOT).as_posix() for p in library.motion_files.values()}
    assert {"data/motions", "data/sources/mobility-bundle/motions", "data/silver/motions"} <= folders
    assert all(p.exists() for p in library.motion_files.values())
    # A motion with props (equipment) from each folder loads as a page's motion.
    for folder in ("data/motions", "data/silver/motions"):
        with_props = [i for i, p in library.motion_files.items()
                      if p.parent.relative_to(ROOT).as_posix() == folder and "props" in json.loads(p.read_text())]
        if with_props:
            workout = {"steps": [{"exercise_id": with_props[0]}]}
            motions = bp.needed_motions(workout, library)
            assert "props" in motions[with_props[0]]


# ---------------------------------------------------------------- ride blocks

RIDE_KEYS = ("type", "position", "cadence_rpm", "resistance", "effort")


@pytest.fixture(scope="module")
def bike(counts):
    return {**counts, "bike_erg": 1}


def ride_plan(name="peloton-ride-30min"):
    return json.loads((PLANS / "pass" / f"{name}.json").read_text())


def plan_segments(block):
    """[(segment, round)] in riding order."""
    out = []
    for entry in block["segments"]:
        if "repeat" in entry:
            out += [(s, r) for r in range(1, entry["repeat"] + 1) for s in entry["segments"]]
        else:
            out.append((entry, None))
    return out


def test_ride_segments_become_steps_as_the_contract_says(data, bike, validator):
    """CONTRACT section 3: one segment, one step; the step's ride equals the plan's object."""
    plan = ride_plan()
    workout, result = ptw.convert(plan, data, bike)
    check_workout(workout, result, validator)
    block = plan["blocks"][0]
    steps = workout["steps"]
    segments = plan_segments(block)
    assert len(steps) == len(segments)
    for step, (segment, rnd) in zip(steps, segments):
        assert step["exercise_id"] == "bike-erg" and step["kind"] == "cardio" and step["mode"] == "work_time"
        assert step["side"] == "both" and step["reps"] is None and step["pace"] == "timed"
        assert step["position"] == step["end_position"] == "on_machine"
        assert step["ride"] == {k: segment[k] for k in RIDE_KEYS if k in segment}
        assert list(step["ride"]) == [k for k in RIDE_KEYS if k in segment]
        assert step["end_s"] - step["start_s"] == segment["seconds"]
        assert step["amount"] == ptw.clock_text(segment["seconds"])
        assert step["section"] == block["title"]
        assert step.get("round") == rnd
        assert step["name"] == segment.get("name") or step["name"]
        assert step["description"] and step["cues"]
        if segment.get("cue"):
            assert step["cues"] == [segment["cue"]]
    for a, b in zip(steps, steps[1:]):
        assert b["start_s"] == a["end_s"], "no gap between segments"
    assert steps[0]["start_s"] == data.exercises["bike-erg"]["setup_s"]
    assert ptw.planned_length(workout) + steps[0]["start_s"] == result["summary"]["total_s"]


def test_ride_names_load_and_default_text(data, bike):
    segment = {"type": "climb", "position": "seated", "cadence_rpm": [60, 70], "resistance": [45, 50],
               "effort": "hard", "seconds": 120}
    assert ptw.ride_load(segment) == "Seated · 60–70 rpm · resistance 45–50 · hard"
    assert ptw.ride_load({**segment, "resistance": [45, 45]}) == "Seated · 60–70 rpm · resistance 45 · hard"
    no_res = {k: v for k, v in segment.items() if k != "resistance"}
    assert ptw.ride_load({**no_res, "effort": "all_out"}) == "Seated · 60–70 rpm · all out"
    names = {(t, p): validate.default_segment_name({"type": t, "position": p})
             for t in ("warm_up", "flat", "climb", "sprint", "recovery", "cool_down") for p in ("seated", "standing")}
    assert names[("warm_up", "seated")] == "Warm up spin" and names[("flat", "seated")] == "Flat road"
    assert names[("climb", "seated")] == "Seated climb" and names[("climb", "standing")] == "Standing climb"
    assert names[("sprint", "seated")] == "Sprint" and names[("recovery", "seated")] == "Recovery"
    assert names[("cool_down", "seated")] == "Cool down spin"
    assert len(set(names.values())) == 12
    workout, _ = ptw.convert(ride_plan(), data, bike)
    standing = next(s for s in workout["steps"] if s["ride"]["position"] == "standing")
    assert "out of the saddle" in standing["description"].lower()


def test_ride_phases(data, bike):
    workout, _ = ptw.convert(ride_plan(), data, bike)
    phases = [s["phase"] for s in workout["steps"]]
    assert phases[0] == "warmup" and phases[-1] == "cooldown" and "main" in phases
    assert phases == sorted(phases, key=["warmup", "main", "cooldown"].index), "phases come in order"
    plan = ride_plan("ride-and-kettlebells-45min")
    workout, _ = ptw.convert(plan, data, bike)
    ride = [s for s in workout["steps"] if s.get("ride")]
    assert ride[0]["phase"] == "warmup" and ride[-1]["phase"] == "main", "cool down segments before circuits are main"


def test_ride_text_output(data, bike):
    plan = ride_plan()
    workout, result = ptw.convert(plan, data, bike)
    text = ptw.render_text(workout, result["summary"]["total_s"])
    assert f"ride: {plan['blocks'][0]['title']}, 30:30 in {len(workout['steps'])} segments" in text
    assert "Seated · 100–115 rpm · resistance 32–40 · hard" in text
    header = next(line for line in text.splitlines() if line.lstrip().startswith("n "))
    rnd = slice(header.index("rnd"), header.index("rnd") + 3)
    sprint_lines = [line for line in text.splitlines() if " Sprint " in line]
    assert [line[rnd].strip() for line in sprint_lines] == ["1", "2", "3", "4"], "the round column counts the sprints"


def test_ride_object_on_a_bike_item(data, bike, validator):
    ride = {"type": "sprint", "position": "seated", "cadence_rpm": [100, 110], "resistance": [32, 38],
            "effort": "hard"}
    block = {"kind": "conditioning", "format": "intervals", "work_s": 30, "rest_s": 30, "rounds": 6,
             "items": [{"exercise_id": "bike-erg", "mode": "work_time", "ride": ride}]}
    plan = conditioning_plan(block, data, bike)
    workout, result = ptw.convert(plan, data, bike)
    check_workout(workout, result, validator)
    work = [s for s in workout["steps"] if s["exercise_id"] == "bike-erg"]
    assert len(work) == 6 and all(s["ride"] == ride for s in work)
    assert work[0]["load"] == ptw.ride_load(ride)
    assert not any("ride" in s for s in workout["steps"] if s["exercise_id"] != "bike-erg")
    block["items"][0]["load_note"] = "hard: 8 of 10"
    workout, _ = ptw.convert(conditioning_plan(block, data, bike), data, bike)
    assert next(s for s in workout["steps"] if s.get("ride"))["load"] == "hard: 8 of 10"
