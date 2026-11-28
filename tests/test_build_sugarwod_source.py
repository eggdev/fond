"""Tests for scripts/build_sugarwod_source.py.

Run with:  uv run --with pytest --with jsonschema pytest tests/

The parser tests use small made-up inputs and a small made-up name list. The
tests at the end run against the real raw file and the built files when they
exist, and skip when they do not.
"""
import importlib.util
import json
import sys
from pathlib import Path

import pytest
from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parent.parent
SCRIPT = ROOT / "scripts" / "build_sugarwod_source.py"
SOURCE = ROOT / "data" / "sources" / "sugarwod-catalyst"
RAW = SOURCE / "raw" / "sugarwod-raw.json"
WORKOUTS = SOURCE / "workouts.json"
EXERCISES = SOURCE / "exercises.json"
NAMES = SOURCE / "exercise_names.json"
SCHEMA = ROOT / "schema" / "sugarwod_source.schema.json"

spec = importlib.util.spec_from_file_location("build_sugarwod_source", SCRIPT)
bss = importlib.util.module_from_spec(spec)
sys.modules["build_sugarwod_source"] = bss
spec.loader.exec_module(bss)


def ex(name, category, equipment=(), unilateral=False):
    return {"name": name, "category": category, "equipment": list(equipment), "unilateral": unilateral}


# A small made-up name list in the format of exercise_names.json.
NAME_LIST = {
    "exercises": {
        "air-squat": ex("Air Squat", "bodyweight"),
        "bar-muscle-up": ex("Bar Muscle Up", "gymnastics"),
        "bike-erg": ex("Bike Erg", "machine", ["bike erg"]),
        "box-jump-over": ex("Box Jump Over", "bodyweight", ["box"]),
        "box-step-over": ex("Box Step Over", "bodyweight", ["box"]),
        "box-step-up": ex("Box Step Up", "bodyweight", ["box"], True),
        "burpee-pull-up": ex("Burpee Pull Up", "gymnastics"),
        "double-dumbbell-box-step-over": ex("Double Dumbbell Box Step Over", "dumbbell", ["dumbbell", "box"]),
        "dumbbell-bench-press": ex("Dumbbell Bench Press", "dumbbell", ["dumbbell", "bench"]),
        "dumbbell-box-step-over": ex("Dumbbell Box Step Over", "dumbbell", ["dumbbell", "box"]),
        "dumbbell-lateral-raise": ex("Dumbbell Lateral Raise", "dumbbell", ["dumbbell"]),
        "dumbbell-snatch": ex("Dumbbell Snatch", "dumbbell", ["dumbbell"], True),
        "echo-bike": ex("Echo Bike", "machine", ["echo bike"]),
        "handstand-hold": ex("Handstand Hold", "gymnastics", ["wall"]),
        "handstand-push-up": ex("Handstand Push Up", "gymnastics", ["wall"]),
        "handstand-walk": ex("Handstand Walk", "gymnastics"),
        "hang-clean": ex("Hang Clean", "barbell", ["barbell"]),
        "jerk": ex("Jerk", "barbell", ["barbell"]),
        "power-clean": ex("Power Clean", "barbell", ["barbell"]),
        "push-up": ex("Push Up", "bodyweight"),
        "row": ex("Row", "machine", ["rower"]),
        "run": ex("Run", "monostructural"),
        "single-arm-dumbbell-row": ex("Single Arm Dumbbell Row", "dumbbell", ["dumbbell", "bench"], True),
        "ski-erg": ex("Ski Erg", "machine", ["ski erg"]),
        "squat-clean": ex("Squat Clean", "barbell", ["barbell"]),
        "strict-pull-up": ex("Strict Pull Up", "gymnastics"),
        "toes-to-bar": ex("Toes to Bar", "gymnastics"),
        "wall-ball": ex("Wall Ball", "medicine_ball", ["medicine ball"]),
        "wall-walk": ex("Wall Walk", "gymnastics", ["wall"]),
    },
    "names": {},
}
for _id, _meta in NAME_LIST["exercises"].items():
    NAME_LIST["names"][bss.normalise_name(_meta["name"])[0]] = _id
for _alias, _id in {"step up": "box-step-up", "ski": "ski-erg", "single arm dumbbell row": "single-arm-dumbbell-row",
                    "handstand walk on turf": "handstand-walk", "squat": "air-squat"}.items():
    NAME_LIST["names"][_alias] = _id
RESOLVER = bss.Resolver(NAME_LIST)


def item(text):
    items = bss.parse_item_text(text, RESOLVER)
    assert len(items) == 1, items
    return items[0]


# --- Names -----------------------------------------------------------------------

@pytest.mark.parametrize("written, key", [
    ("Double DB Box Step Overs", "double dumbbell box step over"),
    ("Toes-To-Bar", "toe to bar"),
    ("T2B", "toe to bar"),
    ("TTB", "toe to bar"),
    ("HSPU", "handstand push up"),
    ("Wallballs", "wall ball"),
    ("Wall-Ball Shots", "wall ball shot"),
    ("KB Swings", "kettlebell swing"),
    ("Push-Ups", "push up"),
    ("Snatches", "snatch"),
])
def test_normaliser_folds_spelling_plural_and_abbreviations(written, key):
    assert bss.normalise_name(written)[0] == key


def test_normaliser_moves_manner_words_to_modifiers():
    assert bss.normalise_name("Empty Barbell Squat Cleans")[:2] == ("squat clean", ["empty barbell"])
    assert bss.normalise_name("Alternating DB Snatch")[:2] == ("dumbbell snatch", ["alternating"])
    assert bss.normalise_name("Tempo 3-1-1 Back Squat")[:2] == ("back squat", ["tempo 3-1-1"])


@pytest.mark.parametrize("a, b", [
    ("Single Arm DB Row", "DB Row"),
    ("Power Clean", "Squat Clean"),
    ("Box Step Over", "DB Box Step Over"),
    ("DB Box Step Over", "Double DB Box Step Over"),
    ("Strict Pull Up", "Pull Up"),
    ("Hang Clean", "Clean"),
])
def test_normaliser_keeps_different_movements_apart(a, b):
    assert bss.normalise_name(a)[0] != bss.normalise_name(b)[0]


def test_resolver_folds_word_order():
    assert RESOLVER.resolve("box step up") == "box-step-up"
    assert RESOLVER.resolve("step up box") == "box-step-up"
    assert RESOLVER.resolve("nothing like this") is None


# --- Items -----------------------------------------------------------------------

def test_reps_name_and_dumbbell_load():
    it = item("15 Double DB Box Step Overs (50s/35s)")
    assert (it["reps"], it["exercise_id"]) == (15, "double-dumbbell-box-step-over")
    assert it["load"] == {"rx_male": 50, "rx_female": 35, "unit": "lb", "per_implement": True}


def test_calories_split_by_sex():
    it = item("15/12 Calorie Echo Bike")
    assert (it["exercise_id"], it["calories"], it["measure"]) == ("echo-bike", 15, "calories")
    assert it["male_female"] == {"field": "calories", "male": 15, "female": 12}


def test_distance_keeps_the_stated_unit():
    it = item("500/400m Row")
    assert (it["exercise_id"], it["distance_m"], it["distance_stated"]) == ("row", 500, {"value": 500, "unit": "m"})
    assert it["male_female"]["female"] == 400
    it = item("1 Mile Run")
    assert (it["exercise_id"], it["distance_m"]) == ("run", 1609.3)


def test_alternative_in_brackets_with_its_own_distance():
    it = item("10 Wall-Walks (Or 100ft HSW on Turf)")
    assert (it["exercise_id"], it["reps"]) == ("wall-walk", 10)
    [alt] = it["alternatives"]
    assert alt["exercise_id"] == "handstand-walk"
    assert alt["distance_stated"] == {"value": 100, "unit": "ft"}


def test_alternative_without_amount_takes_the_main_amount():
    it = item("15/12 Calorie Bike Erg or Ski")
    assert it["exercise_id"] == "bike-erg"
    [alt] = it["alternatives"]
    assert (alt["exercise_id"], alt["calories"]) == ("ski-erg", 15)
    it = item("5 Bar Muscle-Ups (or Burpee Pull Ups)")
    assert [a["exercise_id"] for a in it["alternatives"]] == ["burpee-pull-up"]


def test_box_numbers_are_height_and_wall_ball_numbers_are_load():
    it = item("20 Box Jump Overs (24/20)")
    assert it["height_in"] == {"male": 24, "female": 20} and "load" not in it
    it = item("50 Wallballs (20/14)")
    assert it["load"] == {"rx_male": 20, "rx_female": 14, "unit": "lb"} and "per_side" not in it
    assert item("10 Power Cleans (95/65)")["load"] == {"rx_male": 95, "rx_female": 65, "unit": "lb"}


def test_per_side_forms():
    assert item("12/Side Single-Arm DB Rows")["per_side"] is True
    assert item("5L/5R Single Arm DB Rows")["reps"] == 5
    assert item("10/10 Single Arm DB Rows")["per_side"] is True


def test_time_and_ranges_and_percent():
    it = item(":20 Handstand Hold")
    assert (it["exercise_id"], it["duration_s"], it["measure"]) == ("handstand-hold", 20, "time")
    assert item("8–10 Strict Pull-Ups")["reps_range"] == [8, 10]
    assert item("21-15-9 Wallballs")["reps_scheme"] == "21-15-9"
    assert item("3 Squat Cleans @ 75%")["load"] == {"percent": 75}


def test_modifiers_from_the_name():
    it = item("10 Alternating Step Ups")
    assert (it["exercise_id"], it["modifiers"]) == ("box-step-up", ["alternating"])


def test_complex_with_plus_is_several_items_in_one_group():
    items = parse("1 Power Clean + 1 Hang Clean + 1 Jerk")["blocks"][0]["items"]
    assert [i["exercise_id"] for i in items] == ["power-clean", "hang-clean", "jerk"]
    assert len({i["complex_group"] for i in items}) == 1


def test_unknown_name_stays_unresolved():
    it = item("12 Flying Wombat Presses")
    assert it["exercise_id"] is None and it["unresolved"] is True
    assert it["name_source"] == "Flying Wombat Presses"


# --- Formats --------------------------------------------------------------------

@pytest.mark.parametrize("line, expected", [
    ("For Time:", {"type": "for_time"}),
    ("5 Rounds For Time:", {"type": "for_time", "rounds": 5}),
    ("AMRAP 15", {"type": "amrap", "duration_s": 900}),
    ("As Many Rounds As Possible in 20 Minutes:", {"type": "amrap", "duration_s": 1200}),
    ("EMOM 12", {"type": "emom", "duration_s": 720, "interval_s": 60, "rounds": 12}),
    ("Every 2:00 x 6 Sets:", {"type": "emom", "interval_s": 120, "rounds": 6, "duration_s": 720}),
    ("In Teams of 2, For Time:", {"type": "for_time", "team_size": 2}),
    (":45 on/:15 off x 2 Sets:", {"type": "intervals", "work_s": 45, "rest_s": 15, "rounds": 2, "duration_s": 120}),
    ("3 Sets (not for time):", {"type": "rounds_for_quality", "sets": 3}),
    ("21-15-9", {"reps_scheme": "21-15-9"}),
    ("3 Sets (10:00 Max)", {"type": "not_timed", "sets": 3, "time_cap_s": 600}),
])
def test_format_lines(line, expected):
    fmt, rest = bss.extract_format(line)
    assert {k: v for k, v in fmt.items()} == expected
    assert bss.leftover_is_empty(rest)


def test_running_clock_gives_a_duration():
    fmt, _ = bss.extract_format("On a 30:00 running clock")
    assert fmt["duration_s"] == 1800


def test_estimate_rule_order():
    assert bss.estimate_minutes({"duration_s": 900, "target_time_s": [600, 720], "time_cap_s": 1200}) == (15.0, "duration")
    assert bss.estimate_minutes({"duration_s": None, "target_time_s": [720, 900], "time_cap_s": 1320}) == (13.5, "target_time")
    assert bss.estimate_minutes({"duration_s": None, "target_time_s": [None, 720], "time_cap_s": None}) == (12.0, "target_time")
    assert bss.estimate_minutes({"duration_s": None, "target_time_s": None, "time_cap_s": 1320}) == (22.0, "time_cap")
    assert bss.estimate_minutes({"duration_s": None, "target_time_s": None, "time_cap_s": None}) == (None, None)


def test_athlete_notes_pieces():
    notes = ("**Target Time:** 12:00 - 15:00\n**Time Cap:** 22:00\n\n**Stimulus:**\nFast and steady.\n\n"
             "**Scaled Suggestions:**\nUse lighter dumbbells.")
    parsed = bss.parse_athlete_notes(notes)
    assert parsed["target_time_s"] == [720, 900]
    assert parsed["time_cap_s"] == 1320
    assert parsed["stimulus_source"] == "Fast and steady."
    assert parsed["scaling_source"] == "Use lighter dumbbells."
    assert bss.parse_athlete_notes("**Target:** Sub 12:00")["target_time_s"] == [None, 720]
    assert "target_time_s" not in bss.parse_athlete_notes("**Target:** 4+ Rounds")


# --- Whole descriptions ---------------------------------------------------------

def parse(text, title=""):
    return bss.WorkoutParser(RESOLVER).parse(text, title)


def test_description_blocks_items_and_line_accounting():
    text = ("For Time:\n15 Double DB Box Step Overs (50s/35s)\n10 Wall-Walks\n\n\n"
            "*Handstand walk option on the last set only")
    parsed = parse(text)
    assert [line["role"] for line in parsed["lines"]] == ["format", "item", "item", "note"]
    assert [line["text_source"] for line in parsed["lines"]] == bss.description_lines(text)
    [block] = parsed["blocks"]
    assert block["format"]["type"] == "for_time"
    assert [i["exercise_id"] for i in block["items"]] == ["double-dumbbell-box-step-over", "wall-walk"]


def test_then_and_sets_open_a_new_block():
    parsed = parse("10 Empty Barbell Squat Cleans\nThen:\n2 Sets:\n10 Alternating Step Ups\n5 Push Ups\n:20 Handstand Hold")
    first, second = parsed["blocks"]
    assert first["items"][0]["modifiers"] == ["empty barbell"]
    assert second["label_source"] == "Then"
    assert second["format"]["sets"] == 2
    assert [i["exercise_id"] for i in second["items"]] == ["box-step-up", "push-up", "handstand-hold"]


def test_set_specs_for_a_lift():
    parsed = parse("Squat Clean for load:\n #1: 2 reps @ 65%\n #2: 2 reps @ 70%")
    [block] = parsed["blocks"]
    assert block["items"][0]["exercise_id"] == "squat-clean"
    assert block["set_specs"] == [{"set": 1, "reps": 2, "percent": 65}, {"set": 2, "reps": 2, "percent": 70}]
    assert [line["role"] for line in parsed["lines"]] == ["item", "set_spec", "set_spec"]


def test_lettered_parts_take_their_dose_line():
    parsed = parse("A. DB Bench Press\n4×12 (last set AMRAP)\n\nC. Triset — 3 Rounds:\n12 DB Lateral Raises")
    a, c = parsed["blocks"]
    assert (a["label_source"], a["items"][0]["reps_scheme"], a["items"][0]["sets"]) == ("A", "4×12", 4)
    assert c["label_source"] == "C. Triset" and c["format"]["rounds"] == 3
    assert [line["role"] for line in parsed["lines"]] == ["item", "format", "block_label", "item"]


def test_rest_and_unparsed_lines():
    parsed = parse("Rest 2:00\nQwerty zxcv")
    assert [line["role"] for line in parsed["lines"]] == ["rest", "unparsed"]


def test_nameless_amount_takes_the_machine_from_the_title():
    parsed = parse("400m at Moderate\n200m at Easy", title="2k Run Progression Week 1")
    items = parsed["blocks"][0]["items"]
    assert [(i["exercise_id"], i.get("exercise_from_label")) for i in items] == [("run", True), ("run", True)]
    assert items[0]["modifiers"] == ["moderate"]


@pytest.mark.parametrize("title, named", [
    ("Midnight Kiss", True), ("Fran", True), ("MURPH", True),
    ("Warm Up", False), ("Accessory", False), ("Extra Work - Bodybuilding", False), ("Squat Clean 5x2", False),
    ("Back Squat 5x5", False), ("Bodybuilding", False),
])
def test_named_titles(title, named):
    resolver = bss.Resolver({"exercises": NAME_LIST["exercises"],
                             "names": {**NAME_LIST["names"], "back squat": "squat-clean"}})
    assert bss.is_named(title, resolver) is named


# --- Checks ------------------------------------------------------------------------

def fake_record(description):
    return {"id": "abc", "description": description}


def test_check_finds_a_lost_line():
    record = fake_record("For Time:\n10 Push Ups\n\n*note")
    parsed = parse(record["description"])
    workout = {"id": "abc", "lines": parsed["lines"], "description_source": record["description"], "blocks": []}
    bss.check_output([record], [workout], [], {"exercises": {}, "names": {}})
    workout["lines"] = workout["lines"][:-1]
    with pytest.raises(bss.BuildError, match="line accounting"):
        bss.check_output([record], [workout], [], {"exercises": {}, "names": {}})


def test_check_finds_a_missing_or_doubled_workout():
    record = fake_record("10 Push Ups")
    workout = {"id": "abc", "lines": parse("10 Push Ups")["lines"], "description_source": "10 Push Ups", "blocks": []}
    with pytest.raises(bss.BuildError, match="ids differ"):
        bss.check_output([record], [workout, workout], [], {"exercises": {}, "names": {}})


def test_small_schema_validator():
    schema = {"type": "object", "required": ["a"], "additionalProperties": False,
              "properties": {"a": {"type": "integer", "minimum": 1}, "b": {"enum": ["x", None]}}}
    assert bss.check_schema({"a": 2, "b": None}, schema) == []
    assert bss.check_schema({"a": 0, "c": 1}, schema) != []


def test_names_file_has_no_links_to_other_libraries():
    text = SCRIPT.read_text()
    for other in ("data/exercises.json", "mobility-bundle", "exercise_catalog", "same_as"):
        assert other not in text


# --- Real data (skipped when the raw file or the built files are missing) ---------

needs_raw = pytest.mark.skipif(not RAW.exists(), reason="the raw SugarWOD file is not present")
needs_built = pytest.mark.skipif(not (WORKOUTS.exists() and EXERCISES.exists()), reason="the SugarWOD source has not been built")


@pytest.fixture(scope="module")
def built():
    workouts = json.loads(WORKOUTS.read_text())
    exercises = json.loads(EXERCISES.read_text())
    return workouts, exercises, {w["id"]: w for w in workouts["workouts"]}, {e["id"]: e for e in exercises["exercises"]}


@needs_built
def test_real_files_match_the_schema(built):
    workouts, exercises, _, _ = built
    schema = json.loads(SCHEMA.read_text())
    validator = Draft202012Validator(schema)
    errors = [f"{'/'.join(str(p) for p in e.absolute_path)}: {e.message}" for e in validator.iter_errors(workouts)]
    assert errors[:5] == []
    exercises_schema = {**schema["$defs"]["exercises_file"], "$defs": schema["$defs"]}
    errors = [e.message for e in Draft202012Validator(exercises_schema).iter_errors(exercises)]
    assert errors[:5] == []


@needs_raw
@needs_built
def test_real_build_is_complete_and_deterministic(tmp_path, built):
    workouts, _, by_id, _ = built
    raw = json.loads(RAW.read_text())
    raw_ids = [r["id"] for w in raw["weeks"] for r in w["response"]["data"]]
    assert sorted(raw_ids) == sorted(by_id)
    bss.build(RAW, tmp_path, NAMES, SCHEMA)
    for name in ("workouts.json", "exercises.json", "report.txt"):
        assert (tmp_path / name).read_bytes() == (SOURCE / name).read_bytes(), f"{name} is not up to date or not deterministic"


@needs_built
def test_real_targets(built):
    workouts, _, _, _ = built
    counts = workouts["source"]["counts"]
    assert counts["items_resolved"] / counts["items"] >= 0.97
    assert counts["lines_by_role"]["unparsed"] / counts["lines"] <= 0.03


@needs_built
def test_spot_midnight_kiss(built):
    _, _, by_id, exercises = built
    w = by_id["SoA6suORmn"]
    assert (w["title"], w["kind"], w["named"]) == ("Midnight Kiss", "conditioning", True)
    assert w["format"]["type"] == "for_time"
    assert w["format"]["time_cap_s"] == 1320
    assert w["format"]["target_time_s"] == [720, 900]
    items = [i for b in w["blocks"] for i in b["items"]]
    assert len(items) == 6
    first, last = items[0], items[-1]
    assert first["name_source"] == "Double DB Box Step Overs" and first["reps"] == 15
    assert exercises[first["exercise_id"]]["name"] == "Double Dumbbell Box Step Over"
    assert (first["load"]["rx_male"], first["load"]["rx_female"], first["load"]["unit"]) == (50, 35, "lb")
    assert last["exercise_id"] == "wall-walk" and last["reps"] == 10
    [alt] = last["alternatives"]
    assert alt["exercise_id"] == "handstand-walk"
    assert alt["distance_stated"] == {"value": 100, "unit": "ft"}
    note = [line for line in w["lines"] if line["text_source"].startswith("*")]
    assert [line["role"] for line in note] == ["note"]


@needs_built
def test_spot_warm_up(built):
    _, _, by_id, _ = built
    w = by_id["olFsNIgpJ2"]
    assert (w["kind"], w["named"]) == ("warm_up", False)
    items = [i for b in w["blocks"] for i in b["items"]]
    clean = next(i for i in items if i["exercise_id"] == "squat-clean")
    assert clean["reps"] == 10 and "empty barbell" in clean["modifiers"]
    block = next(b for b in w["blocks"] if b.get("sets") == 2)
    by_exercise = {i["exercise_id"]: i for i in block["items"]}
    step_up = next(i for e, i in by_exercise.items() if "step-up" in e)
    assert "alternating" in step_up["modifiers"]
    assert "push-up" in by_exercise
    assert by_exercise["handstand-hold"]["duration_s"] == 20


@needs_built
def test_spot_squat_clean_lift(built):
    _, _, by_id, _ = built
    w = by_id["rOlkoT136E"]
    assert w["kind"] == "strength"
    assert len(w["set_specs"]) == 5
    assert {k: w["set_specs"][0][k] for k in ("set", "reps", "percent")} == {"set": 1, "reps": 2, "percent": 65}
    assert [i["exercise_id"] for b in w["blocks"] for i in b["items"]] == ["squat-clean"]


@needs_built
def test_spot_bodybuilding(built):
    _, _, by_id, _ = built
    w = by_id["PzgA6AhYKR"]
    assert [b["label_source"][0] for b in w["blocks"]] == ["A", "B", "C"]
    bench = w["blocks"][0]["items"][0]
    assert bench["exercise_id"] == "dumbbell-bench-press"
    assert bench["reps_scheme"] == "4×12"
    third = w["blocks"][2]
    assert third["rounds"] == 3 and len(third["items"]) == 3


@needs_built
def test_spot_double_dumbbell_box_step_over_is_its_own_exercise(built):
    _, _, _, exercises = built
    assert "double-dumbbell-box-step-over" in exercises
    assert "box-step-over" in exercises
    assert exercises["double-dumbbell-box-step-over"]["category"] == "dumbbell"
    assert exercises["box-step-over"]["category"] == "bodyweight"


@needs_built
def test_exercises_stand_alone(built):
    workouts, exercises, _, by_exercise = built
    assert exercises["id_namespace"] == "sugarwod-catalyst"
    for exercise in exercises["exercises"]:
        assert "same_as" not in exercise
        assert exercise["use_count"] >= 1
    used = {i["exercise_id"] for w in workouts["workouts"] for b in w["blocks"] for i in b["items"] if i["exercise_id"]}
    assert used <= set(by_exercise)


# --- Round 2: patterns from the independent review --------------------------------
# A second small name list with the exercises these cases need.
NAME_LIST_2 = json.loads(json.dumps(NAME_LIST))
for _id, _meta in {
    "back-squat": ex("Back Squat", "barbell", ["barbell"]),
    "box-squat": ex("Box Squat", "barbell", ["barbell", "box"]),
    "bulgarian-split-squat": ex("Bulgarian Split Squat", "bodyweight", ["bench"], True),
    "ring-tricep-extension": ex("Ring Tricep Extension", "gymnastics", ["rings"]),
    "zottman-curl": ex("Zottman Curl", "dumbbell", ["dumbbell"]),
    "weighted-strict-chin-up": ex("Weighted Strict Chin Up", "gymnastics"),
    "incline-barbell-bench-press": ex("Incline Barbell Bench Press", "barbell", ["barbell", "bench"]),
    "power-snatch": ex("Power Snatch", "barbell", ["barbell"]),
    "snatch": ex("Snatch", "barbell", ["barbell"]),
    "hang-clean": ex("Hang Clean", "barbell", ["barbell"]),
    "sled-push": ex("Sled Push", "sandbag_sled_carry", ["sled"]),
    "copenhagen-plank": ex("Copenhagen Plank", "core", ["bench"], True),
    "single-arm-kettlebell-deadlift": ex("Single Arm Kettlebell Deadlift", "kettlebell", ["kettlebell"], True),
    "devil-press": ex("Devil Press", "dumbbell", ["dumbbell"]),
    "single-arm-devil-press": ex("Single Arm Devil Press", "dumbbell", ["dumbbell"], True),
    "single-under": ex("Single Under", "monostructural", ["jump rope"]),
    "double-under": ex("Double Under", "monostructural", ["jump rope"]),
    "dead-hang": ex("Dead Hang", "gymnastics"),
    "thruster": ex("Thruster", "barbell", ["barbell"]),
    "pull-up": ex("Pull Up", "gymnastics"),
    "dumbbell-snatch": ex("Dumbbell Snatch", "dumbbell", ["dumbbell"], True),
    "overhead-squat": ex("Overhead Squat", "barbell", ["barbell"]),
    "front-squat": ex("Front Squat", "barbell", ["barbell"]),
    "clean": ex("Clean", "barbell", ["barbell"]),
}.items():
    NAME_LIST_2["exercises"][_id] = _meta
    NAME_LIST_2["names"][bss.normalise_name(_meta["name"])[0]] = _id
NAME_LIST_2["names"].update({"incline bench press": "incline-barbell-bench-press", "dumbbell devil press": "devil-press", "rack jerk": "jerk", "skull crusher": "ring-tricep-extension", "dead hang": "dead-hang",
                             "single arm kettlebell deadlift": "single-arm-kettlebell-deadlift"})
NAME_LIST_2["modifier_variants"] = {"alternating": {"devil-press": "single-arm-devil-press"}}
RESOLVER_2 = bss.Resolver(NAME_LIST_2)


def parse2(text, title=""):
    return bss.WorkoutParser(RESOLVER_2).parse(text, title)


def items_of(parsed):
    return [i for b in parsed["blocks"] for i in b["items"]]


def roles_of(parsed):
    return [line["role"] for line in parsed["lines"]]


# A. Dose lines attach to the exercise above, below or in the title.
def test_dose_sentence_goes_on_the_title_exercise():
    parser = bss.WorkoutParser(RESOLVER_2)
    parsed = parser.parse("5 Sets of 4 Reps @ 80% of 1RM\n6th Set = Max Reps @ Same Weight", "Back Squat 5x4")
    bss.add_title_item(parsed, parser, "Back Squat 5x4")
    [item] = items_of(parsed)
    assert (item["exercise_id"], item["sets"], item["reps"], item["load"]["percent"], item["from_title"]) == ("back-squat", 5, 4, 80, True)


def test_dose_sentence_with_pause_goes_on_the_item_above():
    parsed = parse2("Box Squats:\n6 sets of 4 reps at 85% of 1-rep max (4 seconds pause on the box)")
    [item] = items_of(parsed)
    assert (item["sets"], item["reps"], item["load"]["percent"]) == (6, 4, 85)
    assert roles_of(parsed) == ["item", "format"]


def test_dose_line_with_reps_range_after_a_lettered_part():
    parsed = parse2("C. Ring Tricep Extensions\n3×12–15")
    [item] = items_of(parsed)
    assert (item["exercise_id"], item["sets"], item["reps_range"]) == ("ring-tricep-extension", 3, [12, 15])


def test_dose_line_with_time_range():
    parsed = parse2("C. Hollow Body Hold\n4 x :30–:45", )
    [item] = items_of(parsed)
    assert item["duration_s_range"] == [30, 45] and item["sets"] == 4


def test_x_suffix_gives_reps_and_not_rounds():
    parsed = parse2("Superset A – 4 Sets:\nWeighted Chin-Ups x6–8\nZottman Curl x10")
    first, second = items_of(parsed)
    assert first["reps_range"] == [6, 8] and second["reps"] == 10
    assert parsed["blocks"][0]["format"]["sets"] == 4 and "rounds" not in parsed["blocks"][0]["format"]


def test_numbered_lines_keep_their_reps():
    parsed = parse2("4 Supersets\n1. 10-15 Incline Bench Press")
    [item] = items_of(parsed)
    assert (item["exercise_id"], item["reps_range"], item["name_source"]) == ("incline-barbell-bench-press", [10, 15], "Incline Bench Press")


def test_set_lines_with_percent_only_and_rep_lists():
    parsed = parse2("Front Squat x 5 Reps\nSet 1: 70%\nSets 4 and 5: 77+%")
    assert roles_of(parsed) == ["item", "set_spec", "set_spec"]
    assert [s["set"] for s in parsed["blocks"][0]["set_specs"]] == [1, 4, 5]
    parsed = parse2("Back Rack Lunges for load:\n#1: 10 reps (5+5)")
    assert roles_of(parsed)[1] == "set_spec"


def test_heavy_and_rep_max_lines():
    assert bss.parse_dose_line("Heavy 3") == {"dose_source": "Heavy 3", "reps": 3, "modifiers": ["heavy"]}
    assert bss.parse_dose_line("5 Rep Max")["rep_max"] == 5
    assert bss.parse_dose_line("Work to a Heavy Double")["reps"] == 2
    item = bss.parse_item_text("Find a 1RM Snatch", RESOLVER_2)[0]
    assert (item["exercise_id"], item["rep_max"]) == ("snatch", 1)
    item = bss.parse_item_text("Back Squat 5RM", RESOLVER_2)[0]
    assert (item["exercise_id"], item["rep_max"]) == ("back-squat", 5)


def test_tempo_and_load_lines_qualify_the_item_above():
    parsed = parse2("A. Tempo Strict Pull-Ups\n5 x 5\n2 sec up / 2 sec down\nThrusters\n(135/95)")
    first, second = items_of(parsed)
    assert "2 sec up / 2 sec down" in first["modifiers"]
    assert second["load"] == {"rx_male": 135, "rx_female": 95, "unit": "lb"}
    assert roles_of(parsed) == ["item", "format", "format", "item", "format"]


def test_implement_position_line_is_not_an_exercise():
    parser = bss.WorkoutParser(RESOLVER_2)
    parsed = parser.parse("6 Sets of 8 Reps (4/4)\n- Db's in Farmer Position", "Bulgarian Split Squats")
    bss.add_title_item(parsed, parser, "Bulgarian Split Squats")
    [item] = items_of(parsed)
    assert (item["exercise_id"], item["reps"], item["per_side"]) == ("bulgarian-split-squat", 4, True)


# B. Lost items in notes and unparsed lines.
def test_footnote_with_amount_is_an_item():
    parsed = parse2("5 Rounds:\n10 Thrusters\n*200m Run after each round")
    last = items_of(parsed)[-1]
    assert (last["exercise_id"], last["distance_m"], last["footnote"]) == ("run", 200, True)


def test_whole_line_exercise_name_is_an_item_but_prose_stays_a_note():
    parsed = parse2("Rack Jerk\nScore = total reps\nKeep the bar close to your body at all times.")
    assert roles_of(parsed) == ["item", "note", "note"]


# C. No invented items.
def test_year_heading_and_1x_are_not_items():
    parsed = parse2("2025 In-House Event 1\nFor Time:\n800m Run\n1x\n10 Push Ups")
    assert [i["exercise_id"] for i in items_of(parsed)] == ["run", "push-up"]
    assert roles_of(parsed)[3] == "format"


def test_format_lines_are_not_items():
    for line in ("In a Total of 35 Minutes:", "14 Minute Ascending AMRAP:"):
        fmt, rest = bss.extract_format(line)
        assert fmt.get("duration_s") and bss.leftover_is_empty(rest)


def test_slash_is_not_or_for_sides_directions_and_loads():
    item = bss.parse_item_text("10 Single Arm KB Deadlift R/L", RESOLVER_2)[0]
    assert item["exercise_id"] == "single-arm-kettlebell-deadlift" and item["per_side"] is True
    item = bss.parse_item_text("150ft Sled Push (+90/+45lb)", RESOLVER_2)[0]
    assert item["load"] == {"rx_male": 90, "rx_female": 45, "unit": "lb"} and "alternatives" not in item
    assert bss.split_alternatives("Plank-Ups with Toes/Shins on the Med Ball", RESOLVER_2) == ["Plank-Ups with Toes/Shins on the Med Ball"]
    assert bss.split_alternatives("Overhead Squats/Front Squats", RESOLVER_2) == ["Overhead Squats", "Front Squats"]


def test_positions_of_a_lift_are_not_dead_hang():
    parsed = parse2("2 Position Power Clean\n(High Hang + Hang)")
    [item] = items_of(parsed)
    assert item["exercise_id"] == "power-clean" and "High Hang + Hang" in item["details_source"]


def test_lifting_singles_are_not_jump_rope():
    assert bss.parse_dose_line("8 Heavy Singles")["reps"] == 1
    item = bss.parse_item_text("60 Singles", RESOLVER_2)[0]
    assert item["exercise_id"] == "single-under"
    alt = bss.parse_item_text("30 Double Unders (or 60 Singles)", RESOLVER_2)[0]["alternatives"][0]
    assert alt["exercise_id"] == "single-under"


def test_each_partner_and_named_side_are_not_per_side():
    item = bss.parse_item_text("1RM Hang Clean for each partner", RESOLVER_2)[0]
    assert "per_side" not in item and "each partner" in item["modifiers"]
    item = bss.parse_item_text(":20 Copenhagen Plank, Right", RESOLVER_2)[0]
    assert "per_side" not in item and "right side" in item["modifiers"]


def test_short_manner_alternative_becomes_a_modifier():
    item = bss.parse_item_text("10 Push Ups (or incline)", RESOLVER_2)[0]
    assert "alternatives" not in item and "or incline" in item["modifiers"]


# D. Format data.
@pytest.mark.parametrize("line, expected", [
    ("5:00 on/2:00 off x 4", {"type": "intervals", "work_s": 300, "rest_s": 120, "rounds": 4, "duration_s": 1680}),
    ("Every :45 x 20", {"type": "emom", "interval_s": 45, "rounds": 20, "duration_s": 900}),
    ("E2MOM14", {"type": "emom", "interval_s": 120, "duration_s": 840, "rounds": 7}),
    ("Time Cap - 45:00", {"time_cap_s": 2700}),
    ("You Go, I Go Style:", {"team_size": 2}),
])
def test_round2_format_lines(line, expected):
    assert bss.extract_format(line)[0] == expected


def test_duration_from_sets_and_on_off_on_separate_lines():
    parsed = parse2("4 Sets:\n5:00 Work/2:00 Rest\n20 Thrusters")
    assert parsed["blocks"][0]["format"]["duration_s"] == 4 * 420


def test_options_are_choices():
    parsed = parse2("Option A (Long)\n30:00 Run\nOption B (Intervals)\n5 Rounds:\n400m Run")
    choices = [(b["label_source"], b.get("choice"), b.get("choice_group")) for b in parsed["blocks"]]
    assert choices == [("Option A", True, 1), ("Option B", True, 1)]


def test_rest_inside_a_set_and_between_sets_are_both_kept():
    parsed = parse2("3 Sets\n2000m Row\nRest 1:00\n500m Row\nRest 2:00 Between Sets")
    block = parsed["blocks"][0]
    assert (block["rest_s"], block["rest_between_s"]) == (60, 120)


def test_team_size_from_partner_words():
    assert bss.team_size_of("Partner 1: 10 Burpees\nPartner 2: Wall Sit") == 2
    assert bss.team_size_of("Teams of 3:\n100 Wallballs") == 3
    assert bss.team_size_of("10 Burpees\n10 Push Ups") is None


def test_sex_loads_reach_the_items():
    parsed = parse2("For time:\n20 alternating dumbbell snatches\n♀ 35-lb (15-kg) dumbbell\n♂ 50-lb (22.5-kg) dumbbell")
    [item] = items_of(parsed)
    assert (item["load"]["rx_male"], item["load"]["rx_female"]) == (50, 35)


# E. Kind and named.
def test_lifting_emom_scored_by_load_is_strength():
    record = {"title": "Clean Complex", "type": "workout", "resultTypeName": "Load", "isBarbellLift": False}
    assert bss.decide_kind(record, False, "emom", 0, 2, lift_share=1.0) == "strength"
    assert bss.decide_kind(record, False, "emom", 0, 2, lift_share=0.0) == "conditioning"


@pytest.mark.parametrize("title, named", [
    ("800m Run Progression - Week 5", False), ("5K Run Progression Test Day Week 3", False),
    ("Aerobic Capacity (2k Ski Program Week 3)", False), ("5RM Hang Clean", False),
    ("Open 25.2", True), ('"The Lift"', True), ("Midnight Kiss", True),
])
def test_round2_named_titles(title, named):
    assert bss.is_named(title, RESOLVER_2) is named


# F. Exercise list.
def test_alternating_devil_press_is_single_arm():
    item = bss.parse_item_text("20 Alternating DB Devils Press", RESOLVER_2)[0]
    assert item["exercise_id"] == "single-arm-devil-press"


@needs_built
def test_real_name_list_has_the_review_fixes():
    names = json.loads(NAMES.read_text())
    ids, keys = names["exercises"], names["names"]
    for gone in ("high-hang", "mid-hang", "position-snatch", "regular-squat", "dumbbell-in-farmer-position",
                 "plank-up-toe", "push-jerk-and-split-jerk", "push-press-and-push-jerk", "muscle-up-and-ring-dip",
                 "lunge-lunge-air-squat", "dumbbell-seated-overhead-press", "leg-extension", "dip"):
        assert gone not in ids
    assert "hang" not in keys and "single" not in keys
    assert keys["jumping air squat"] == "jump-squat"
    assert keys["traditional deadlift"] == "deadlift"
    assert names["modifier_variants"]["alternating"]["devil-press"] == "single-arm-devil-press"
    assert ids["box-step-over"]["unilateral"] is True


# Real parts named in the review (skipped when not built).
@needs_built
@pytest.mark.parametrize("workout_id, check", [
    ("EdiKFn414i", lambda w, i: i[0]["exercise_id"] == "back-squat" and i[0]["sets"] == 5 and i[0]["reps"] == 4),
    ("qGkLvHakkJ", lambda w, i: i[-1]["exercise_id"] == "ring-tricep-extension" and i[-1]["reps_range"] == [12, 15]),
    ("SAeBaIvAB1", lambda w, i: [x.get("reps") for x in i[1:]] == [10, 12, 10, 12, 12]),
    ("43SBwXyaxI", lambda w, i: i[0]["reps_range"] == [10, 15] and len(i) == 6),
    ("5BgAjp4H45", lambda w, i: i[-1]["reps_range"] == [5, 7] and "distance_m" not in i[-1]),
    ("oMphSjkuDX", lambda w, i: i[0]["exercise_id"] == "clean" and i[0]["from_note"] is True),
    ("Xm6S4jse2W", lambda w, i: w["format"]["type"] == "emom" and w["format"]["duration_s"] == 840),
    ("wfeipwbCIy", lambda w, i: w["kind"] == "strength" and [x["exercise_id"] for x in i] == ["power-clean"]),
    ("nSSTCsQjGF", lambda w, i: [b.get("choice_group") for b in w["blocks"]][:3] == [1, 1, 1]),
    ("JjwKoy27Fo", lambda w, i: w["format"]["team_size"] == 2 and w["format"]["time_cap_s"] == 2700),
    ("FKUrmZLGRj", lambda w, i: w["format"]["duration_s"] == 1680 and w["estimated_minutes"] == 28.0),
    ("YVb6FPHErj", lambda w, i: w["format"]["duration_s"] == 900),
    ("aUb2OeGUfp", lambda w, i: not any(x.get("per_side") for x in i)),
    ("aGTXu9DwIU", lambda w, i: w["blocks"][0]["rest_s"] == 60 and w["blocks"][0]["rest_between_s"] == 120),
    ("apJpKGhBiJ", lambda w, i: w["named"] and w["format"]["time_cap_s"] == 720
                                and [x["load"]["rx_male"] for x in i if x["exercise_id"] == "thruster"] == [95, 115, 135]),
    ("kwXpcHZNws", lambda w, i: w["named"] is False),
    ("to9GAjhYuz", lambda w, i: "per_side" not in i[0] and not any(x.get("reps") == 2025 for x in i)),
    # The footnote '**42/37 Calorie Bike Erg' is now the option of the item marked '**'.
    ("sx8fJOGV4D", lambda w, i: any(a.get("footnote") and a.get("calories") == 42 for x in i for a in x.get("alternatives", []))),
])
def test_review_cases(built, workout_id, check):
    _, _, by_id, _ = built
    w = by_id[workout_id]
    assert check(w, [x for b in w["blocks"] for x in b["items"]])


# --- Round 3: the second review's patterns, the trust flag and the alias check -------

REAL_RESOLVER = bss.Resolver(json.loads(NAMES.read_text())) if NAMES.exists() else RESOLVER


def parse_real(text, title=""):
    parser = bss.WorkoutParser(REAL_RESOLVER)
    out = parser.parse(text, title)
    bss.add_title_item(out, parser, title)
    return out


def real_items(out):
    return [x for b in out["blocks"] for x in b["items"]]


@pytest.mark.parametrize("line, expected", [
    ("1:00 on/1:00 off Until 75 Reps are Complete:", {"type": "intervals", "work_s": 60, "rest_s": 60, "until_reps": 75}),
    ("As Far As Possible In 40 Minutes:", {"type": "max_effort", "duration_s": 2400}),
    ("3x 1:00/Station", {"rounds": 3, "station_s": 60, "type": "not_timed"}),
    ("40:00 Continuous", {"duration_s": 2400}),
    ("5:00 Running Clock", {"duration_s": 300}),
    ("In 16:00", {"duration_s": 960}),
    ("2-3 Sets:", {"sets_range": [2, 3], "type": "not_timed"}),
    ("For Max Meters on Rower in 40:00", {"type": "max_effort", "duration_s": 2400}),
    ("As Many Rounds and Calories as Possible in 35 Minutes:", {"type": "amrap", "duration_s": 2100}),
])
def test_round3_structure_phrases(line, expected):
    fmt, rest = bss.extract_format(line)
    assert fmt == expected
    assert bss.leftover_is_empty(rest)


def test_round3_rounds_line_with_a_bracket_note_sets_the_block():
    # E4U5NSCMwO: '5 Rounds (Split as you like):' in the middle of the part
    out = parse_real("For Time:\n100/80 Calorie Row\nThen\n5 Rounds (Split as you like):\n40 Wallballs (20/14)\n400m Run")
    assert [line["role"] for line in out["lines"]][3] == "format"
    assert out["blocks"][1]["format"]["rounds"] == 5
    assert [i["exercise_id"] for i in out["blocks"][1]["items"]] == ["wall-ball", "run"]


def test_round3_repeat_lines():
    # pQKM0WcCPL: '30:00 Easy:' heads the pieces and 'Repeat 2x' doubles them; mdenL6IxER: 'Repeat' after rounds
    out = parse_real("30:00 Easy:\n5:00 Row\n5:00 Run\nRepeat 2x")
    assert out["blocks"][0]["format"]["rounds"] == 2 and out["blocks"][0]["format"]["duration_s"] == 1800
    assert all(i["exercise_id"] for i in real_items(out))
    out = parse_real("3 Rounds For Time:\n75 Double Unders\n25 GHD\nRest 5:00\nRepeat")
    assert out["blocks"][0]["format"]["rounds"] == 3 and out["blocks"][0]["format"]["repeat"] == 2
    assert out["lines"][-1]["role"] == "format"


def test_round3_item_lines_with_prose_in_brackets_and_labels():
    out = parse_real("4 Sets:\n12 Dumbbell Arnold Rows (elbow out, wide grip row)")
    assert real_items(out)[0]["exercise_id"] == "dumbbell-arnold-row" and real_items(out)[0]["reps"] == 12
    out = parse_real("3 Sets: Ring Row Hold (:25 sec)")
    assert real_items(out)[0]["exercise_id"] == "ring-row-hold" and real_items(out)[0]["duration_s"] == 25
    out = parse_real("Accumulate 10 Rope Climbs")
    assert real_items(out)[0]["exercise_id"] == "rope-climb" and real_items(out)[0]["reps"] == 10


def test_round3_amounts_in_mixed_brackets():
    one = bss.parse_one_item("20 Single Arm DB Hang Clean and Jerk (10/10-50/35)", REAL_RESOLVER)
    assert one["reps"] == 10 and one["per_side"] and one["load"]["rx_male"] == 50
    one = bss.parse_one_item("Single Arm Devils Press (50/35, alt arms)", REAL_RESOLVER)
    assert one["load"]["rx_female"] == 35 and "alternating" in one["modifiers"]
    one = bss.parse_one_item("10 DB Box Step Overs (50/35x1)", REAL_RESOLVER)
    assert one["load"]["implements"] == 1
    one = bss.parse_one_item("12 Dumbbell Hang Clean and Jerks (6/6)", REAL_RESOLVER)
    assert one["reps"] == 6 and one["per_side"]  # 12 in total
    one = bss.parse_one_item("10 KB Snatches (mod - 5/5)", REAL_RESOLVER)
    assert one["reps"] == 10 and "per_side" not in one  # the bracket is another version
    one = bss.parse_one_item('24" box jump, 30 reps', REAL_RESOLVER)
    assert one["reps"] == 30 and one["height_in"]["male"] == 24
    one = bss.parse_one_item("10 Inch Worms", REAL_RESOLVER)
    assert one["reps"] == 10 and "height_in" not in one


def test_round3_one_set_line_for_all_sets_and_rep_max_percent():
    out = parse_real("5 Sets:\n5 Reps at 80% of 1RM", "Bench Press 5x5")
    item = real_items(out)[0]
    assert (item["reps"], item["sets"], item["load"]["percent"]) == (5, 5, 80)
    assert len(out["blocks"][0]["set_specs"]) == 5
    out = parse_real("5 Sets of 5 Reps\n@ 85-87% of Week 1's 5RM", "Back Squat")
    load = real_items(out)[0]["load"]
    assert (load["percent"], load["percent_max"], load["percent_of_rm"]) == (85, 87, 5)


def test_round3_share_of_max_reps_is_not_a_load():
    one = bss.parse_one_item("1 Unbroken of Wall Walks at 35% of week 1 max effort number", REAL_RESOLVER)
    assert one["sets"] == 1 and one["percent_of_max_reps"] == 35 and "load" not in one
    one = bss.parse_one_item("50% of Max Ring Muscle Ups", REAL_RESOLVER)
    assert one["exercise_id"] == "ring-muscle-up" and one["percent_of_max_reps"] == 50


def test_round3_effort_lines_take_the_one_machine_of_the_part():
    out = parse_real("Rowing\n5 Rounds:\n250m Sprint\n1:00 Easy")
    assert {i["exercise_id"] for i in real_items(out)} == {"row"}
    # A rep line is not an effort line: it does not take the machine
    out = parse_real("10 Rounds:\n500m Row\n10 Empty Bar")
    assert real_items(out)[1]["exercise_id"] is None


def test_round3_footnote_option_becomes_an_alternative():
    out = parse_real("AMRAP 12\n9 Devils Press (50's/35's)\n15/12 Calorie Echo Bike*\n*21/18 Calorie Bike Erg if all Echos are taken")
    bike = real_items(out)[-1]
    assert bike["exercise_id"] == "echo-bike"
    assert bike["alternatives"][0]["exercise_id"] == "bike-erg" and bike["alternatives"][0]["calories"] == 21
    assert bike["alternatives"][0]["footnote"]


def test_round3_clean_and_jerk_is_one_movement_and_complex_is_grouped():
    items = bss.parse_item_text("8 Alt. Single Arm Heavy Dumbbell Clean and Jerk", REAL_RESOLVER)
    assert [i["exercise_id"] for i in items] == ["single-arm-dumbbell-clean-and-jerk"]
    items = bss.parse_item_text("60 DB Hang Clean + Jerks (50/35)", REAL_RESOLVER)
    assert [i["exercise_id"] for i in items] == ["dumbbell-hang-clean-and-jerk"]
    out = parse_real("Every :90 x 6 Sets:\nComplex\n1 High Hang Squat Clean\n1 Hang Squat Clean\n1 Squat Clean")
    assert len({i.get("complex_group") for i in real_items(out)}) == 1 and real_items(out)[0].get("complex_group")


def test_round3_side_slash_only_at_the_end_of_the_name():
    one = bss.parse_one_item("6 Strict TTB/Leg Raises", REAL_RESOLVER)
    assert "per_side" not in one
    one = bss.parse_one_item("DB Front Rack Lunges/Leg", REAL_RESOLVER)
    assert one["per_side"]


def test_round3_odd_amount_shapes():
    one = bss.parse_one_item("3x1:00 Plank/side", REAL_RESOLVER)
    assert (one["sets"], one["duration_s"], one["per_side"]) == (3, 60, True)
    one = bss.parse_one_item("50|40 Calories Assault Bike", REAL_RESOLVER)
    assert one["male_female"]["female"] == 40
    one = bss.parse_one_item("9/15/21 Thrusters (115/80)", REAL_RESOLVER)
    assert one["reps_scheme"] == "9-15-21"
    one = bss.parse_one_item("4 x :10-:15 Freestanding Handstand Hold Attempt", REAL_RESOLVER)
    assert one["duration_s_range"] == [10, 15] and one["name_source"].startswith("Freestanding")


def test_round3_estimate_is_never_above_the_cap_and_per_round_caps_are_not_caps():
    assert bss.estimate_minutes({"duration_s": 1500, "time_cap_s": 1200}) == (20.0, "time_cap")
    assert bss.parse_cap_value("4:45/round") is None
    fmt = bss.workout_format({"blocks": [], "set_specs": [], "formats": []}, {}, "For Time:\nTarget Time: 24:00–30:00")
    assert fmt["target_time_s"] == [1440, 1800]


def fake_workout(lines, blocks, kind="conditioning", title="Test"):
    return {"id": "x", "title": title, "kind": kind, "lines": [{"n": i + 1, "role": r, "text_source": t} for i, (r, t) in enumerate(lines)],
            "format": {"type": "unknown", "time_cap_s": None, "target_time_s": None, "duration_s": None},
            "estimated_minutes": None, "blocks": blocks, "set_specs": []}


@pytest.mark.parametrize("lines, blocks, reason", [
    ([("unparsed", "Lower Body Focus")], [{"items": [{"line": 2, "exercise_id": "row", "name_source": "Row", "calories": 10}]}], "unparsed_line"),
    ([("note", "10 Tempo Romanian Deadlift (5 sec up)")], [{"items": [{"line": 2, "exercise_id": "row", "name_source": "Row", "calories": 10}]}], "note_with_exercise"),
    ([("note", "Every 10:00 x 3 Sets (Score = Total Meters):")], [{"items": [{"line": 2, "exercise_id": "row", "name_source": "Row", "calories": 10}]}], "note_with_structure"),
    ([("item", "Rope Climb")], [], "no_items"),
    ([("item", "x")], [{"items": [{"line": 1, "exercise_id": None, "unresolved": True, "name_source": "Thing", "reps": 3}]}], "unresolved_item"),
    ([("item", "x")], [{"items": [{"line": 1, "exercise_id": "row", "name_source": "Row", "calories": 3},
                                   {"line": 1, "exercise_id": "air-squat", "name_source": "Air Squats"}]}], "item_without_amount"),
    ([("item", "x")], [{"items": [{"line": 1, "exercise_id": "row", "name_source": "Row", "calories": 3, "details_source": ["50/35x1"]}]}], "detail_with_digits"),
    ([("item", "x")], [{"format": {"type": "emom"}, "items": [{"line": 1, "exercise_id": "row", "name_source": "Row", "calories": 3}]}], "timed_without_duration"),
    ([("item", "x")], [{"items": [{"line": 1, "exercise_id": "bench-press", "name_source": "Bench", "sets": 5, "from_title": True}]}], "exercise_from_title"),
    ([("item", "x")], [{"choice": True, "choice_group": 1, "items": [{"line": 1, "exercise_id": "row", "name_source": "Row", "calories": 3}]}], "choice"),
    ([("block_label", "3 Sets: Ring Row Hold (:25 sec)")], [{"label_source": "3 Sets: Ring Row Hold (:25 sec)", "items": []},
                                                            {"items": [{"line": 2, "exercise_id": "row", "name_source": "Row", "calories": 3}]}], "block_without_items"),
    ([("item", "a"), ("rest", "Rest 2 Minutes"), ("item", "b")],
     [{"items": [{"line": 1, "exercise_id": "row", "name_source": "Row", "calories": 3}, {"line": 3, "exercise_id": "row", "name_source": "Row", "calories": 3}]}],
     "rest_inside_sequence"),
    ([("item", "x")], [{"items": [{"line": 1, "exercise_id": "ring-row", "name_source": "Feet Elevated Ring Rows", "distance_m_range": [1.5, 7]}]}], "distance_on_rep_exercise"),
    ([("item", "8 Single Arm Clean and Jerk")], [{"items": [{"line": 1, "exercise_id": "dumbbell-single-arm-clean", "name_source": "Clean", "reps": 8},
                                                             {"line": 1, "exercise_id": "jerk", "name_source": "Jerk", "reps": 8}]}], "shared_amount_split"),
])
def test_parse_check_reasons(lines, blocks, reason):
    check = bss.parse_check(fake_workout(lines, blocks), REAL_RESOLVER, announcement=False)
    assert check["status"] == "review" and reason in check["reasons"]


def test_parse_check_clean_part():
    lines = [("format", "AMRAP 12"), ("item", "9 Devils Press"), ("item", "12 Toes To Bar")]
    blocks = [{"format": {"type": "amrap", "duration_s": 720},
               "items": [{"line": 2, "exercise_id": "devil-press", "name_source": "Devils Press", "reps": 9},
                         {"line": 3, "exercise_id": "toes-to-bar", "name_source": "Toes To Bar", "reps": 12}]}]
    assert bss.parse_check(fake_workout(lines, blocks), REAL_RESOLVER, announcement=False) == {"status": "clean", "reasons": []}


def test_alias_check_finds_a_wrong_fold_and_a_fragment():
    exercises = [{"id": "kettlebell-swing", "name": "Kettlebell Swing", "equipment": ["kettlebell"], "unilateral": False,
                  "aliases": [{"name": "Alternating Kettlebell Swings", "count": 5}, {"name": "of Wall Walks", "count": 1},
                              {"name": "KB Swings", "count": 9}]}]
    found = bss.alias_check(exercises, {"names": {}})
    assert [f[1] for f in found] == ["Alternating Kettlebell Swings", "of Wall Walks"]
    assert bss.alias_check(exercises, {"implied_words": {"kettlebell-swing": ["alternating"]}})[0][1] == "of Wall Walks"


@pytest.mark.parametrize("workout_id, check", [
    ("GCUfb9CGz4", lambda w, i: w["blocks"][0]["format"]["until_reps"] == 75 and w["blocks"][0]["format"]["work_s"] == 60),
    ("E4U5NSCMwO", lambda w, i: w["blocks"][1]["format"]["rounds"] == 5),
    ("FsXMAOHPqr", lambda w, i: w["format"]["duration_s"] == 2400 and w["named"] is False and all(x["exercise_id"] for x in i)),
    ("TW1BcsGygs", lambda w, i: w["format"]["rounds"] == 3 and w["format"]["duration_s"] == 900),
    ("tvPnodv5jW", lambda w, i: any(x["exercise_id"] == "ring-row-hold" and x["duration_s"] == 25 for x in i)),
    ("HUhdhqN54w", lambda w, i: i[0]["exercise_id"] == "toe-elevated-romanian-deadlift" and i[0]["reps"] == 10),
    ("TT6rAvoo0a", lambda w, i: [x["exercise_id"] for x in i][1] == "kettlebell-goblet-front-foot-elevated-split-squat"
     and i[1]["reps_range"] == [8, 10] and i[2].get("reps") == 30),
    ("HIE2bnsQcR", lambda w, i: [x["exercise_id"] for x in i] == ["incline-dumbbell-fly", "dumbbell-arnold-row", "banded-pull-apart"]),
    ("pQKM0WcCPL", lambda w, i: w["blocks"][0]["format"]["rounds"] == 2 and w["estimated_minutes"] == 30),
    ("uWbkSgHGk6", lambda w, i: w["format"]["rounds"] == 3 and w["format"]["duration_s"] == 1800),
    ("hmiC5BWPxJ", lambda w, i: i[0]["exercise_id"] == "row" and i[0]["duration_s"] == 60 and w["blocks"][0]["sets"] == 14),
    ("OuzMsNBOaG", lambda w, i: "jerk" not in [x["exercise_id"] for x in i]),
    ("MxPOxPY3hV", lambda w, i: all(x["exercise_id"] == "wall-walk" for x in i) and len(i) == 3 and "load" not in i[1]),
    ("TNk7WibXv8", lambda w, i: i[0]["exercise_id"] == "rope-climb" and w["kind"] != "other"),
    ("NuxXjEWepR", lambda w, i: i[-1]["alternatives"][0]["exercise_id"] == "bike-erg"),
    ("kEcKAoaAEq", lambda w, i: w["format"]["time_cap_s"] is None),
    ("iebBz1P35C", lambda w, i: w["estimated_minutes"] == 27.0),
    ("xCprVkrEz9", lambda w, i: i[0]["reps"] == 30 and i[0]["height_in"]["male"] == 24),
    ("NytG3Gs3yo", lambda w, i: "per_side" not in i[-1]),
    ("laz1Th5hud", lambda w, i: any(x["exercise_id"] == "wall-sit" for x in i)),
    ("QyCqME5kMg", lambda w, i: i[0]["reps"] == 5 and len(w["set_specs"]) == 5),
    ("LqiGIZvTnd", lambda w, i: i[0]["load"]["percent"] == 85),
    ("wMtZHjnTJi", lambda w, i: len({x.get("complex_group") for x in i}) == 1),
    ("yUDN293A63", lambda w, i: w["blocks"][0]["format"]["sets_range"] == [2, 3]),
    ("aJbwbGiHbA", lambda w, i: i[0]["percent_of_max_reps"] == 50),
    ("mdenL6IxER", lambda w, i: w["blocks"][0]["format"]["repeat"] == 2),
])
def test_round3_review_cases(built, workout_id, check):
    _, _, by_id, _ = built
    w = by_id[workout_id]
    assert check(w, [x for b in w["blocks"] for x in b["items"]])


@needs_built
def test_real_parse_check_and_day_counts(built):
    workouts, exercises, by_id, _ = built
    for w in workouts["workouts"]:
        check = w["parse_check"]
        assert (check["status"] == "clean") == (check["reasons"] == [])
        if check["status"] == "clean":
            assert not any(line["role"] == "unparsed" for line in w["lines"])
            assert all(i.get("exercise_id") for b in w["blocks"] for i in b["items"])
    for day in workouts["days"]:
        assert day["review_count"] == sum(1 for i in day["workout_ids"] if by_id[i]["parse_check"]["status"] == "review")


@needs_built
def test_real_alias_check_is_worked_down(built):
    _, exercises, _, _ = built
    names = json.loads(NAMES.read_text())
    workouts, _, _, _ = built
    assert bss.alias_check(exercises["exercises"], names, bss.generic_pairs_of(workouts["workouts"])) == []


# --- Round 4: block inheritance, estimates, team words, exercise list ---------------

def test_round4_after_n_rounds_is_a_position_not_a_round_count():
    out = parse_real("5 Rounds For Time:\n200m Run\n24 Toes To Bar\nThen\nAfter 5 Rounds, Complete:\n56 Synchro Burpees")
    last = out["blocks"][-1]
    assert last["label_source"].startswith("After 5 Rounds") and not (last["format"] or {}).get("rounds")
    assert real_items(out)[-1]["reps"] == 56


def test_round4_into_after_a_sets_block_continues_the_set():
    out = parse_real("5 Sets:\n5 Deadlifts @70%\ninto\n3 Seated Box Jumps (24/20)")
    assert len([b for b in out["blocks"] if b["items"]]) == 1
    assert out["blocks"][0]["format"]["sets"] == 5 and len(out["blocks"][0]["items"]) == 2
    # 'Then' still opens a new block
    out = parse_real("5 Sets:\n5 Deadlifts\nThen\n3 Box Jumps")
    assert len([b for b in out["blocks"] if b["items"]]) == 2


def test_round4_two_dose_lines_on_one_lift_give_all_sets():
    out = parse_real("Split Jerk:\n- 2 sets x 3 reps @ 75% 1 RM jerk\n- 3 sets x 3 reps @ 80% 1 RM jerk", "Split Jerk 3-3-3-3-3")
    block = out["blocks"][0]
    assert [s["percent"] for s in block["set_specs"]] == [75, 75, 80, 80, 80]
    assert [s["set"] for s in block["set_specs"]] == [1, 2, 3, 4, 5]
    assert block["format"]["sets"] == 5 and real_items(out)[0]["sets"] == 5


def test_round4_sets_of_an_amrap_count_every_set():
    out = parse_real("6 Sets:\nComplete As Many Meters As Possible in 5 Minutes-\n60/48 Cal Bike Erg\nMax Distance Ski In Remaining Time")
    fmt = out["blocks"][0]["format"]
    assert fmt["work_s"] == 300 and fmt["duration_s"] == 1800


@pytest.mark.parametrize("line, expected", [
    ("5:00 Tabata (:20 Work/:10 Rest)", {"type": "tabata", "duration_s": 300}),
    ("10 Sets (1 set every minute on the minute)", {"type": "emom", "sets": 10, "interval_s": 60, "duration_s": 600}),
    ("10 Rounds Each (1:1)", {"rounds_each": 10, "work_rest_ratio": "1:1", "type": "not_timed"}),
    ("6 Sets Each", {"sets_each": 6, "type": "not_timed"}),
])
def test_round4_format_phrases(line, expected):
    fmt, rest = bss.extract_format(line)
    assert {k: v for k, v in fmt.items() if k in expected} == expected


def test_round4_goal_lines_are_targets_unless_per_set():
    assert bss.parse_athlete_notes("**Goal:** Sub 11:30")["target_time_s"] == [None, 690]
    assert "target_time_s" not in bss.parse_athlete_notes("*Goal is to stay sub 1:20/machine")
    parsed = {"blocks": [{"format": {"type": "for_time", "sets": 3}, "items": [], "rest_s": 120}], "set_specs": [], "formats": []}
    fmt = bss.workout_format(parsed, bss.parse_athlete_notes("Goal = 3:00"), "")
    assert fmt["target_time_s"] is None  # 3 sets with rest: the goal is for each set


def test_round4_duration_range_header():
    out = parse_real("30–35 Minutes Easy Effort:\n3:00 Bike Erg\n3:00 Ski")
    assert out["blocks"][0]["format"]["duration_s_range"] == [1800, 2100]
    assert out["blocks"][0]["format"]["duration_s"] == 1950


def test_round4_team_each_and_rotation_rest():
    out = parse_real("Teams of 2\n10 Rounds Each (1:1)\n15/12 Calorie Echo Bike\n12 Pull Ups")
    fmt = out["blocks"][0]["format"]
    assert fmt["rounds_each"] == 10 and fmt["rounds"] == 20 and fmt["work_rest_ratio"] == "1:1"
    out = parse_real("EMOM 35\nMinute 1: 15/12 Calorie Echo Bike\nMinute 2: 5 Wallwalks\nMinute 3: 7 Shuttle Runs\n"
                     "Minute 4: 50 Double Unders + Max Burpees\nMinute 5: Rest")
    assert out["blocks"][0]["rest_slots"] == [{"label_source": "Minute 5", "position": 5}]


def test_round4_review_pile_lines():
    items = bss.parse_item_text("8 Push-Ups:15 Hang", REAL_RESOLVER)
    assert [i["exercise_id"] for i in items] == ["push-up", "dead-hang"] and items[1]["duration_s"] == 15
    assert bss.parse_one_item(":20 Hollow Hold hold after each round", REAL_RESOLVER)["exercise_id"] == "hollow-hold"
    out = parse_real("AMRAP 8\nPartner 1: 10 Calorie Echo Bike\nBoth: 5 Burpees")
    assert real_items(out)[-1]["exercise_id"] == "burpee" and real_items(out)[-1]["label_source"] == "Both"
    one = bss.parse_one_item("500 m Row @ 90% effort", REAL_RESOLVER)
    assert "load" not in one and "90% effort" in one["modifiers"]
    items = bss.parse_item_text("1 Power Snatch + 1 Snatch Balance + 1 Overhead Squat @65-75% 1RM Power Snatch", REAL_RESOLVER)
    assert all(i["load"]["percent"] == 65 for i in items)


@pytest.mark.parametrize("written, exercise_id", [
    ("Plank from Push Up Position", "high-plank"),
    ("Double KB Farmer's Hold", "double-kettlebell-farmer-hold"),
    ("Half Kneeling Bottoms Up Kettlebell Press", "half-kneeling-bottoms-up-kettlebell-press"),
    ("Burpee to Jumping Pull-Up", "burpee-to-jumping-pull-up"),
    ("Dead hands", "dead-hang"),
    ("Erg", "cardio-machine-of-choice"),
    ("Single Dumbbell Strict Press", "single-arm-dumbbell-strict-press"),
    ("Single Dumbbell Hang Snatch", "hang-dumbbell-snatch"),
    ("Plate Hold Walk", "plate-pinch-carry"),
    ("GHD Hamstring Curls", "glute-ham-raise"),
    ("Knees To Chest", "hanging-knee-raise"),
    ("Single Arm Deadlifts", "single-arm-suitcase-deadlift"),
    ("Hammer Curls", "dumbbell-hammer-curl"),
    ("Tricep Extensions", "dumbbell-tricep-extension"),
])
def test_round4_exercise_list(written, exercise_id):
    assert REAL_RESOLVER.resolve(bss.normalise_name(written)[0]) == exercise_id


def test_round4_per_side_dumbbell_row_is_the_single_arm_row_and_bottom_hold_is_a_tempo():
    assert bss.parse_one_item("12/Side Heavy DB Rows", REAL_RESOLVER)["exercise_id"] == "single-arm-dumbbell-row"
    out = parse_real("3 Sets:\n10 Goblet Squats\n1 Second Bottom Hold")
    assert out["lines"][-1]["role"] == "note" and len(real_items(out)) == 1


@pytest.mark.parametrize("workout_id, check", [
    ("ryw3baWBS5", lambda w, i: "rounds" not in w["blocks"][-1]),
    ("yWfhlmAyQR", lambda w, i: len(w["blocks"]) == 1 and w["blocks"][0]["sets"] == 5),
    ("3fie9T3LJH", lambda w, i: [s["percent"] for s in w["set_specs"]] == [75, 75, 80, 80, 80]),
    ("HqrhYTFJdY", lambda w, i: w["estimated_minutes"] == 30),
    ("RSJlN2dQJA", lambda w, i: w["format"]["target_time_s"] == [None, 690]),
    ("wux9Qss09x", lambda w, i: w["estimated_minutes"] == 32.5),
    ("yBFrh3KYRM", lambda w, i: w["blocks"][1]["format"]["duration_s"] == 300),
    ("N77vcJuHes", lambda w, i: w["estimated_minutes"] == 10),
    ("eFyjga4X7h", lambda w, i: w["format"]["rounds"] == 20 and w["blocks"][0]["format"]["rounds_each"] == 10),
    ("LcnRYctG2B", lambda w, i: w["blocks"][0]["format"]["sets_each"] == 6),
])
def test_round4_review_cases(built, workout_id, check):
    _, _, by_id, _ = built
    w = by_id[workout_id]
    assert check(w, [x for b in w["blocks"] for x in b["items"]])


# --- Round 5: the unresolved names -----------------------------------------------------

def test_round5_generic_match_folds_a_variant_into_the_generic_exercise():
    one = bss.parse_one_item("10 Feet Elevated Pike Push Ups", REAL_RESOLVER)
    assert one["exercise_id"] == "pike-push-up" and one["generic_match"] is True
    assert "feet elevated" in one["modifiers"]
    # a plain spelling (class A) is not marked
    assert "generic_match" not in bss.parse_one_item("10 Pike Push Ups", REAL_RESOLVER)


def test_round5_not_exercise_fragment_becomes_a_note_or_unparsed():
    out = parse_real("5 Shuttle Runs\n25ft Down/25ft Back = 1\nRest 1:00 Between Sets - Complete 10 Total Sets")
    assert [line["role"] for line in out["lines"]] == ["item", "note", "rest"]
    assert len(real_items(out)) == 1 and out["blocks"][0]["sets"] == 10
    # 'M/F Teams = 135 Cals' holds a dose that no field takes: the line is unparsed, so the part is review
    out = parse_real("In Teams of 2:\n150/120 Calorie Bike Erg\nM/F Teams = 135 Cals")
    assert out["lines"][-1]["role"] == "unparsed" and "team" not in json.dumps(real_items(out))


def test_round5_per_round_load_line_takes_the_heading_lift():
    out = parse_real("5 Rounds\nSquat Cleans\nRound 1 = 15 Reps at 135/95\nRound 2 = 12 Reps at 155/105")
    rounds = real_items(out)[1:]
    assert [i["exercise_id"] for i in rounds] == ["squat-clean", "squat-clean"]
    assert rounds[0]["reps"] == 15 and rounds[0]["load"]["rx_male"] == 135 and rounds[0]["exercise_from_label"]


def test_round5_empty_name_takes_the_machine_the_part_opens_with():
    out = parse_real("Echo Bike\n2 Sets\n30 seconds @ Moderate Effort\nRest 10 seconds\nCool Down:\nEasy 10:00 Bike Erg")
    effort = real_items(out)[1]
    assert effort["exercise_id"] == "echo-bike" and effort["exercise_from_label"] and effort["duration_s"] == 30


def test_round5_sprint_needs_a_named_machine_or_a_distance():
    out = parse_real("6 Rounds\n0:30 Sprint @ 110+ RPM\n1:30 Easy")
    assert all(i["exercise_id"] is None for i in real_items(out))  # RPM means a bike, but no bike is named
    out = parse_real("Every 4:00 x 5 Sets:\n200m Sprint\n200m Recovery Walk back to start")
    assert [i["exercise_id"] for i in real_items(out)] == ["run", "walk"]  # a sprint is never a walk


def test_round5_review_pile_lines():
    out = parse_real("In 10 Sets, Build to a Heavy Single Front Squat")
    assert real_items(out)[0]["exercise_id"] == "front-squat" and real_items(out)[0]["rep_max"] == 1
    out = parse_real("EMOM 10\nMin 1 - 8-10 Handstand Walk Attempts or 25ft Sets\nMin 2 - 10 Strict Ring Dips")
    first = real_items(out)[0]
    assert first["label_source"] == "Min 1" and first["reps_range"] == [8, 10]
    heavier = bss.parse_one_item("5 Deadlift @ 5% heavier than last week", REAL_RESOLVER)
    assert "load" not in heavier
    assert [i["exercise_id"] for i in bss.parse_item_text("10 KBS (light/moderate)", REAL_RESOLVER)] == ["kettlebell-swing"]


def test_round5_name_list_shapes():
    names = json.loads(NAMES.read_text()) if NAMES.exists() else None
    if names is None:
        pytest.skip("no name list")
    for key, entry in names["generic_names"].items():
        assert entry["exercise"] in names["exercises"], key
        assert bss.normalise_name(key)[0] == key, key
    assert set(names["not_exercise"].values()) <= {"note", "rest", "unparsed", "block_label"}
    assert "" not in names["not_exercise"]


@pytest.mark.parametrize("workout_id, check", [
    ("CcWdnsP35P", lambda w, i: w["parse_check"]["status"] == "review" and w["lines"][-1]["role"] == "unparsed"),
    ("us8aEPSgLu", lambda w, i: "example_after_items" in w["parse_check"]["reasons"]),
    ("fKxeJMeouv", lambda w, i: all(x["exercise_id"] for x in i)),
    ("6KVe37H7t7", lambda w, i: i[0]["exercise_id"] == "run"),
    ("0iMOHpiVhS", lambda w, i: i[0]["exercise_id"] == "dumbbell-strict-press" and i[0]["generic_match"]),
])
def test_round5_review_cases(built, workout_id, check):
    _, _, by_id, _ = built
    w = by_id[workout_id]
    assert check(w, [x for b in w["blocks"] for x in b["items"]])


# --- Round 6: faults that a removed unresolved item used to hide ---------------------------

def test_round6_count_words_and_cash_out_blocks():
    out = parse_real("Five rounds of:\n22 Burpees\nRun 400 meters")
    assert out["blocks"][0]["format"]["rounds"] == 5
    assert bss.extract_format("One to Two sets of:")[0]["sets_range"] == [1, 2]
    assert bss.extract_format("5:00 Minute Mark: Two Rounds + Row")[0] == {}  # a count word inside prose is not read
    out = parse_real("6 Rounds For Time:\n15 Wallballs (20/14)\nInto:\n90/75 Calorie Row Cash Out")
    assert [b["format"].get("rounds") for b in out["blocks"]] == [6, 1] and out["blocks"][1]["label_source"] == "Cash Out"


def test_round6_new_piece_blocks():
    out = parse_real("In 10 Sets, Build to a Heavy Single Front Squat\nFront Foot Elevated Split Squats\n5x10/leg")
    assert [b["format"]["sets"] for b in out["blocks"]] == [10, 5]
    out = parse_real("3 Sets:\n:45 Row - Building\n10 Hand Release Push Ups\n1 Barbell Complex\n"
                     "Complex: 3 Clean High Pulls + 3 Front Squats")
    assert len(out["blocks"]) == 1 and len(real_items(out)) == 4
    out = parse_real("5 Sets:\n1:20 at Moderate/Hard\n3:00 At Easy\n*Rest 90 seconds between sets\n-Full Recovery-\n"
                     "5x (8 seconds at full sprint) with full recovery rest between", "Machine Progression")
    assert [len(b["items"]) for b in out["blocks"]] == [2, 1]


def test_round6_rounds_each_stations_and_interval_count():
    out = parse_real("In Teams of 2, As Many Meters As Possible in 40 Minutes:\n5000m Bike Erg\nThen\n"
                     "Alternating Rounds Until You have BOTH done 5 Each:\n10 Pull Ups")
    assert out["blocks"][1]["format"]["rounds_each"] == 5 and out["blocks"][1]["format"]["rounds"] == 10
    out = parse_real("In Teams of 2,\n10:00 on/3:00 off x 3 Stations\nStation 1:\n100 Toes To Bar\nStation 2:\n100 Box Jump Overs")
    fmt = out["blocks"][0]["format"]
    assert fmt["stations"] == 3 and "rounds" not in fmt and fmt["duration_s"] == 3 * 780
    out = parse_real("4 Sets, For Max Reps:\n4:00 on/2:00 off\n2 Rounds\n13 Overhead Squats\n13 Toes To Bar")
    assert out["blocks"][0]["format"]["duration_s"] == 4 * 360


def test_round6_percents_that_are_not_a_load():
    one = bss.parse_one_item("30 Overhead Squats @70% of Complex Weight", REAL_RESOLVER)
    assert "load" not in one and "@ 70% of Complex Weight" in one["details_source"]
    assert bss.parse_dose_line("5 Sets of 3 Reps @ 75% of Tested 3RM")["load"] == {"percent": 75, "percent_of_rm": 3}
    assert "load" not in bss.parse_dose_line("3 Sets of 10 Reps @75% of last weeks number")
    out = parse_real("BikeErg 30:00 Total\n10:00 Easy (50–60%)\n10:00 Hard (80–90%)")
    easy = real_items(out)[0]
    assert "load" not in easy and "50-60% effort" in easy["modifiers"] and out["blocks"][0]["format"]["duration_s"] == 1800


def test_round6_dose_words_are_kept_and_units_shared():
    assert bss.parse_dose_line("10 x 2 Weighted")["modifiers"] == ["weighted"]
    assert bss.parse_dose_line("4 x 8-10 (weighted if possible)")["details_source"] == ["weighted if possible"]
    assert bss.parse_dose_line("Find a Heavy 3 Reps Over 7 Sets:")["sets"] == 7
    out = parse_real("AMRAP 8\n6 Burpees\n10 Row or 10 Cal Ski")
    row = real_items(out)[1]
    assert row["calories"] == 10 and "reps" not in row and row["alternatives"][0]["calories"] == 10
    assert bss.parse_one_item(":30 at 70+ RPM", REAL_RESOLVER)["modifiers"] == ["70+ rpm"]


def test_round6_odd_even_rounds_are_two_items():
    out = parse_real("6:00 on/1:30 off x 4 Sets:\n45/35 Calorie Echo Bike/800m Run\n60 Double Unders\n"
                     "Odd rounds: Bike\nEven rounds: Run")
    items = real_items(out)
    assert [i["exercise_id"] for i in items[:2]] == ["echo-bike", "run"] and "alternatives" not in items[0]
    assert items[0]["details_source"] == ["odd rounds"] and items[1]["details_source"] == ["even rounds"]


def test_round6_max_set_keeps_the_main_sets_and_repeat_in_rest_lines():
    out = parse_real("5 Sets of 5 Reps @ 80-85%\nThen\n1 Max Set at same weight to failure", "Bench Press 5x5")
    main, last = real_items(out)
    assert main["sets"] == 5 and main["load"]["percent"] == 80 and last["max"] and last["sets"] == 1
    assert out["blocks"][-1]["format"]["sets"] == 1 and out["blocks"][-1]["label_source"] == "Then"
    out = parse_real("Max rounds in 3 minutes of:\n6 Push-ups\n9 Squats\nRest 1 minute. Repeat for a total of 5 cycles.")
    assert out["blocks"][0]["format"]["sets"] == 5 and out["blocks"][0]["format"]["duration_s"] == 5 * 180 + 4 * 60
    out = parse_real("3 Sets\n10 Push Ups\n-Rest 60-90 seconds in between each set-")
    assert out["blocks"][0]["rest_s"] == 60 and out["blocks"][0]["rest_s_range"] == [60, 90]


def test_round6_folds_do_not_cross_kept_apart_lines():
    for written, exercise_id in [("Single Arm Front Rack DB Walking Lunge", "single-arm-dumbbell-front-rack-walking-lunge"),
                                 ("Dumbbell Lateral Box Step-Ups", "dumbbell-lateral-box-step-up"),
                                 ("Weighted Ring Row", "weighted-ring-row"),
                                 ("Standing DB Chest Fly", "standing-dumbbell-chest-fly"),
                                 ("Strict Dips", "strict-dip"),
                                 ("Pulsing Bulgarian Split Squats", "pulsing-bulgarian-split-squat")]:
        one = bss.parse_one_item("10 " + written, REAL_RESOLVER)
        assert one["exercise_id"] == exercise_id and "generic_match" not in one, written
    items = bss.parse_item_text("15 Double DB/KB Deadlifts", REAL_RESOLVER)
    assert items[0]["exercise_id"] == "double-dumbbell-deadlift"
    assert items[0]["alternatives"][0]["exercise_id"] == "double-kettlebell-deadlift"


def test_round6_complex_side_and_alternative_amounts():
    out = parse_real("3 Rounds\n5 Single Arm KB Front Squats + 5 Single arm KB Push Press/side")
    assert all(i.get("per_side") for i in real_items(out))
    out = parse_real("3 Sets\n5x (1 Barbell Back Rack Good Morning + 2 Barbell Back Rack Cossack Squat)")
    assert len({i.get("complex_group") for i in real_items(out)}) == 1 and real_items(out)[0].get("complex_group")
    one = bss.parse_item_text("5-10 Handstand Push Ups or 25-50ft HSW", REAL_RESOLVER)[0]
    assert "reps_range" not in one["alternatives"][0]


@pytest.mark.parametrize("workout_id, check", [
    ("fIB7ia540b", lambda w, i: [b.get("rounds") for b in w["blocks"]] == [6, 1]),
    ("C7nKHL2tjw", lambda w, i: [b.get("sets") for b in w["blocks"]] == [10, 5]),
    ("WoqX1sFxqt", lambda w, i: len(w["blocks"][-1]["items"]) == 5),
    ("kfMiusA21u", lambda w, i: w["blocks"][0]["rounds"] == 5),
    ("t6vkiHzFQf", lambda w, i: w["estimated_minutes"] == 24 and "sets_and_rounds" in w["parse_check"]["reasons"]),
    ("Udy92mELoG", lambda w, i: "rounds" not in w["blocks"][0] and "doubtful_name" in w["parse_check"]["reasons"]),
    ("SO4JHftISm", lambda w, i: w["blocks"][1]["format"]["rounds_each"] == 5),
    ("aHgmg6nlKU", lambda w, i: "sets_inside_rounds" in w["parse_check"]["reasons"]),
    ("OiBDzqmI5N", lambda w, i: "label_block_after_format" in w["parse_check"]["reasons"]),
    ("PhGbHKRbpl", lambda w, i: "label_block_after_format" in w["parse_check"]["reasons"]),
    ("yOVUyMJpiX", lambda w, i: "format_words_dropped" in w["parse_check"]["reasons"]),
    ("1KpiWs2E0u", lambda w, i: "count_on_machine_or_hold" in w["parse_check"]["reasons"]),
    ("HrmZZYXL08", lambda w, i: "count_on_machine_or_hold" in w["parse_check"]["reasons"]),
    ("t4vuicoCyV", lambda w, i: "percent_of_other_weight" in w["parse_check"]["reasons"]),
    ("rCwHGhPGFH", lambda w, i: i[0]["male_female"]["field"] == "calories"),
    ("WWFDPnZrRH", lambda w, i: i[0]["load"]["percent"] == 80 and i[1]["max"]),
    ("5x0Z9Bu5MS", lambda w, i: [s["percent"] for s in w["blocks"][0]["set_specs"]] == [68, 73, 73]),
    ("l8m0ItAAjF", lambda w, i: all(x.get("load") for x in i if x["exercise_id"] == "kettlebell-swing")),
    ("DqCkJd7XRH", lambda w, i: "alternation_by_round" in w["parse_check"]["reasons"]),
    ("2RXmC0Nf8Y", lambda w, i: i[0]["rep_max"] == 2),
    ("NZOXhMSqNG", lambda w, i: "rounds" not in w["blocks"][3]),
    ("TX5B8pK2la", lambda w, i: len(i) == 4),
    ("Z0kTd7M6vF", lambda w, i: [x["exercise_id"] for x in i] == ["toes-to-bar", "v-up"]),
    ("wHC2moPL5q", lambda w, i: [len(b["items"]) for b in w["blocks"]] == [2, 1]),
    ("TXEimau0Rz", lambda w, i: "same_time_work" in w["parse_check"]["reasons"]),
    ("TI3ZLNc0nY", lambda w, i: "superset_split" in w["parse_check"]["reasons"]),
    ("oSZVS5sAwR", lambda w, i: "bare_time_header" in w["parse_check"]["reasons"]),
])
def test_round6_review_cases(built, workout_id, check):
    _, _, by_id, _ = built
    w = by_id[workout_id]
    assert check(w, [x for b in w["blocks"] for x in b["items"]])
