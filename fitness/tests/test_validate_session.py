"""Tests for the session plan checker: scripts/validate_session.py, scripts/session_rules.py,
scripts/silver_available.py, scripts/build_position_transitions.py and their data files.

Run with:  uv run --with pytest --with jsonschema pytest tests/

The examples in examples/plans/ must pass or fail as examples/plans/index.json says. The other tests check the
time model, the availability rule, the position rule, the schemas and the vocabulary of the rule files.
"""
import copy
import importlib.util
import json
import sys
from pathlib import Path

import pytest
from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS = ROOT / "scripts"
PLANS = ROOT / "examples" / "plans"
EXAMPLE_PROFILE = ROOT / "profile" / "equipment.example.json"
PLAN_SCHEMA = json.loads((ROOT / "schema" / "session_plan.schema.json").read_text())
PROFILE_SCHEMA = json.loads((ROOT / "schema" / "equipment_profile.schema.json").read_text())
VOCAB = json.loads((ROOT / "data" / "silver" / "vocab.json").read_text())
RULES = json.loads((ROOT / "data" / "silver" / "block_kinds.json").read_text())
TRANSITIONS = json.loads((ROOT / "data" / "silver" / "position_transitions.json").read_text())
INDEX = json.loads((PLANS / "index.json").read_text())


def load(name):
    spec = importlib.util.spec_from_file_location(name, SCRIPTS / f"{name}.py")
    module = importlib.util.module_from_spec(spec)
    sys.modules[name] = module
    spec.loader.exec_module(module)
    return module


sys.path.insert(0, str(SCRIPTS))
sr = load("session_rules")
vs = load("validate_session")
sa = load("silver_available")
bpt = load("build_position_transitions")


@pytest.fixture(scope="module")
def data():
    return sr.Data()


@pytest.fixture(scope="module")
def counts(data):
    return sr.load_profile(EXAMPLE_PROFILE, data)[0]


def check(plan, data, counts):
    return vs.check_plan(plan, data, counts)


def entry_counts(entry, data, counts):
    """The counts an example is checked with: its own profile when the index names one, else the example's."""
    if "profile" not in entry:
        return counts
    path = ROOT / entry["profile"]
    if not path.exists():
        pytest.skip(f"no {entry['profile']}")
    return sr.load_profile(path, data)[0]


def rules_of(result, level="errors"):
    return sorted({e["rule"] for e in result[level]})


def item(eid, mode="reps", amount=10, **extra):
    return {"exercise_id": eid, "mode": mode, sr.AMOUNT_KEY[mode]: amount, **extra}


WARM_UP = {"kind": "warm_up", "items": [item("torso-twists", "work_time", 40), item("squat", "reps", 10),
                                        item("alt-gate-openers", "reps", 6), item("inchworm", "reps", 5)]}
COOL_DOWN = {"kind": "cool_down", "items": [item("childs-pose", "hold", 45), item("knees-to-chest-pose", "hold", 40),
                                            item("corpse-pose", "hold", 60)]}


def session(*main, minutes=20, focus=None):
    return {"title": "test", "request": {"minutes": minutes, "focus": focus or []},
            "blocks": [copy.deepcopy(WARM_UP), *copy.deepcopy(list(main)), copy.deepcopy(COOL_DOWN)]}


def circuit(*items, rounds=3, rest_items=15, rest_rounds=60):
    return {"kind": "circuit", "rounds": rounds, "rest_between_items_s": rest_items,
            "rest_between_rounds_s": rest_rounds, "items": list(items)}


# ---------------------------------------------------------------- the examples

@pytest.mark.parametrize("entry", INDEX["pass"], ids=lambda e: e["file"])
def test_passing_examples_have_no_errors(entry, data, counts):
    plan = json.loads((PLANS / entry["file"]).read_text())
    assert Draft202012Validator(PLAN_SCHEMA).is_valid(plan)
    result = check(plan, data, entry_counts(entry, data, counts))
    assert result["ok"], [vs.format_entry(e, plan) for e in result["errors"]]
    asked = plan["request"]["minutes"] * 60
    assert abs(result["summary"]["total_s"] - asked) <= 0.15 * asked


@pytest.mark.parametrize("entry", INDEX["fail"], ids=lambda e: e["file"])
def test_failing_examples_fail_with_the_indexed_rules(entry, data, counts):
    plan = json.loads((PLANS / entry["file"]).read_text())
    result = check(plan, data, entry_counts(entry, data, counts))
    assert not result["ok"]
    assert rules_of(result) == sorted(entry["expect"]), [vs.format_entry(e, plan) for e in result["errors"]]
    for e in result["errors"]:
        assert e["message"]


def test_index_lists_every_example_file():
    listed = {e["file"] for e in INDEX["pass"] + INDEX["fail"]}
    on_disk = {p.relative_to(PLANS).as_posix() for folder in ("pass", "fail") for p in (PLANS / folder).glob("*.json")}
    assert listed == on_disk
    assert len(INDEX["pass"]) >= 5 and len(INDEX["fail"]) >= 6


def test_examples_against_jsonschema():
    validator = Draft202012Validator(PLAN_SCHEMA)
    for entry in INDEX["pass"] + INDEX["fail"]:
        plan = json.loads((PLANS / entry["file"]).read_text())
        assert validator.is_valid(plan) == ("schema" not in entry.get("expect", [])), entry["file"]


def test_cli_exit_codes_and_json(capsys):
    good = PLANS / INDEX["pass"][0]["file"]
    bad = PLANS / INDEX["fail"][0]["file"]
    assert vs.main([str(good), "--profile", str(EXAMPLE_PROFILE)]) == 0
    assert "OK: no errors" in capsys.readouterr().out
    assert vs.main([str(bad), "--profile", str(EXAMPLE_PROFILE), "--json"]) == 1
    out = json.loads(capsys.readouterr().out)
    assert out["ok"] is False and out["errors"] and "summary" in out
    assert vs.main([str(good), "--profile", str(ROOT / "no-such-profile.json")]) == 2


# ---------------------------------------------------------------- the time model

def test_amount_seconds_by_side(data):
    timing = RULES["timing"]
    squat = data.exercises["squat"]                 # both, rep_s 2.5
    lunge = data.exercises["dumbbell-split-squat"]  # one_then_other, rep_s 3
    assert sr.amount_seconds("reps", 10, "both", squat, [], timing) == 25
    assert sr.amount_seconds("reps", 10, "each", lunge, [], timing) == 60
    assert sr.amount_seconds("reps", 10, "alternating", lunge, [], timing) == 60
    assert sr.amount_seconds("hold", 30, "both", squat, [], timing) == 30
    assert sr.amount_seconds("hold", 30, "each", lunge, [], timing) == 60
    assert sr.amount_seconds("work_time", 30, "alternating", lunge, [], timing) == 30
    assert sr.amount_seconds("work_time", 30, "each", lunge, [], timing) == 60


def test_distance_and_calorie_pace(data):
    timing = RULES["timing"]
    run = data.exercises["run"]
    assert sr.amount_seconds("distance", 400, "both", run, [{"item": "run_route", "count": 1}], timing) == 400 * 0.36
    carry = data.exercises["farmer-carry"]
    assert sr.distance_pace(carry, carry["equipment"][0], timing) == timing["distance_s_per_m"]["by_pattern"]["carry"]
    row = data.exercises["row"]
    assert sr.distance_pace(row, row["equipment"][0], timing) == timing["distance_s_per_m"]["by_item"]["rower"]
    assert sr.amount_seconds("calories", 15, "both", row, row["equipment"][0], timing) == 60
    assert sr.calorie_pace([{"item": "air_bike", "count": 1}], timing) == 3.0


def test_default_sides_follow_side_mode(data):
    assert sr.sides_of({}, data.exercises["squat"]) == "both"
    assert sr.sides_of({}, data.exercises["dumbbell-split-squat"]) == "each"
    assert sr.sides_of({"sides": "alternating"}, data.exercises["dumbbell-reverse-lunge"]) == "alternating"


def test_circuit_time(data, counts):
    block = circuit(item("squat", "reps", 10), item("push-up", "reps", 10), item("plank", "hold", 30),
                    rounds=3, rest_items=15, rest_rounds=60)
    t = sr.block_timing(block, data.exercises, counts, RULES, TRANSITIONS["pairs"])
    # one round: 25 + 20 + 30 work, 2 rests of 15; three rounds and two round rests of 60; no equipment setup
    assert t["seconds"] == 3 * (75 + 30) + 2 * 60
    assert [round(w) for w in t["work"]] == [75, 60, 90]


def test_change_time_when_rest_is_short(data, counts):
    block = circuit(item("squat", "reps", 10), item("push-up", "reps", 10), item("plank", "hold", 30),
                    rounds=2, rest_items=0, rest_rounds=0)
    t = sr.block_timing(block, data.exercises, counts, RULES, TRANSITIONS["pairs"])
    change = RULES["timing"]["change_s"]
    assert t["seconds"] == 2 * (75 + 2 * change) + change


def test_setup_counts_once_per_equipment_setup(data, counts):
    block = circuit(item("dumbbell-bent-over-row"), item("dumbbell-romanian-deadlift"), item("goblet-squat"))
    t = sr.block_timing(block, data.exercises, counts, RULES, TRANSITIONS["pairs"])
    # two dumbbells (row and deadlift) share one setup; one dumbbell (goblet squat) is another setup
    assert t["setup_s"] == data.exercises["dumbbell-bent-over-row"]["setup_s"] + data.exercises["goblet-squat"]["setup_s"]


def test_flow_time_adds_position_changes(data, counts):
    block = {"kind": "flow", "items": [item("squat", "reps", 10), item("garland-pose", "hold", 30),
                                       item("cat-cow", "work_time", 30)]}
    t = sr.block_timing(block, data.exercises, counts, RULES, TRANSITIONS["pairs"])
    pairs = TRANSITIONS["pairs"]
    moves = pairs["standing"]["deep_squat"]["seconds"] + pairs["deep_squat"]["all_fours"]["seconds"]
    assert t["seconds"] == 25 + 30 + 30 + moves


def test_strength_superset_time(data, counts):
    block = {"kind": "strength_sets", "sets": 3, "rest_s": 90,
             "items": [item("dumbbell-bench-press", "reps", 10), item("pull-up", "reps", 5)]}
    t = sr.block_timing(block, data.exercises, counts, RULES, TRANSITIONS["pairs"])
    change = RULES["timing"]["change_s"]
    setup = data.exercises["dumbbell-bench-press"]["setup_s"] + data.exercises["pull-up"]["setup_s"]
    assert t["seconds"] == 3 * (30 + 10 + change) + 2 * 90 + setup


def test_conditioning_times(data, counts):
    pairs = TRANSITIONS["pairs"]
    amrap = {"kind": "conditioning", "format": "amrap", "duration_s": 600,
             "items": [item("burpee", "reps", 10), item("squat", "reps", 20)]}
    assert sr.block_timing(amrap, data.exercises, counts, RULES, pairs)["seconds"] == 600
    for_time = {"kind": "conditioning", "format": "for_time", "rep_scheme": [21, 15, 9],
                "items": [{"exercise_id": "squat", "mode": "reps"}, {"exercise_id": "push-up", "mode": "reps"}]}
    t = sr.block_timing(for_time, data.exercises, counts, RULES, pairs)
    change = RULES["timing"]["change_s"]
    assert t["seconds"] == round(45 * 2.5 + 45 * 2 + 3 * change + 2 * change)
    capped = dict(for_time, time_cap_s=120)
    assert sr.block_timing(capped, data.exercises, counts, RULES, pairs)["seconds"] == 120
    emom = {"kind": "conditioning", "format": "emom", "interval_s": 60, "duration_s": 600, "alternate": True,
            "items": [item("burpee", "reps", 10), item("squat", "reps", 20)]}
    t = sr.block_timing(emom, data.exercises, counts, RULES, pairs)
    assert t["seconds"] == 600 and [round(w) for w in t["work"]] == [5 * 30, 5 * 50]
    tabata = {"kind": "conditioning", "format": "intervals", "work_s": 20, "rest_s": 10, "rounds": 4,
              "items": [{"exercise_id": "squat", "mode": "reps"}, {"exercise_id": "mountain-climber", "mode": "work_time"}]}
    assert sr.block_timing(tabata, data.exercises, counts, RULES, pairs)["seconds"] == 4 * 2 * 30


# ---------------------------------------------------------------- availability

def test_counts_as_rule():
    counts_as = sr.counts_as_rule(RULES)
    assert sr.have("any_weight", {"dumbbell": 2, "kettlebell": 1}, counts_as) == 3
    assert sr.have("bench", {"incline_bench": 1}, counts_as) == 1
    assert sr.have("step", {"box": 1}, counts_as) == 1
    assert sr.have("rings", {"pull_up_bar": 1}, counts_as) == 0


def test_availability_rule(data):
    counts_as = sr.counts_as_rule(RULES)
    goblet = data.exercises["goblet-squat"]  # dumbbell, or kettlebell
    assert sr.first_allowed_option(goblet, {"kettlebell": 1}, counts_as) == (True, 1)
    assert sr.first_allowed_option(goblet, {"dumbbell": 1, "kettlebell": 1}, counts_as) == (True, 0)
    assert sr.first_allowed_option(goblet, {}, counts_as) == (False, None)
    assert sr.first_allowed_option(data.exercises["squat"], {}, counts_as) == (True, None)
    double = data.exercises["double-kettlebell-deadlift"]
    assert sr.missing_items(double["equipment"][0], {"kettlebell": 1}, counts_as) == [("kettlebell", 2, 1)]


def test_unavailable_exercise_names_missing_items_and_substitutes(data, counts):
    plan = session(circuit(item("double-kettlebell-deadlift"), item("squat"), item("push-up")))
    result = check(plan, data, counts)
    errors = [e for e in result["errors"] if e["rule"] == "equipment"]
    assert len(errors) == 1
    assert "1 of 2 kettlebell" in errors[0]["message"]
    assert "kettlebell-deadlift" in errors[0]["fix"]


def test_equipment_option_that_is_not_owned(data, counts):
    plan = session(circuit(item("goblet-squat", equipment_option=0), item("squat"), item("push-up")))
    assert "equipment" not in rules_of(check(plan, data, {**counts, "dumbbell": 1}))
    result = check(plan, data, {**counts, "dumbbell": 0})
    assert "equipment" in rules_of(result)
    assert "equipment_option 1" in [e for e in result["errors"] if e["rule"] == "equipment"][0]["fix"]
    plan = session(circuit(item("goblet-squat", equipment_option=5), item("squat"), item("push-up")))
    assert "equipment option" in rules_of(check(plan, data, counts))


def test_silver_available(data, counts, capsys):
    available = sa.availability(data, counts)
    assert "squat" in available and available["squat"] is None
    assert "back-squat" not in available
    assert available["goblet-squat"] == 0
    rows = sa.buy_one(data, counts, available)
    assert rows == sorted(rows, key=lambda r: (-r[2], r[0]))
    assert all(opened > 0 for _, _, opened in rows)
    assert sa.main(["--profile", str(EXAMPLE_PROFILE), "--json"]) == 0
    listed = json.loads(capsys.readouterr().out)
    assert len(listed) == len(available)


# ---------------------------------------------------------------- the position rule

def test_position_table_is_complete_and_built():
    positions = list(VOCAB["positions"])
    assert TRANSITIONS["positions"] == positions
    for a in positions:
        assert list(TRANSITIONS["pairs"][a]) == positions
        assert TRANSITIONS["pairs"][a][a] == {"seconds": 0, "natural": True, "basis": "same"}
        for b, entry in TRANSITIONS["pairs"][a].items():
            assert isinstance(entry["natural"], bool) and entry["seconds"] >= 0
            assert all(p in positions for p in entry.get("via", []))
    doc = bpt.build(VOCAB, json.loads((ROOT / "data" / "transitions.json").read_text()),
                    json.loads((ROOT / "data" / "silver" / "curation" / "position_judgement.json").read_text()))
    assert bpt.render(doc) == (ROOT / "data" / "silver" / "position_transitions.json").read_text(), \
        "run python3 -I scripts/build_position_transitions.py"


def test_position_examples():
    pairs = TRANSITIONS["pairs"]
    assert pairs["standing"]["deep_squat"]["natural"]
    assert not pairs["supine"]["standing"]["natural"]
    assert pairs["supine"]["standing"]["via"] == ["seated"]
    assert not pairs["standing"]["supine"]["natural"]
    assert pairs["downward_dog"]["plank"]["natural"] and pairs["downward_dog"]["plank"]["basis"] == "observed"
    # a non-natural change takes the time of its chain of natural changes
    via = pairs["supine"]["standing"]
    assert via["seconds"] == pairs["supine"]["seated"]["seconds"] + pairs["seated"]["standing"]["seconds"]


def test_judgement_file_is_checked():
    bad = {"pairs": [{"from": "standing", "to": "flying", "natural": True, "seconds": 3, "why": "x"}]}
    with pytest.raises(bpt.BuildError):
        bpt.build(VOCAB, {"position_changes": []}, bad)
    bad = {"pairs": [{"from": "standing", "to": "seated", "natural": True, "why": "no seconds"}]}
    with pytest.raises(bpt.BuildError):
        bpt.build(VOCAB, {"position_changes": []}, bad)


def flow(*items):
    return {"kind": "flow", "items": list(items)}


FLOW_BASE = [item("sun-salutation", "work_time", 60), item("downward-facing-dog", "hold", 30),
             item("vinyasa", "work_time", 20), item("high-plank", "hold", 30), item("childs-pose", "hold", 40),
             item("cat-cow", "work_time", 40)]


def test_flow_positions_pass_when_each_change_is_natural(data, counts):
    result = check(session(flow(*FLOW_BASE)), data, counts)
    assert "flow position" not in rules_of(result)


def test_flow_position_break_says_what_connects(data, counts):
    items = FLOW_BASE + [item("glute-bridge", "reps", 12), item("chair-pose", "hold", 30)]
    result = check(session(flow(*items)), data, counts)
    breaks = [e for e in result["errors"] if e["rule"] == "flow position"]
    assert len(breaks) == 2  # all_fours -> supine, supine -> standing
    assert breaks[1]["item"] == 8 and "seated" in breaks[1]["fix"]


def test_flow_repeat_rule(data, counts):
    twice = FLOW_BASE[:2] + [item("downward-facing-dog", "hold", 20)] + FLOW_BASE[2:]
    assert "repeat" in rules_of(check(session(flow(*twice)), data, counts))
    back = FLOW_BASE + [item("downward-facing-dog", "hold", 20)]  # cat-cow (all_fours) -> dog is natural
    assert "repeat" not in rules_of(check(session(flow(*back)), data, counts))


def test_circuit_repeat_rule(data, counts):
    plan = session(circuit(item("squat"), item("push-up"), item("squat")))
    assert "repeat" in rules_of(check(plan, data, counts))


# ---------------------------------------------------------------- other checks

def test_session_order(data, counts):
    plan = session(circuit(item("squat"), item("push-up"), item("plank", "hold", 30)))
    plan["blocks"] = plan["blocks"][1:]
    result = check(plan, data, counts)
    assert "session order" in rules_of(result)
    plan = session(copy.deepcopy(WARM_UP))
    assert "session order" in rules_of(check(plan, data, counts))


def test_block_limits(data, counts):
    plan = session(circuit(item("squat"), item("push-up"), item("plank", "hold", 30), rounds=9))
    result = check(plan, data, counts)
    assert "structure" in rules_of(result)
    assert any("rounds 9" in e["message"] for e in result["errors"])
    plan = session(circuit(item("squat"), item("push-up")))
    assert "structure" in rules_of(check(plan, data, counts))


def test_fits_rule_suggests_substitutes(data, counts):
    plan = session(circuit(item("pigeon-pose", "hold", 30), item("squat"), item("push-up")))
    result = check(plan, data, counts)
    fits = [e for e in result["errors"] if e["rule"] == "fits"]
    assert fits and fits[0]["exercise_id"] == "pigeon-pose" and fits[0]["fix"]


def test_sides_must_suit_the_exercise(data, counts):
    plan = session(circuit(item("squat", sides="each"), item("push-up"), item("plank", "hold", 30)))
    assert "sides" in rules_of(check(plan, data, counts))


def test_amount_limits_and_typical_warning(data, counts):
    plan = session({"kind": "hold_sequence", "items": [item("pigeon-pose", "hold", 10), item("childs-pose", "hold", 40),
                                                       item("puppy-pose", "hold", 40)]})
    assert "amount" in rules_of(check(plan, data, counts))
    plan = session(circuit(item("squat", "reps", 60), item("push-up"), item("plank", "hold", 30)))
    result = check(plan, data, counts)
    assert "typical amount" in rules_of(result, "warnings")


def test_three_hard_exercises_in_a_row_warn(data, counts):
    plan = session(circuit(item("burpee"), item("jump-squat"), item("diagonal-skater-jump"), item("plank", "hold", 30)))
    result = check(plan, data, counts)
    assert "intensity" in rules_of(result, "warnings")


def test_region_balance_warning(data, counts):
    legs = circuit(item("squat", "reps", 15), item("lunge", "reps", 10), item("glute-bridge", "reps", 15),
                   item("jump-squat", "reps", 10), rounds=4)
    result = check(session(legs, minutes=25), data, counts)
    assert "balance" in rules_of(result, "warnings")
    result = check(session(legs, minutes=25, focus=["glutes"]), data, counts)
    assert "balance" not in rules_of(result, "warnings")


def test_emom_interval_too_full(data, counts):
    emom = {"kind": "conditioning", "format": "emom", "interval_s": 30, "duration_s": 600,
            "items": [item("burpee", "reps", 15)]}
    assert "emom interval" in rules_of(check(session(emom), data, counts))


def test_summary_counts(data, counts):
    plan = json.loads((PLANS / "pass" / "dumbbell-circuits-40min.json").read_text())
    s = check(plan, data, counts)["summary"]
    assert s["total_s"] == sum(b["seconds"] for b in s["blocks"])
    assert s["equipment"] == {"dumbbell": 2}
    assert sum(s["items_by_intensity"].values()) == sum(len(b["items"]) for b in plan["blocks"])
    assert round(sum(s["working_s_by_area"].values())) == pytest.approx(sum(s["working_s_by_region"].values()), abs=3)


# ---------------------------------------------------------------- the schemas

def valid(doc, schema=PLAN_SCHEMA):
    return Draft202012Validator(schema).is_valid(doc)


BAD_PLANS = {
    "rounds in strength_sets": lambda p: p["blocks"][1].update({"kind": "strength_sets", "sets": 3, "rest_s": 60,
                                                                "rounds": 3}),
    "rest_s in a circuit": lambda p: p["blocks"][1].update({"rest_s": 60}),
    "two amounts": lambda p: p["blocks"][1]["items"][0].update({"hold_s": 30}),
    "missing amount": lambda p: p["blocks"][1]["items"][0].pop("reps"),
    "unknown mode": lambda p: p["blocks"][1]["items"][0].update({"mode": "pulse"}),
    "unknown kind": lambda p: p["blocks"][1].update({"kind": "yoga"}),
    "bad sides": lambda p: p["blocks"][1]["items"][0].update({"sides": "left"}),
    "bad focus": lambda p: p["request"].update({"focus": ["arms"]}),
    "no minutes": lambda p: p["request"].pop("minutes"),
    "amount in intervals": lambda p: p["blocks"].__setitem__(1, {
        "kind": "conditioning", "format": "intervals", "work_s": 20, "rest_s": 10, "rounds": 4,
        "items": [item("squat", "reps", 10)]}),
    "rep scheme and rounds": lambda p: p["blocks"].__setitem__(1, {
        "kind": "conditioning", "format": "for_time", "rep_scheme": [21, 15, 9], "rounds": 3,
        "items": [{"exercise_id": "squat", "mode": "reps"}]}),
    "for_time without rounds": lambda p: p["blocks"].__setitem__(1, {
        "kind": "conditioning", "format": "for_time", "items": [item("squat", "reps", 10)]}),
    "no format": lambda p: p["blocks"].__setitem__(1, {"kind": "conditioning", "items": [item("squat")]}),
    "emom field in amrap": lambda p: p["blocks"].__setitem__(1, {
        "kind": "conditioning", "format": "amrap", "duration_s": 600, "interval_s": 60, "items": [item("squat")]}),
}

GOOD_PLANS = {
    "circuit": lambda p: None,
    "for_time rounds": lambda p: p["blocks"].__setitem__(1, {
        "kind": "conditioning", "format": "for_time", "rounds": 3, "time_cap_s": 600, "items": [item("squat")]}),
    "for_time rep scheme": lambda p: p["blocks"].__setitem__(1, {
        "kind": "conditioning", "format": "for_time", "rep_scheme": [21, 15, 9],
        "items": [{"exercise_id": "squat", "mode": "reps"}]}),
    "emom": lambda p: p["blocks"].__setitem__(1, {
        "kind": "conditioning", "format": "emom", "interval_s": 60, "duration_s": 600, "alternate": True,
        "items": [item("squat"), item("plank", "hold", 30)]}),
    "intervals": lambda p: p["blocks"].__setitem__(1, {
        "kind": "conditioning", "format": "intervals", "work_s": 20, "rest_s": 10, "rounds": 8,
        "items": [{"exercise_id": "squat", "mode": "reps"}]}),
    "options": lambda p: p["blocks"][1]["items"][0].update({"sides": "both", "load_note": "light",
                                                            "equipment_option": 0}),
}


def base_plan():
    return session(circuit(item("squat"), item("push-up"), item("plank", "hold", 30)))


@pytest.mark.parametrize("name", list(BAD_PLANS))
def test_schema_rejects(name):
    plan = base_plan()
    BAD_PLANS[name](plan)
    assert not valid(plan)
    assert sr.schema_errors(plan, PLAN_SCHEMA), "the checker's own schema check must agree with jsonschema"


@pytest.mark.parametrize("name", list(GOOD_PLANS))
def test_schema_accepts(name):
    plan = base_plan()
    GOOD_PLANS[name](plan)
    assert valid(plan), list(Draft202012Validator(PLAN_SCHEMA).iter_errors(plan))[:1]
    assert sr.schema_errors(plan, PLAN_SCHEMA) == []


def test_schema_error_names_the_block_and_field(data, counts):
    plan = base_plan()
    BAD_PLANS["two amounts"](plan)
    result = check(plan, data, counts)
    assert rules_of(result) == ["schema"]
    assert result["errors"][0]["block"] == 2 and result["errors"][0]["item"] == 1
    assert "hold_s" in result["errors"][0]["message"]


def test_profile_schema():
    example = json.loads(EXAMPLE_PROFILE.read_text())
    assert valid(example, PROFILE_SCHEMA) and sr.schema_errors(example, PROFILE_SCHEMA) == []
    assert list(example["items"]) == list(VOCAB["equipment"])
    for bad in ({"items": {"hoverboard": {"count": 1}}}, {"items": {"wall": {"count": -1}}},
                {"items": {"wall": {}}}, {"items": {"wall": {"count": 1, "colour": "white"}}}, {}):
        assert not valid(bad, PROFILE_SCHEMA)
        assert sr.schema_errors(bad, PROFILE_SCHEMA)


def test_profile_fallback_and_weights_warning(tmp_path, data):
    path, note = sr.profile_path(str(EXAMPLE_PROFILE))
    assert path == EXAMPLE_PROFILE and note is None
    profile = tmp_path / "p.json"
    profile.write_text(json.dumps({"items": {"dumbbell": {"count": 2, "weights_lb": [15]}}}))
    counts, warnings = sr.load_profile(profile, data)
    assert counts == {"dumbbell": 2} and warnings
    profile.write_text(json.dumps({"items": {"dumbbell": {"count": "two"}}}))
    with pytest.raises(sr.InputError):
        sr.load_profile(profile, data)


# ---------------------------------------------------------------- vocabulary of the rule files

def test_block_kinds_use_vocabulary_words(data):
    """The kinds whose exercises are chosen by fits are exactly vocab.json's block kinds (the words of an exercise's
    fits). A kind with exercise_rule list (ride) names its exercises instead."""
    kinds = RULES["kinds"]
    assert [k for k, r in kinds.items() if r["exercise_rule"] == "fits"] == VOCAB["block_kinds"]
    assert [k for k, r in kinds.items() if r["exercise_rule"] == "list"] == ["ride"]
    assert set(kinds["ride"]["exercises"]) <= set(data.exercises)
    session_rule = RULES["session"]
    for key in ("first", "main", "last"):
        assert set(session_rule[key]) <= set(kinds)
    for name, rule in kinds.items():
        assert rule["where"] in ("first", "main", "last")
        assert rule["pacing"] in ("timed", "self_paced", "clock")
        assert rule["repeat"] in ("never", "not_in_a_row")
        assert rule["exercise_rule"] in ("fits", "list")
        for fmt in rule.get("formats", {}).values():
            assert set(fmt["modes"]) <= set(VOCAB["dose_modes"])
        assert set(rule.get("modes", [])) <= set(VOCAB["dose_modes"])
        assert set(rule.get("item_amount_limits", {})) <= set(sr.AMOUNT_KEY.values())
        assert (name in session_rule["main"]) == (rule["where"] == "main")
    equipment = set(VOCAB["equipment"])
    counts_as = sr.counts_as_rule(RULES)
    assert set(counts_as) <= equipment and all(set(v) <= equipment for v in counts_as.values())
    pace = RULES["timing"]["distance_s_per_m"]
    assert set(pace["by_item"]) <= equipment
    assert set(RULES["timing"]["calorie_s"]["by_item"]) <= equipment
    assert set(pace["by_pattern"]) <= set(VOCAB["patterns"])
    assert set(pace["by_id"]) <= set(data.exercises)
    assert set(RULES["amount_limits"]) - {"about"} == set(sr.AMOUNT_KEY.values())


def test_schema_word_lists_match_vocabulary():
    defs = PLAN_SCHEMA["$defs"]
    assert defs["block"]["properties"]["kind"]["enum"] == list(RULES["kinds"])
    assert set(defs["item"]["properties"]["mode"]["enum"]) == set(VOCAB["dose_modes"])
    focus = PLAN_SCHEMA["properties"]["request"]["properties"]["focus"]["items"]["enum"]
    assert set(focus) == set(VOCAB["body_areas"]) | set(VOCAB["regions"]) | {"full"}
    assert PROFILE_SCHEMA["properties"]["items"]["propertyNames"]["enum"] == list(VOCAB["equipment"])
    for kind in RULES["kinds"]:
        assert f"{kind}_block" in defs
    assert set(RULES["kinds"]["conditioning"]["formats"]) == set(
        defs["conditioning_block"]["properties"]["format"]["enum"])


def test_schema_fields_match_block_kinds():
    """Every field that block_kinds.json limits exists in the schema of that kind, and the other way round."""
    defs = PLAN_SCHEMA["$defs"]
    common = {"kind", "title", "items", "rest_after_s"}  # rest_after_s: a session rule, on every block
    assert "rest_after_s" in RULES["session"]
    for kind, rule in RULES["kinds"].items():
        if kind == "conditioning":
            for fmt, f in rule["formats"].items():
                assert "rest_after_s" in defs[f"{fmt}_block"]["properties"], fmt
                props = set(defs[f"{fmt}_block"]["properties"]) - common - {"format"}
                assert props == set(f["fields"]), fmt
        else:
            assert "rest_after_s" in defs[f"{kind}_block"]["properties"], kind
            props = set(defs[f"{kind}_block"]["properties"]) - common
            assert props == set(rule["fields"]), kind


# ---------------------------------------------------------------- added for the coach

def test_same_area_in_a_row_is_a_warning(data, counts):
    """Two items in a row of a circuit round that share a primary area: a warning, never an error."""
    plan = json.loads((PLANS / "pass" / "dumbbell-circuits-40min.json").read_text())
    result = check(plan, data, counts)
    assert result["ok"]
    hits = [w for w in result["warnings"] if w["rule"] == "same area in a row"]
    assert [(w["block"], w["item"]) for w in hits] == [(2, 2), (3, 4), (3, 5)]
    assert "quads" in hits[0]["message"]
    plan = copy.deepcopy(plan)
    a = plan["blocks"][1]["items"]
    a[1], a[2] = a[2], a[1]                      # squat, press, lunge, Romanian deadlift
    hits = [w for w in check(plan, data, counts)["warnings"] if w["rule"] == "same area in a row" and w["block"] == 2]
    assert [w["item"] for w in hits] == [4] and "glutes" in hits[0]["message"]  # lunge then deadlift: glutes


def test_same_area_rule_is_only_for_circuits(data, counts):
    plan = json.loads((PLANS / "pass" / "mat-flow-30min.json").read_text())
    assert not [w for w in check(plan, data, counts)["warnings"] if w["rule"] == "same area in a row"]


def test_rest_after_a_block(data, counts):
    plan = json.loads((PLANS / "pass" / "dumbbell-circuits-40min.json").read_text())
    before = check(plan, data, counts)["summary"]
    plan = copy.deepcopy(plan)
    plan["blocks"][1]["rest_after_s"] = 120
    result = check(plan, data, counts)
    assert result["ok"], result["errors"]
    after = result["summary"]
    assert after["total_s"] == before["total_s"] + 120
    assert after["blocks"][1]["seconds"] == before["blocks"][1]["seconds"], "the block's own length is unchanged"
    assert after["blocks"][1]["rest_after_s"] == 120
    assert "then a rest of 120 s" in vs.text_report(result, plan)


@pytest.mark.parametrize("where, value", [(-1, 60), (1, 301)])
def test_rest_after_errors(where, value, data, counts):
    plan = copy.deepcopy(json.loads((PLANS / "pass" / "dumbbell-circuits-40min.json").read_text()))
    plan["blocks"][where]["rest_after_s"] = value
    assert "rest after" in rules_of(check(plan, data, counts))


def test_rest_after_is_in_the_schema_of_every_block(data):
    plan = copy.deepcopy(json.loads((PLANS / "pass" / "strength-and-conditioning-45min.json").read_text()))
    for block in plan["blocks"][:-1]:
        block["rest_after_s"] = 30
    assert not list(Draft202012Validator(PLAN_SCHEMA).iter_errors(plan))
    assert not sr.schema_errors(plan, data.plan_schema)


# ---------------------------------------------------------------- ride blocks

def seg(type="flat", position="seated", cadence=(85, 95), resistance=(30, 38), effort="moderate", seconds=120, **extra):
    out = {"type": type, "position": position, "cadence_rpm": list(cadence)}
    if resistance:
        out["resistance"] = list(resistance)
    return {**out, "effort": effort, "seconds": seconds, **extra}


def ride_segments_30():
    """A good 30 minute class: warm up 5:00, climbs, 4 x (30 s sprint, 60 s recovery), cool down 3:00."""
    return [seg("warm_up", cadence=(85, 95), resistance=(20, 28), effort="easy", seconds=180),
            {"repeat": 2, "segments": [seg("warm_up", cadence=(95, 105), resistance=(22, 28), effort="easy", seconds=20),
                                       seg("warm_up", cadence=(85, 95), resistance=(20, 28), effort="easy", seconds=40)]},
            seg("flat", seconds=180),
            seg("climb", cadence=(70, 80), resistance=(40, 48), seconds=120),
            seg("climb", cadence=(65, 75), resistance=(45, 52), effort="hard", seconds=120),
            seg("climb", "standing", cadence=(60, 70), resistance=(50, 58), effort="hard", seconds=60),
            seg("recovery", cadence=(80, 90), resistance=(20, 28), effort="easy", seconds=120),
            {"repeat": 4, "segments": [seg("sprint", cadence=(100, 115), resistance=(32, 40), effort="hard", seconds=30),
                                       seg("recovery", cadence=(75, 85), resistance=(20, 26), effort="easy", seconds=60)]},
            seg("flat", seconds=120),
            seg("climb", cadence=(65, 75), resistance=(48, 55), effort="hard", seconds=90),
            seg("climb", "standing", cadence=(60, 70), resistance=(55, 62), effort="hard", seconds=60),
            seg("recovery", cadence=(80, 90), resistance=(20, 26), effort="easy", seconds=120),
            seg("cool_down", cadence=(75, 90), resistance=(18, 25), effort="easy", seconds=180)]


def ride(segments=None, **extra):
    return {"kind": "ride", "title": "Ride", "segments": segments or ride_segments_30(), **extra}


def ride_only(segments=None, minutes=30):
    return {"title": "ride", "request": {"minutes": minutes, "focus": []}, "blocks": [ride(segments)]}


@pytest.fixture(scope="module")
def bike(counts):
    """The example profile with a bike (the example itself has none)."""
    return {**counts, "bike_erg": 1}


def test_ride_time_is_the_segments_plus_one_setup(data, bike):
    block = ride()
    t = sr.block_timing(block, data.exercises, bike, RULES, TRANSITIONS["pairs"])
    ridden = 180 + 2 * 60 + 180 + 120 + 120 + 60 + 120 + 4 * 90 + 120 + 90 + 60 + 120 + 180
    setup = data.exercises["bike-erg"]["setup_s"]
    assert t["seconds"] == ridden + setup and t["setup_s"] == setup and t["work"] == [ridden]


def test_repeat_groups_are_written_out_with_rounds():
    flat = sr.ride_segments(ride())
    assert len(flat) == 1 + 4 + 5 + 8 + 5
    labels = [(label, rnd) for _, label, rnd in flat]
    assert labels[1:5] == [("2.1", 1), ("2.2", 1), ("2.1", 2), ("2.2", 2)]
    assert labels[0] == ("1", None) and labels[-1] == ("13", None)


def test_a_session_that_is_only_a_ride_passes(data, bike):
    result = check(ride_only(), data, bike)
    assert result["ok"], result["errors"]
    assert not [w for w in result["warnings"] if w["rule"].startswith("ride") or w["rule"] == "balance"]
    assert result["summary"]["total_s"] == 1830 + data.exercises["bike-erg"]["setup_s"]
    assert result["summary"]["equipment"] == {"bike_erg": 1}
    assert result["summary"]["working_s_by_region"] == {"lower": 1830}


def test_a_ride_then_stretches_passes(data, bike):
    plan = ride_only(minutes=35)
    plan["blocks"].append(copy.deepcopy(COOL_DOWN))
    plan["blocks"][-1]["items"].append(item("downward-facing-dog", "hold", 60))
    result = check(plan, data, bike)
    assert result["ok"], result["errors"]


def test_a_ride_needs_the_bike(data, counts):
    result = check(ride_only(), data, counts)
    assert rules_of(result) == ["equipment"]


@pytest.mark.parametrize("opens", [True, False])
def test_a_ride_stands_in_for_the_warm_up_or_cool_down_only_with_enough_easy_spin(opens, data, bike):
    segments = ride_segments_30()
    if opens:
        segments[0]["seconds"] = 100                  # warm up: 100 + 2 x (20 + 10) = 160 s, under 180
        segments[1]["segments"][1]["seconds"] = 10
    else:
        segments[-1]["seconds"] = 90                  # cool down: 90 s, under 120
    plan = ride_only(segments)
    result = check(plan, data, bike)
    order = [e for e in result["errors"] if e["rule"] == "session order"]
    assert len(order) == 1 and order[0]["block"] == 1
    assert ("warm_up" if opens else "cool_down") in order[0]["fix"]
    # With a warm up or cool down block on that side, the same ride is fine.
    if opens:
        plan["blocks"].insert(0, copy.deepcopy(WARM_UP))
    else:
        plan["blocks"].append(copy.deepcopy(COOL_DOWN))
    assert "session order" not in rules_of(check(plan, data, bike))


def test_a_ride_in_the_middle_needs_no_warm_up_segments(data, bike):
    segments = [s for s in ride_segments_30() if "repeat" in s or s["type"] not in ("warm_up", "cool_down")]
    segments = [s for s in segments if not ("repeat" in s and s["segments"][0]["type"] == "warm_up")]
    plan = session(ride(segments), minutes=30)
    result = check(plan, data, bike)
    assert "session order" not in rules_of(result) and "ride order" not in rules_of(result)


def edit(n, **changes):
    """Change segment n (0-based, of the written list) of the 30 minute ride."""
    def apply(segments):
        segments[n].update(changes)
        return segments
    return apply


def edit_group(n, m, **changes):
    def apply(segments):
        segments[n]["segments"][m].update(changes)
        return segments
    return apply


RIDE_ERRORS = {
    "low above high": (edit(2, cadence_rpm=[95, 85]), "ride targets"),
    "cadence out of range": (edit(2, cadence_rpm=[125, 135]), "ride targets"),
    "cadence too wide": (edit(2, cadence_rpm=[70, 95]), "ride targets"),
    "resistance too wide": (edit(3, resistance=[35, 55]), "ride targets"),
    "standing too fast": (edit(5, cadence_rpm=[90, 105]), "ride targets"),
    "sprint too long": (edit_group(7, 0, seconds=100), "ride segment length"),
    "all out too long": (edit(4, effort="all_out", seconds=90), "ride segment length"),
    "segment too short": (edit(2, seconds=5), "ride segment length"),
    "warm up after work": (edit(6, type="warm_up", effort="easy"), "ride order"),
    "cool down before work ends": (edit(6, type="cool_down", effort="easy"), "ride order"),
    "hard warm up": (edit_group(1, 0, effort="moderate"), "ride effort"),
    "hard cool down": (edit(12, effort="moderate"), "ride effort"),
    "hard recovery": (edit(6, effort="hard"), "ride effort"),
    "repeat once": (lambda s: s.__setitem__(7, dict(s[7], repeat=1)) or s, "structure"),
}


@pytest.mark.parametrize("name", list(RIDE_ERRORS))
def test_ride_errors(name, data, bike):
    change, rule = RIDE_ERRORS[name]
    plan = ride_only(change(ride_segments_30()))
    result = check(plan, data, bike)
    assert rule in rules_of(result), [vs.format_entry(e, plan) for e in result["errors"]]
    hit = [e for e in result["errors"] if e["rule"] == rule][0]
    assert hit["block"] == 1 and hit["fix"]


def test_a_ride_error_in_a_repeat_group_is_reported_once(data, bike):
    plan = ride_only(edit_group(7, 0, seconds=100)(ride_segments_30()))
    hits = [e for e in check(plan, data, bike)["errors"] if e["rule"] == "ride segment length"]
    assert len(hits) == 1 and "segment 8.1" in hits[0]["message"]


RIDE_WARNINGS = {
    "standing light": (edit(5, resistance=[30, 38]), "ride standing"),
    "standing without resistance": (lambda s: s[5].pop("resistance") and s, "ride standing"),
    "standing fast": (edit(5, cadence_rpm=[80, 90]), "ride standing"),
    "seated slow": (edit(3, cadence_rpm=[55, 65]), "ride cadence"),
    "climb fast": (edit(3, cadence_rpm=[80, 90]), "ride climb"),
    "climb light": (edit(3, resistance=[25, 35]), "ride climb"),
    "sprint slow": (edit_group(7, 0, cadence_rpm=[85, 100]), "ride sprint"),
    "sprint without recovery": (edit_group(7, 1, seconds=10), "ride recovery"),
    "all out without recovery": (edit(4, effort="all_out", seconds=60), "ride recovery"),
    "long segment": (edit(2, seconds=600), "ride long segment"),
    "first segment not easy": (lambda s: s[2:], "ride start"),
}


@pytest.mark.parametrize("name", list(RIDE_WARNINGS))
def test_ride_warnings(name, data, bike):
    change, rule = RIDE_WARNINGS[name]
    segments = change(ride_segments_30())
    plan = ride_only(segments)
    if name == "first segment not easy":
        plan = session(ride(segments), minutes=34)
    result = check(plan, data, bike)
    assert rule in rules_of(result, "warnings"), [vs.format_entry(e, plan) for e in result["warnings"]]
    assert all(not e["rule"].startswith("ride") for e in result["errors"]), result["errors"]


def test_first_segment_may_be_hard_after_earlier_bike_work(data, bike):
    warm = copy.deepcopy(WARM_UP)
    warm["items"][0] = item("bike-erg", "work_time", 180)
    plan = session(ride(ride_segments_30()[2:]), minutes=34)
    plan["blocks"][0] = warm
    assert "ride start" not in rules_of(check(plan, data, bike), "warnings")


def test_hard_share_and_variety_warnings(data, bike):
    hard = [seg("warm_up", effort="easy", resistance=(20, 28), seconds=180)] + \
        [seg("climb", cadence=(65, 75), resistance=(45, 52), effort="hard", seconds=300) for _ in range(4)] + \
        [seg("cool_down", effort="easy", resistance=(20, 28), seconds=180)]
    result = check(ride_only(hard, minutes=25), data, bike)
    assert {"ride hard share", "ride variety"} <= set(rules_of(result, "warnings"))
    short = [hard[0], dict(hard[1], seconds=200), hard[-1]]
    assert "ride variety" not in rules_of(check(ride_only(short, minutes=11), data, bike), "warnings")


def test_ride_object_on_an_item(data, bike):
    warm = copy.deepcopy(WARM_UP)
    warm["items"][0] = item("bike-erg", "work_time", 180, ride={"type": "warm_up", "position": "seated",
                                                              "cadence_rpm": [85, 95], "effort": "easy"})
    plan = session(circuit(item("squat"), item("push-up"), item("plank", "hold", 30)))
    plan["blocks"][0] = warm
    result = check(plan, data, bike)
    assert not [e for e in result["errors"] if e["rule"].startswith("ride")], result["errors"]
    warm["items"][0]["ride"]["effort"] = "hard"
    assert "ride effort" in rules_of(check(plan, data, bike))
    warm["items"][0]["ride"].update(effort="easy", position="standing", cadence_rpm=[100, 110])
    assert "ride targets" in rules_of(check(plan, data, bike))
    plan["blocks"][1]["items"][0]["ride"] = {"type": "flat", "position": "seated", "cadence_rpm": [80, 90],
                                             "effort": "easy"}
    assert "ride exercise" in rules_of(check(plan, data, bike))


def test_ride_exercise_must_be_a_bike(data, bike):
    plan = ride_only()
    plan["blocks"][0]["exercise_id"] = "row"
    assert rules_of(check(plan, data, bike)) == ["ride exercise"]
    plan["blocks"][0]["exercise_id"] = "bike"
    assert check(plan, data, bike)["ok"]


def test_ride_block_time_limit(data, bike):
    short = [seg("warm_up", effort="easy", resistance=(20, 28), seconds=180),
             seg("cool_down", effort="easy", resistance=(20, 28), seconds=100)]
    plan = session(ride(short), minutes=15)
    assert "block time" in rules_of(check(plan, data, bike))


def test_balance_is_not_warned_for_rides_only_but_is_for_a_mix(data, bike):
    assert "balance" not in rules_of(check(ride_only(), data, bike), "warnings")
    plan = session(ride(), circuit(item("push-up"), item("squat"), item("plank", "hold", 30)), minutes=45)
    assert "balance" in rules_of(check(plan, data, bike), "warnings")


def test_ride_style():
    assert sr.ride_style(ride(), RULES)["style"] == "climbs and intervals"
    steady = [seg("warm_up", effort="easy", seconds=180), seg("flat", seconds=300),
              seg("flat", cadence=(90, 100), seconds=300), seg("cool_down", effort="easy", seconds=180)]
    assert sr.ride_style(ride(steady), RULES) == {"seconds": 960, "hard_s": 0, "style": "steady"}
    climbs = [seg("warm_up", effort="easy", seconds=180), seg("climb", cadence=(65, 75), resistance=(45, 52),
                                                               effort="hard", seconds=300)]
    assert sr.ride_style(ride(climbs), RULES)["style"] == "mostly climbs"
    easy = [seg("warm_up", effort="easy", seconds=180), seg("flat", effort="easy", seconds=600)]
    assert sr.ride_style(ride(easy), RULES)["style"] == "easy spin"
    tabata = [seg("warm_up", effort="easy", seconds=180),
              {"repeat": 8, "segments": [seg("flat", effort="all_out", seconds=20), seg("recovery", effort="easy",
                                                                                     seconds=10)]}]
    assert sr.ride_style(ride(tabata), RULES)["style"] == "intervals"


RIDE_BAD = {
    "items in a ride": lambda b: b.update({"items": [item("bike-erg", "work_time", 60)]}),
    "rounds in a ride": lambda b: b.update({"rounds": 2}),
    "no segments": lambda b: b.pop("segments"),
    "unknown type": lambda b: b["segments"][2].update({"type": "hill"}),
    "three cadence numbers": lambda b: b["segments"][2].update({"cadence_rpm": [80, 90, 100]}),
    "cadence as text": lambda b: b["segments"][2].update({"cadence_rpm": "80-90"}),
    "no effort": lambda b: b["segments"][2].pop("effort"),
    "no seconds": lambda b: b["segments"][2].pop("seconds"),
    "unknown field": lambda b: b["segments"][2].update({"watts": 200}),
    "nested repeat": lambda b: b["segments"][7]["segments"].append({"repeat": 2, "segments": [seg()]}),
    "repeat without segments": lambda b: b["segments"].append({"repeat": 2}),
}


@pytest.mark.parametrize("name", list(RIDE_BAD))
def test_ride_schema_rejects(name, data, bike):
    plan = ride_only()
    RIDE_BAD[name](plan["blocks"][0])
    assert not valid(plan)
    assert sr.schema_errors(plan, PLAN_SCHEMA), "the checker's own schema check must agree with jsonschema"
    assert rules_of(check(plan, data, bike)) == ["schema"]


def test_ride_schema_accepts_and_names_the_segment(data, bike):
    plan = ride_only()
    plan["blocks"][0]["exercise_id"] = "bike-erg"
    plan["blocks"][0]["segments"][2].update(name="Settle in", cue="Find your road.")
    assert valid(plan) and sr.schema_errors(plan, PLAN_SCHEMA) == []
    plan["blocks"][0]["segments"][7]["segments"][0]["cadence_rpm"] = [100]
    message = check(plan, data, bike)["errors"][0]["message"]
    assert "segment 8, segment 1, field cadence_rpm" in message
    bare = {"exercise_id": "bike-erg", "mode": "work_time",
            "ride": {"type": "sprint", "position": "seated", "cadence_rpm": [100, 110], "effort": "hard"}}
    intervals = {"kind": "conditioning", "format": "intervals", "work_s": 30, "rest_s": 30, "rounds": 8, "items": [bare]}
    plan = session(intervals)
    assert valid(plan) and sr.schema_errors(plan, PLAN_SCHEMA) == []
