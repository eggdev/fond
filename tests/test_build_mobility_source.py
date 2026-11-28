"""Tests for scripts/build_mobility_source.py.

Run with:  uv run --with pytest --with jsonschema pytest tests/

The parsing tests use small hand-written inputs. The last test validates the
real data/sources/mobility-bundle/programs.json against its schema when the
file exists.
"""
import importlib.util
import json
import sys
from pathlib import Path

import pytest
from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parent.parent
SCRIPT = ROOT / "scripts" / "build_mobility_source.py"
PROGRAMS = ROOT / "data" / "sources" / "mobility-bundle" / "programs.json"
SCHEMA = ROOT / "schema" / "mobility_source.schema.json"

spec = importlib.util.spec_from_file_location("build_mobility_source", SCRIPT)
bms = importlib.util.module_from_spec(spec)
sys.modules["build_mobility_source"] = bms
spec.loader.exec_module(bms)


@pytest.mark.parametrize("text, number, name, side, level", [
    ("1. Hip Flexor Lunge (L)", 1, "Hip Flexor Lunge", "left", None),
    ("2. Hip Flexor Lunges (R)", 2, "Hip Flexor Lunges", "right", None),
    ("5. Table Top Dog Wee  (L)", 5, "Table Top Dog Wee", "left", None),
    ("3. Couch RDL (L) ", 3, "Couch RDL", "left", None),
    ("Exercise 3: Laying Leg Overs", 3, "Laying Leg Overs", None, None),
    ("Leg Swings Right", None, "Leg Swings", "right", None),
    ("Pigeon Good Morning Hands On Head (L) (Difficult)", None, "Pigeon Good Morning Hands On Head", "left", "difficult"),
    ("Assisted Cossack Low Shifts (Easy)", None, "Assisted Cossack Low Shifts", None, "easy"),
    ("Jefferson Curl (Bodyweight)", None, "Jefferson Curl (Bodyweight)", None, None),
    ("Superset:", None, "Superset", None, None),
])
def test_exercise_heading_order_name_side(text, number, name, side, level):
    parsed = bms.parse_exercise_heading(text)
    assert (parsed["number"], parsed["name"], parsed["side"], parsed["level"]) == (number, name, side, level)


@pytest.mark.parametrize("text, name, reps, reps_max, seconds, per_side", [
    ("ATG Split Squats (box or chair elevated) - 10 Reps Each Side", "ATG Split Squats (box or chair elevated)", 10, None, None, True),
    ("1. Spinal Flexion Rollups x 8-10 reps", "Spinal Flexion Rollups", 8, 10, None, None),
    ("3. Bird-Dogs x 10 Reps (each side)", "Bird-Dogs", 10, None, None, True),
    ("Leg swings left - 30 Seconds", "Leg swings", None, None, 30, None),
    ("Deep squat neck tilts - 1 Minute", "Deep squat neck tilts", None, None, 60, None),
    ("Cat-Cow (30 seconds each movement)", "Cat-Cow", None, None, 30, None),
    ("Peterson Step Ups (Flat foot, 6 inch height) 20 Reps Each Side", "Peterson Step Ups (Flat foot, 6 inch height)", 20, None, None, True),
    ("1. Front laying Opposite Lim Hyper Extensions: x 10 reps (each side)", "Front laying Opposite Lim Hyper Extensions", 10, None, None, True),
])
def test_exercise_heading_dose(text, name, reps, reps_max, seconds, per_side):
    parsed = bms.parse_exercise_heading(text)
    assert parsed["name"] == name
    dose = parsed["dose"]
    assert (dose["reps"], dose["reps_max"], dose["seconds"], dose["per_side"]) == (reps, reps_max, seconds, per_side)


def test_dose_with_sets():
    dose = bms.parse_dose("3 x 10 reps/side")
    assert (dose["sets"], dose["reps"], dose["per_side"]) == (3, 10, True)


def test_format_rounds_and_seconds():
    result = bms.parse_format(["5 Exercises", "3 Rounds - 1 Minute Per Exercise ",
                               "15 Minutes total | Time it on your phone"])
    assert (result["exercise_count"], result["rounds"], result["seconds_per_exercise"], result["total_minutes"]) == (5, 3, 60, 15)
    assert len(result["lines_source"]) == 3
    assert result["conflicts"] == []


@pytest.mark.parametrize("line, expected", [
    ("3 Exercises x 3 Rounds:", {"exercise_count": 3, "rounds": 3}),
    ("5 Exercises (1 Minute each), 3 Rounds", {"exercise_count": 5, "rounds": 3, "seconds_per_exercise": 60}),
    ("Week 1 - Mobility Routine (3 Rounds, 1 Minute Each)", {"rounds": 3, "seconds_per_exercise": 60}),
    ("Choose 3 exercise, do 30 seconds each, 2 rounds", {"choose": 3, "seconds_per_exercise": 30, "rounds": 2}),
    ("1-2 Minutes total | Choose 1 Cool down exercise", {"total_minutes": 1, "total_minutes_max": 2, "choose": 1}),
    ("Routine (18 minutes): Perform each exercise for 1 minute with a 15 seconds break",
     {"total_minutes": 18, "seconds_per_exercise": 60, "rest_seconds": 15}),
    ("Perform 5 exercises per round, each lasting 1 minute, for a total of 3 rounds.",
     {"exercise_count": 5, "seconds_per_exercise": 60, "rounds": 3}),
    ("Pro Tip: If you find an exercise too difficult, try to modify it", {}),
])
def test_format_line_values(line, expected):
    assert bms.format_values(line) == expected


def test_format_conflict_keeps_first_value():
    result = bms.parse_format(["5 Exercises", "4 Exercises"])
    assert result["exercise_count"] == 5
    assert result["conflicts"] == ["exercise_count: 5 and 4"]


@pytest.mark.parametrize("text, expected", [
    ("5 Exercises", True),
    ("3 Rounds - 1 Minute Per Exercise ", True),
    ("3 Exercises x 3 Rounds:", True),
    ("Main Workout - 1 Minute Per Exercise", False),
    ("Warm Up", False),
])
def test_format_only_heading(text, expected):
    assert bms.is_format_only(text) is expected


@pytest.mark.parametrize("title, field, value", [
    ("8th Day", "day_number", 8),
    ("21st Day", "day_number", 21),
    ("Day 33: Core & Rotational Control", "focus", "Core & Rotational Control"),
    ("Days 1 - 7", "day_range", {"first": 1, "last": 7}),
    ("WEEK 4", "week_in_title", 4),
    ("Week 1: Foundational Mobility", "focus", "Foundational Mobility"),
    ("", "day_number", None),
])
def test_day_title(title, field, value):
    assert bms.parse_day_title(title)[field] == value


def test_normalised_name_ignores_case_spacing_numbering_and_side():
    key = bms.normalise_name("90/90 switches")
    assert bms.normalise_name("1. 90 / 90 Switches (L)") == key
    assert bms.normalise_name("Hip-Flexor Lunges") == bms.normalise_name("hip flexor  lunges")
    assert bms.normalise_name("Child’s Pose Shifts") == bms.normalise_name("Childs Pose Shifts")
    # Plurals are a guess; they stay apart.
    assert bms.normalise_name("Hip Flexor Lunge") != bms.normalise_name("Hip Flexor Lunges")


def use(name, side, video, day="p--day-01", caption=None):
    return {"name": name, "name_as_written": name + (f" ({side[0].upper()})" if side else ""), "side": side,
            "level": None, "dose": None, "video": {"provider": "loom", "id": video, "url": ""} if video else None,
            "caption_source": caption, "tips_source": [], "program_id": "p", "day_id": day}


def test_grouping_of_unique_exercises():
    uses = [
        use("Hip Flexor Lunges", "left", "a" * 32, caption="Squeeze the glute."),
        use("Hip-Flexor Lunges", "right", "b" * 32, day="p--day-02"),
        use("Hip Flexor Lunges", "left", "a" * 32, day="p--day-02"),
        use("Couch Stretch Lunges", None, "a" * 32),
        use("Thread the Needle", None, None),
    ]
    exercises, ids = bms.group_exercises(uses)
    by_id = {e["id"]: e for e in exercises}
    lunges = by_id["hip-flexor-lunges"]
    assert lunges["use_count"] == 3
    assert lunges["per_side"] is True
    assert lunges["sides_seen"] == ["left", "right"]
    assert lunges["videos"] == [{"provider": "loom", "id": "a" * 32, "uses": 2}, {"provider": "loom", "id": "b" * 32, "uses": 1}]
    assert lunges["multiple_videos"] is True
    assert lunges["same_video_as"] == ["couch-stretch-lunges"]
    assert lunges["captions_source"] == ["Squeeze the glute."]
    assert sorted(u["day_id"] for u in lunges["used_in"]) == ["p--day-01", "p--day-02"]
    assert by_id["couch-stretch-lunges"]["same_video_as"] == ["hip-flexor-lunges"]
    assert by_id["thread-the-needle"]["videos"] == [] and by_id["thread-the-needle"]["per_side"] is False
    assert len(ids) == 3


def test_body_terms_prefers_longer_terms():
    assert bms.body_terms("Sexy Hip Flexors and Hip Joint") == ["hip flexors", "hips"]
    assert bms.body_terms("Ankle & Foot Mobility") == ["ankles", "feet"]
    assert bms.body_terms("Foundational Mobility") == []


def block(block_id, kind, text="", content=(), **extra):
    value = {"id": block_id, "type": kind, "alive": True, "content": list(content)}
    if text:
        value["properties"] = {"title": [[text]]}
    value.update(extra)
    return value


def test_day_parser_on_a_small_page():
    loom = "https://www.loom.com/share/{}?sid=x"
    blocks = [
        block("page", "page", "1st Day", ["intro", "h1", "h2", "ref", "slot", "rounds"]),
        block("intro", "callout", "Hips matter."),
        block("h1", "header", "3 Exercises"),
        block("h2", "sub_header", "3 Rounds - 1 Minute Per Exercise"),
        # A synced block whose source holds the first exercise.
        block("ref", "transclusion_reference", format={"transclusion_reference_pointer": {"id": "synced"}}),
        block("synced", "transclusion_container", "", ["ex1"]),
        block("ex1", "sub_sub_header", "1. Hip Flexor Lunge (L)", ["v1", "tip1"]),
        block("v1", "video", properties={"source": [[loom.format("1" * 32)]], "caption": [["Stay tall."]]}),
        block("tip1", "bulleted_list", "Squeeze the back glute."),
        # A slot with an easy and a hard option.
        block("slot", "sub_sub_header", "Exercise 2: Cossack Shifts | Cossack Squats", ["o1", "o2"]),
        block("o1", "sub_sub_header", "Cossack Shifts (Easy)", ["v2"]),
        block("v2", "video", properties={"source": [[loom.format("2" * 32)]]}),
        block("o2", "sub_sub_header", "Cossack Squats (Difficult)", ["v3"]),
        block("v3", "video", properties={"source": [[loom.format("3" * 32)]]}),
        block("rounds", "column_list", "", ["c1"]),
        block("c1", "column", "", ["r1", "t1"]),
        block("r1", "sub_sub_header", "Round 1"),
        block("t1", "to_do", "Hip Flexor Lunges (L)", properties={"title": [["Hip Flexor Lunges (L)"]], "checked": [["Yes"]]}),
    ]
    tree = object.__new__(bms.Tree)
    tree.blocks = {b["id"]: b for b in blocks}
    tree.missing = set()
    day = bms.DayParser(tree, tree.blocks["page"]).parse()

    assert day["intro_source"] == ["Hips matter."]
    assert (day["format"]["exercise_count"], day["format"]["rounds"], day["format"]["seconds_per_exercise"]) == (3, 3, 60)
    assert [(e["slot"], e["name"], e["side"], e["level"]) for e in day["exercises"]] == [
        (1, "Hip Flexor Lunge", "left", None), (2, "Cossack Shifts", None, "easy"), (2, "Cossack Squats", None, "difficult")]
    first = day["exercises"][0]
    assert first["video"] == {"provider": "loom", "id": "1" * 32, "url": "https://www.loom.com/share/" + "1" * 32}
    assert first["caption_source"] == "Stay tall."
    assert first["tips_source"] == ["Squeeze the back glute."]
    assert day["exercises"][1]["slot_title"] == "Exercise 2: Cossack Shifts | Cossack Squats"
    assert day["checklist"] == [{"round": "Round 1", "section": None,
                                 "items": [{"text": "Hip Flexor Lunges (L)", "checked": True}]}]
    # The page states 3 exercises but has 2 slots; the parser says so instead of guessing.
    assert day["problems"] == ["the page states 3 exercises; the parser found 2"]


def column_page_blocks():
    """A page whose cool-down section is a synced block inside the checklist column."""
    loom = "https://www.loom.com/share/{}"
    return [
        block("page", "page", "8th Day", ["main", "ex1", "cols"]),
        block("main", "sub_header", "Main Workout - 1 Minute Per Exercise"),
        block("ex1", "sub_sub_header", "Forward Fold", ["v1"]),
        block("v1", "video", properties={"source": [[loom.format("1" * 32)]]}),
        block("cols", "column_list", "", ["col1", "col2"]),
        block("col1", "column", "", ["ref", "r1", "t1"]),
        block("ref", "transclusion_reference", format={"transclusion_reference_pointer": {"id": "synced"}}),
        block("synced", "transclusion_container", "", ["cool", "note", "ex2"]),
        block("cool", "sub_header", "Cool Down"),
        block("note", "callout", "2 Minutes total"),
        block("ex2", "sub_sub_header", "Deep squat shifts", ["v2"]),
        block("v2", "video", properties={"source": [[loom.format("2" * 32)]]}),
        block("r1", "sub_sub_header", "Round 1"),
        block("t1", "to_do", "Forward Fold"),
        block("col2", "column", "", ["r2", "t2"]),
        block("r2", "sub_sub_header", "Round 2"),
        block("t2", "to_do", "Forward Fold"),
    ]


def parse_blocks(blocks):
    tree = object.__new__(bms.Tree)
    tree.blocks = {b["id"]: b for b in blocks}
    tree.missing = set()
    return tree, bms.DayParser(tree, tree.blocks["page"]).parse()


def test_section_inside_a_column_is_found_and_checklist_kept():
    _, day = parse_blocks(column_page_blocks())
    assert [(s["title"], s["role"]) for s in day["sections"]] == [
        ("Main Workout - 1 Minute Per Exercise", "main"), ("Cool Down", "cool_down")]
    assert [(e["name"], e["section_role"]) for e in day["exercises"]] == [
        ("Forward Fold", "main"), ("Deep squat shifts", "cool_down")]
    assert day["sections"][1]["format"]["total_minutes"] == 2
    assert [(r["round"], [i["text"] for i in r["items"]]) for r in day["checklist"]] == [
        ("Round 1", ["Forward Fold"]), ("Round 2", ["Forward Fold"])]


def test_invariant_finds_nothing_on_a_complete_day():
    blocks = column_page_blocks()
    _, day = parse_blocks(blocks)
    assert bms.unaccounted_raw_content({b["id"]: b for b in blocks}, "page", day) == []


def test_invariant_reports_a_video_heading_and_text_the_day_lost():
    blocks = column_page_blocks()
    _, day = parse_blocks(blocks)
    # Simulate the old parser: the cool-down exercise and the callout are gone.
    day["exercises"] = [e for e in day["exercises"] if e["name"] != "Deep squat shifts"]
    day["notes_source"] = []
    day["sections"][1]["format"]["lines_source"] = []
    missing = bms.unaccounted_raw_content({b["id"]: b for b in blocks}, "page", day)
    assert sorted((m["kind"], m["block_id"]) for m in missing) == [
        ("exercise_heading", "ex2"), ("text", "ex2"), ("text", "note"), ("video", "v2")]


@pytest.mark.skipif(not PROGRAMS.exists(), reason="programs.json has not been built")
def test_real_programs_file_is_valid():
    validator = Draft202012Validator(json.loads(SCHEMA.read_text()))
    data = json.loads(PROGRAMS.read_text())
    errors = [f"{'/'.join(str(p) for p in e.absolute_path)}: {e.message}" for e in validator.iter_errors(data)]
    assert errors == []
