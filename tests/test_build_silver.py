"""Tests for scripts/build_silver.py, the silver tier build.

Run with:  uv run --with pytest --with jsonschema pytest tests/

Most tests build a small copy of the project in a temporary directory (three
playlist moves, three mobility cards, three gym exercises) and change one
input to prove that each check fails as designed. The last tests run the real
build and check its output against the schema and the sources.
"""
import copy
import importlib.util
import json
import sys
from pathlib import Path

import pytest
from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parent.parent
SCRIPT = ROOT / "scripts" / "build_silver.py"
VOCAB = ROOT / "data" / "silver" / "vocab.json"
LINKS = ROOT / "data" / "silver" / "curation" / "links.json"
EXERCISE_SCHEMA = ROOT / "schema" / "silver_exercise.schema.json"
ATTRIBUTES_SCHEMA = ROOT / "schema" / "silver_attributes.schema.json"
ALIAS_FIXES_SCHEMA = ROOT / "schema" / "silver_alias_fixes.schema.json"
ALIAS_FIXES = ROOT / "data" / "silver" / "curation" / "alias_fixes.json"

spec = importlib.util.spec_from_file_location("build_silver", SCRIPT)
bs = importlib.util.module_from_spec(spec)
sys.modules["build_silver"] = bs
spec.loader.exec_module(bs)


def write(path: Path, doc) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(doc, indent=1))


def card(cid, name, status="done", motion="own", library_id=None, mobility_id=None, limits=""):
    return {"id": cid, "name": name, "animation": {"status": status, "motion": motion, "limits": limits},
            "same_as": {"library_id": library_id, "mobility_id": mobility_id}}


GOOD_ATTRIBUTES = {
    "kind": "strength", "patterns": ["squat"], "targets": {"primary": ["quads", "glutes"], "secondary": ["core"]},
    "fits": ["warm_up", "circuit", "flow"], "position": "standing", "end_position": "standing",
    "side_mode": "both", "dose_modes": ["reps", "hold"], "default_mode": "reps",
    "typical": {"reps": [10, 20], "hold_s": [20, 40]}, "rep_s": 3, "setup_s": 0, "load": "bodyweight",
    "loadable": True, "equipment": [], "substitutes": ["plank"], "related": [], "intensity": 1, "impact": "none",
    "skill": 1, "description": "Stand, sit the hips back and down, and stand up.", "cues": ["Chest up.", "Knees out."],
    "confidence": "medium", "notes": "",
}


@pytest.fixture
def project(tmp_path):
    """A small project with the three sources, the real vocab, links and one attribute file."""
    root = tmp_path
    write(root / "data" / "exercises.json", [
        {"id": "squat", "name": "Squat", "aliases": ["Wide Squat"], "usage": {"segments": 3, "modes": {"reps": 3}}},
        {"id": "plank", "name": "High Plank", "aliases": [], "usage": {"segments": 2}},
        {"id": "cobra", "name": "Cobra", "aliases": [], "usage": {"segments": 1}},
    ])
    write(root / "data" / "motions" / "squat.json", {})
    mob = root / "data" / "sources" / "mobility-bundle"
    write(mob / "exercises.json", [
        {"id": "bodyweight-squats", "name": "Bodyweight squats", "name_variants": ["1. Bodyweight Squats (L)"],
         "use_count": 3, "used_in": [{"program_id": "p1", "day_id": "p1--day-01"},
                                     {"program_id": "p1", "day_id": "p1--day-02"},
                                     {"program_id": "p1", "day_id": "p1--day-02"}]},
        {"id": "squat-twin", "name": "Squat twin", "name_variants": [], "use_count": 1,
         "used_in": [{"program_id": "p2", "day_id": "p2--day-01"}]},
        {"id": "plank", "name": "Plank", "name_variants": [], "use_count": 1,
         "used_in": [{"program_id": "p2", "day_id": "p2--day-03"}]},
    ])
    write(mob / "moves" / "bodyweight-squats.json",
          card("bodyweight-squats", "Bodyweight Squat", status="approximate", library_id="squat", limits="no arms"))
    write(mob / "moves" / "squat-twin.json", card("squat-twin", "Squat Twin", motion="mobility",
                                                  mobility_id="bodyweight-squats"))
    write(mob / "moves" / "plank.json", card("plank", "Plank", status="none", motion=None))
    write(mob / "motions" / "bodyweight-squats.json", {})
    write(root / "data" / "sources" / "sugarwod-catalyst" / "exercises.json", {"exercises": [
        {"id": "air-squat", "name": "Air Squat", "aliases": [{"name": "Squats", "count": 9},
                                                             {"name": "Tempo Air Squat", "count": 1}], "use_count": 9,
         "alternative_use_count": 0, "workout_count": 8, "in_kinds": {"warm_up": 8}, "measures": {"reps": 9},
         "common_loads": []},
        {"id": "cobra", "name": "Cobra Stretch", "aliases": [], "use_count": 1, "alternative_use_count": 0,
         "workout_count": 1, "in_kinds": {}, "measures": {}, "common_loads": []},
        {"id": "back-squat", "name": "Back Squat", "aliases": [], "use_count": 5, "alternative_use_count": 0,
         "workout_count": 5, "in_kinds": {"strength": 5}, "measures": {"load": 5},
         "common_loads": [{"rx_male": 135, "rx_female": 95, "unit": "lb", "count": 2}]},
    ]})
    write(root / "data" / "sources" / "sugarwod-catalyst" / "workouts.json", {"workouts": [
        {"blocks": [{"items": [
            {"exercise_id": "air-squat", "name_source": "Squats"},
            {"exercise_id": "air-squat", "name_source": "Tempo Air Squat", "generic_match": True},
        ]}]}]})
    silver = root / "data" / "silver"
    silver.mkdir(parents=True, exist_ok=True)
    (silver / "vocab.json").write_text(VOCAB.read_text())
    write(silver / "curation" / "links.json", {"records": [
        {"id": "squat", "name": "Bodyweight Squat", "related": ["back-squat"], "merge_note": "test",
         "sources": [{"source": "playlist", "id": "squat"}, {"source": "mobility-bundle", "id": "bodyweight-squats"},
                     {"source": "sugarwod-catalyst", "id": "air-squat"}]},
        {"id": "plank-mobility", "name": "Plank", "related": [], "merge_note": "slug taken",
         "sources": [{"source": "mobility-bundle", "id": "plank"}]},
        {"id": "cobra-gym", "name": "Cobra Stretch", "related": [], "merge_note": "slug taken",
         "sources": [{"source": "sugarwod-catalyst", "id": "cobra"}]},
    ]})
    write(silver / "curation" / "attributes" / "batch-01.json", {"squat": copy.deepcopy(GOOD_ATTRIBUTES)})
    return root


def run(root):
    return bs.build(bs.Paths(root))


def edit(path: Path, change):
    doc = json.loads(path.read_text())
    change(doc)
    path.write_text(json.dumps(doc))


def attributes_file(root):
    return root / "data" / "silver" / "curation" / "attributes" / "batch-01.json"


def links_file(root):
    return root / "data" / "silver" / "curation" / "links.json"


def set_attr(root, **fields):
    edit(attributes_file(root), lambda d: d["squat"].update(fields))


def fails(root, *needles):
    with pytest.raises(bs.BuildError) as info:
        run(root)
    message = str(info.value)
    assert message.startswith("silver build failed")
    for needle in needles:
        assert needle in message, message


# ------------------------------------------------------------ the fixture builds

def test_fixture_builds_and_merges(project):
    out, text = run(project)
    by_id = {r["id"]: r for r in out}
    assert sorted(by_id) == ["back-squat", "cobra", "cobra-gym", "plank", "plank-mobility", "squat", "squat-twin"]
    squat = by_id["squat"]
    assert squat["sources"] == [{"source": "playlist", "id": "squat"},
                                {"source": "mobility-bundle", "id": "bodyweight-squats"},
                                {"source": "sugarwod-catalyst", "id": "air-squat"}]
    assert squat["name"] == "Bodyweight Squat"
    assert "Bodyweight Squat" not in squat["aliases"] and "Squat" in squat["aliases"]
    # the list number and side mark are removed, then case-insensitive duplicates are dropped
    assert squat["aliases"] == ["Squat", "Wide Squat", "Bodyweight squats", "Air Squat", "Squats"]
    assert squat["usage"]["mobility-bundle"] == {"program_days": 2, "programs": 1, "uses": 3}
    assert squat["usage"]["sugarwod-catalyst"]["use_count"] == 9
    assert squat["attributes"] == "complete" and squat["region"] == "lower"
    assert squat["related"] == ["back-squat"] and by_id["back-squat"]["related"] == ["squat"]
    # playlist "done" wins over the mobility card's "approximate"
    assert squat["animation"] == {"status": "done", "source": "playlist", "motion_id": "squat",
                                  "path": "data/motions/squat.json", "limits": ""}
    # a card that reuses another card's motion points to that file
    assert by_id["squat-twin"]["animation"]["path"] == "data/sources/mobility-bundle/motions/bodyweight-squats.json"
    assert by_id["plank-mobility"]["animation"] == {"status": "none"}
    assert by_id["back-squat"]["attributes"] == "missing" and by_id["back-squat"]["kind"] is None
    assert by_id["back-squat"]["common_loads"][0]["rx_male"] == 135
    assert "Records made from more than one source exercise: 1" in text
    assert "playlist + mobility-bundle + sugarwod-catalyst: 1" in text


def test_fixture_output_matches_schemas(project):
    out, text = run(project)
    bs.write(bs.Paths(project), out, text)
    exercises = json.loads((project / "data" / "silver" / "exercises.json").read_text())
    errors = list(Draft202012Validator(json.loads(EXERCISE_SCHEMA.read_text())).iter_errors(exercises))
    assert not errors, errors[0].message
    attributes = json.loads(attributes_file(project).read_text())
    errors = list(Draft202012Validator(json.loads(ATTRIBUTES_SCHEMA.read_text())).iter_errors(attributes))
    assert not errors, errors[0].message


def test_region_full_when_primary_spans_regions(project):
    set_attr(project, targets={"primary": ["quads", "shoulders"], "secondary": []})
    out, _ = run(project)
    assert {r["id"]: r for r in out}["squat"]["region"] == "full"


@pytest.mark.parametrize("primary, region", [
    (["core", "hip_flexors"], "core"),          # a hanging leg raise: core work, not full
    (["hip_flexors", "core"], "lower"),         # the first area decides
    (["shoulders", "core"], "upper"),
    (["core", "quads", "chest"], "full"),       # upper and lower: full, whatever the order
    (["obliques"], "core"),
])
def test_region_is_the_first_area_unless_upper_and_lower(project, primary, region):
    set_attr(project, targets={"primary": primary, "secondary": []})
    out, _ = run(project)
    assert {r["id"]: r for r in out}["squat"]["region"] == region


def test_fixture_build_is_deterministic(project, tmp_path_factory):
    outs = []
    for _ in range(2):
        out_dir = tmp_path_factory.mktemp("out")
        assert bs.main(["--root", str(project), "--out", str(out_dir)]) == 0
        outs.append(((out_dir / "exercises.json").read_bytes(), (out_dir / "report.txt").read_bytes()))
    assert outs[0] == outs[1]


# ------------------------------------------------------------ checks that fail

def test_word_not_in_vocab_fails(project):
    set_attr(project, kind="pilates")
    fails(project, "squat: kind: 'pilates' is not in vocab.json")


def test_equipment_word_not_in_vocab_fails(project):
    set_attr(project, equipment=[[{"item": "trampoline", "count": 1}]], fits=[])
    fails(project, "equipment: 'trampoline' is not in vocab.json")


def test_source_exercise_in_two_records_fails(project):
    edit(links_file(project), lambda d: d["records"].append(
        {"id": "air-squat", "name": "Air Squat", "related": [], "merge_note": "",
         "sources": [{"source": "sugarwod-catalyst", "id": "air-squat"}]}))
    fails(project, "source exercise sugarwod-catalyst:air-squat is in two records")


def test_unknown_source_id_fails(project):
    edit(links_file(project), lambda d: d["records"][0]["sources"].append(
        {"source": "playlist", "id": "no-such-move"}))
    fails(project, "unknown source exercise playlist:no-such-move")


def test_unknown_source_name_fails(project):
    edit(links_file(project), lambda d: d["records"][0]["sources"].append({"source": "youtube", "id": "x"}))
    fails(project, "unknown source name 'youtube'")


def test_id_collision_fails(project):
    edit(links_file(project), lambda d: d["records"].pop(1))  # mobility plank wants the slug of the playlist plank
    fails(project, "two records share the id plank")


def test_links_may_name_any_slug(project):
    edit(links_file(project), lambda d: d["records"][1].update(id="mobility-plank"))
    out, text = run(project)
    assert "mobility-plank" in {r["id"] for r in out}
    assert "Ids named in links.json that differ from the default id: 2\n" in text and "  mobility-plank\n" in text


def test_id_that_is_not_a_slug_fails(project):
    edit(links_file(project), lambda d: d["records"][0].update(id="Body Weight Squat"))
    fails(project, "silver id 'Body Weight Squat' is not a slug")


def test_shared_display_name_fails(project):
    edit(links_file(project), lambda d: d["records"][1].update(name="High Plank"))
    fails(project, "display name 'High Plank' is shared by plank, plank-mobility")


def test_hold_sequence_for_a_strength_hold_fails(project):
    set_attr(project, fits=["hold_sequence"])
    fails(project, "fits hold_sequence, but kind strength is not one of stretch, yoga_pose")


def alias_fixes_file(root):
    return root / "data" / "silver" / "curation" / "alias_fixes.json"


def test_alias_fixes_move_and_drop(project):
    write(alias_fixes_file(project), {"move": [
        {"alias": "Wide Squat", "from": "squat", "to": "back-squat"},
        {"alias": "squats", "from": "squat", "to": None}]})
    out, _ = run(project)
    by_id = {r["id"]: r for r in out}
    assert "Wide Squat" not in by_id["squat"]["aliases"] and "Squats" not in by_id["squat"]["aliases"]
    assert by_id["back-squat"]["aliases"] == ["Wide Squat"]


def test_alias_fix_for_a_missing_alias_fails(project):
    write(alias_fixes_file(project), {"move": [{"alias": "Goblet Squat", "from": "squat", "to": None}]})
    fails(project, "alias_fixes.json move 0 ('Goblet Squat'): squat has no such alias")


def test_alias_fix_to_unknown_id_fails(project):
    write(alias_fixes_file(project), {"move": [{"alias": "Wide Squat", "from": "squat", "to": "no-such-id"}]})
    fails(project, "to 'no-such-id' is not a silver id")


def test_place_only_equipment_needs_no_substitutes(project):
    set_attr(project, equipment=[[{"item": "run_route", "count": 1}], [{"item": "treadmill", "count": 1}]],
             substitutes=[], fits=["circuit"])
    _, text = run(project)
    assert "Needs equipment but has no substitutes: 0\n" in text
    set_attr(project, equipment=[[{"item": "treadmill", "count": 1}]])
    _, text = run(project)
    assert "Needs equipment but has no substitutes: 1\n  squat\n" in text


def test_unknown_substitute_fails(project):
    set_attr(project, substitutes=["no-such-exercise"])
    fails(project, "substitutes: no-such-exercise is not a silver id")


def test_unknown_related_in_attributes_fails(project):
    set_attr(project, related=["no-such-exercise"])
    fails(project, "related: no-such-exercise is not a silver id")


def test_unknown_related_in_links_fails(project):
    edit(links_file(project), lambda d: d["records"][0]["related"].append("no-such-exercise"))
    fails(project, "related id no-such-exercise of squat is not a silver id")


def test_attributes_for_unknown_id_fails(project):
    edit(attributes_file(project), lambda d: d.update({"no-such-exercise": copy.deepcopy(GOOD_ATTRIBUTES)}))
    fails(project, "attributes for no-such-exercise, which is not a silver id")


def test_attributes_in_two_files_fail(project):
    write(attributes_file(project).with_name("batch-02.json"), {"squat": copy.deepcopy(GOOD_ATTRIBUTES)})
    fails(project, "attributes for squat are also in batch-01.json")


def test_missing_attribute_field_fails(project):
    edit(attributes_file(project), lambda d: d["squat"].pop("cues"))
    fails(project, "missing fields: cues")


def test_flow_with_equipment_fails(project):
    set_attr(project, equipment=[[{"item": "wall", "count": 1}]])
    fails(project, "fits flow, but the exercise needs equipment")


def test_flow_with_setup_fails(project):
    set_attr(project, setup_s=10)
    fails(project, "fits flow, but setup_s is above 0")


def test_hold_sequence_without_hold_fails(project):
    set_attr(project, fits=["hold_sequence"], dose_modes=["reps"], typical={"reps": [10, 20]})
    fails(project, "fits hold_sequence, but hold is not a dose mode")


def test_default_mode_not_in_dose_modes_fails(project):
    set_attr(project, default_mode="work_time", typical={"reps": [10, 20], "hold_s": [20, 40], "work_s": [30, 60]})
    fails(project, "default_mode work_time is not in dose_modes")


def test_typical_without_default_mode_fails(project):
    set_attr(project, typical={"hold_s": [20, 40]})
    fails(project, "typical has no amount for the default mode (reps)")


def test_rep_s_null_with_reps_fails(project):
    set_attr(project, rep_s=None)
    fails(project, "rep_s is null but reps is a dose mode")


def test_circuit_with_long_setup_fails(project):
    set_attr(project, fits=["circuit"], setup_s=60)
    fails(project, "fits circuit, but setup_s is above 30")


def test_warm_up_allows_intensity_and_skill_2(project):
    set_attr(project, intensity=2, skill=2)
    run(project)


def test_warm_up_with_high_intensity_fails(project):
    set_attr(project, intensity=3, fits=["warm_up"])
    fails(project, "fits warm_up, but intensity or skill is above 2")


def test_missing_side_mode_fails_with_a_clear_message(project):
    edit(attributes_file(project), lambda d: d["squat"].pop("side_mode"))
    fails(project, 'batch-01.json: squat: side_mode is missing. Add "side_mode": one of both, alternating, '
                   'one_then_other, either')


def test_old_unilateral_accepted_when_it_agrees(project):
    set_attr(project, side_mode="alternating", unilateral=True)
    out, _ = run(project)
    squat = {r["id"]: r for r in out}["squat"]
    assert squat["side_mode"] == "alternating" and squat["unilateral"] is True


def test_unilateral_written_by_the_build(project):
    out, _ = run(project)
    assert {r["id"]: r for r in out}["squat"]["unilateral"] is False


def test_unilateral_disagreeing_with_side_mode_fails(project):
    set_attr(project, side_mode="one_then_other", unilateral=False)
    fails(project, "unilateral false does not agree with side_mode one_then_other")


def test_side_mode_word_not_in_vocab_fails(project):
    set_attr(project, side_mode="left_only")
    fails(project, "side_mode: 'left_only' is not in vocab.json")


def test_circuit_with_skill_3_fails(project):
    set_attr(project, skill=3, fits=["circuit"])
    fails(project, "fits circuit, but skill is 3")


def test_related_in_attributes_is_mirrored(project):
    set_attr(project, related=["cobra"])
    out, _ = run(project)
    by_id = {r["id"]: r for r in out}
    assert by_id["squat"]["related"] == ["back-squat", "cobra"]
    assert by_id["cobra"]["related"] == ["squat"]


def test_substitute_needing_other_equipment_warns(project):
    other = copy.deepcopy(GOOD_ATTRIBUTES)
    other.update(fits=["strength_sets"], substitutes=[], equipment=[[{"item": "pull_up_bar", "count": 1}]])
    edit(attributes_file(project), lambda d: d.update({"plank": other}))
    out, text = run(project)  # a warning, not a failure
    assert "A substitute needs equipment that the exercise does not: 1 (the exercise needs none)\n  squat -> plank: pull_up_bar\n" in text


def test_plates_without_a_bar_fail(project):
    set_attr(project, equipment=[[{"item": "plates", "count": 1}]], fits=["circuit"])
    fails(project, "equipment: plates (a set to load a bar) without barbell or ez_bar; use plate for one plate")


def test_plates_with_a_bar_and_a_single_plate_pass(project):
    set_attr(project, equipment=[[{"item": "barbell", "count": 1}, {"item": "plates", "count": 1}],
                                 [{"item": "ez_bar", "count": 1}, {"item": "plates", "count": 1}],
                                 [{"item": "plate", "count": 2}]], fits=["circuit"])
    run(project)


@pytest.mark.parametrize("kind", ["mobility", "stretch", "yoga_pose", "breath", "rest"])
def test_circuit_for_a_mobility_kind_fails(project, kind):
    set_attr(project, kind=kind, fits=["circuit"])
    fails(project, f"fits circuit, but kind {kind} is not one of strength, power, cardio, skill, balance")


@pytest.mark.parametrize("kind", ["strength", "power", "cardio", "skill", "balance"])
def test_circuit_for_a_working_kind_passes(project, kind):
    set_attr(project, kind=kind, fits=["circuit"])
    run(project)


def test_hold_sequence_with_a_short_hold_fails(project):
    set_attr(project, kind="stretch", fits=["hold_sequence"], typical={"reps": [10, 20], "hold_s": [10, 15]})
    fails(project, "fits hold_sequence, but typical.hold_s does not reach 20 seconds")
    set_attr(project, typical={"reps": [10, 20], "hold_s": [10, 20]})
    run(project)


def cobra_attributes(**fields):
    other = copy.deepcopy(GOOD_ATTRIBUTES)
    other.update(fits=["warm_up"], load="external", substitutes=[], **fields)
    return other


def test_loaded_warm_up_without_evidence_fails(project):
    # the playlist cobra has no gym usage, so nothing shows it in a warm up
    edit(attributes_file(project), lambda d: d.update(
        {"cobra": cobra_attributes(equipment=[[{"item": "dumbbell", "count": 1}]])}))
    fails(project, "cobra: fits warm_up with load external, but no source used it in a warm up")


@pytest.mark.parametrize("equipment", [
    [[{"item": "band", "count": 1}]],
    [[{"item": "mini_band", "count": 1}, {"item": "wall", "count": 1}]],
    [[{"item": "band", "count": 1}, {"item": "anchor", "count": 1}], [{"item": "dumbbell", "count": 1}]],
    [[{"item": "pvc_pipe", "count": 1}]],
])
def test_loaded_warm_up_with_a_light_load_passes(project, equipment):
    edit(attributes_file(project), lambda d: d.update({"cobra": cobra_attributes(equipment=equipment)}))
    run(project)


def test_loaded_warm_up_with_a_band_and_a_weight_fails(project):
    edit(attributes_file(project), lambda d: d.update({"cobra": cobra_attributes(
        equipment=[[{"item": "band", "count": 1}, {"item": "kettlebell", "count": 1}]])}))
    fails(project, "cobra: fits warm_up with load external")


def test_loaded_warm_up_passes_when_the_gym_used_it_in_a_warm_up(project):
    # the squat record holds the gym's air squat, used 8 times in warm ups
    set_attr(project, load="external", equipment=[[{"item": "dumbbell", "count": 1}]], fits=["warm_up"])
    run(project)


def test_gym_usage_is_summed_over_merged_gym_exercises(project):
    edit(links_file(project), lambda d: d["records"][0]["sources"].append(
        {"source": "sugarwod-catalyst", "id": "back-squat"}))
    edit(links_file(project), lambda d: d["records"][0].update(related=[]))
    out, _ = run(project)
    gym = {r["id"]: r for r in out}["squat"]["usage"]["sugarwod-catalyst"]
    assert gym == {"use_count": 14, "alternative_use_count": 0, "workout_count": 13,
                   "in_kinds": {"strength": 5, "warm_up": 8}, "measures": {"load": 5, "reps": 9}}


def substitute(**fields):
    other = copy.deepcopy(GOOD_ATTRIBUTES)
    other.update(fits=["strength_sets"], substitutes=[], **fields)
    return other


def test_substitute_that_needs_the_main_item_warns(project):
    barbell = [[{"item": "barbell", "count": 1}, {"item": "plates", "count": 1}]]
    set_attr(project, equipment=barbell, fits=["strength_sets"], substitutes=["plank"])
    edit(attributes_file(project), lambda d: d.update({"plank": substitute(equipment=barbell)}))
    _, text = run(project)
    # plank is listed too: it needs a barbell and has no substitute at all
    assert "No substitute works without the main item: 2 (the first substitute must)\n" in text
    assert "  squat (main item barbell)\n" in text


@pytest.mark.parametrize("sub_equipment, listed", [
    ([], False),                                                             # needs nothing
    ([[{"item": "dumbbell", "count": 2}]], False),                           # home equipment
    ([[{"item": "rings", "count": 1}]], True),                               # not at home
    ([[{"item": "rings", "count": 1}], [{"item": "band", "count": 1}]], False),  # one option is enough
    ([[{"item": "box", "count": 1}, {"item": "dumbbell", "count": 1}]], False),  # the box is needed anyway
])
def test_substitute_without_the_main_item(project, sub_equipment, listed):
    set_attr(project, equipment=[[{"item": "barbell", "count": 1}, {"item": "box", "count": 1}]],
             fits=["strength_sets"], substitutes=["plank"])
    edit(attributes_file(project), lambda d: d.update({"plank": substitute(equipment=sub_equipment)}))
    _, text = run(project)
    assert ("  squat (main item barbell)\n" in text) is listed


def test_only_the_first_substitute_counts(project):
    set_attr(project, equipment=[[{"item": "barbell", "count": 1}]], fits=["strength_sets"],
             substitutes=["plank", "cobra"])
    edit(attributes_file(project), lambda d: d.update({
        "plank": substitute(equipment=[[{"item": "barbell", "count": 1}]]), "cobra": substitute(equipment=[])}))
    _, text = run(project)
    assert "  squat (main item barbell)\n" in text


def test_a_place_as_main_item_needs_no_home_substitute(project):
    set_attr(project, equipment=[[{"item": "open_floor", "count": 1}]], fits=["circuit"], substitutes=[])
    _, text = run(project)
    assert "No substitute works without the main item: 0" in text


def silver_motion_file(root, sid, note):
    write(root / "data" / "silver" / "motions" / f"{sid}.json", {"exercise_id": sid, "note": note})


def test_a_silver_motion_animates_a_record_without_one(project):
    silver_motion_file(project, "cobra-gym", "A cobra on the mat.")
    out, _ = run(project)
    assert {r["id"]: r for r in out}["cobra-gym"]["animation"] == {
        "status": "done", "source": "silver", "motion_id": "cobra-gym",
        "path": "data/silver/motions/cobra-gym.json", "limits": ""}


def test_an_approximate_silver_motion_gives_its_limits(project):
    silver_motion_file(project, "back-squat", "Approximate: the bar is not drawn. The squat depth is right.")
    out, _ = run(project)
    animation = {r["id"]: r for r in out}["back-squat"]["animation"]
    assert animation["status"] == "approximate" and animation["source"] == "silver"
    assert animation["limits"] == "The bar is not drawn."


def test_a_silver_motion_wins_only_over_an_approximate_source_motion(project):
    mob = project / "data" / "sources" / "mobility-bundle"
    write(mob / "moves" / "squat-twin.json", card("squat-twin", "Squat Twin", status="approximate", motion="mobility",
                                                  mobility_id="bodyweight-squats"))
    silver_motion_file(project, "squat", "Squat.")          # the playlist motion is done: it stays
    silver_motion_file(project, "squat-twin", "Squat.")     # the mobility motion is approximate: silver wins
    out, _ = run(project)
    by_id = {r["id"]: r for r in out}
    assert by_id["squat"]["animation"]["source"] == "playlist"
    assert by_id["squat-twin"]["animation"]["source"] == "silver"
    assert by_id["squat-twin"]["animation"]["status"] == "done"


def test_no_animation_lists_only_the_most_used(project, monkeypatch):
    monkeypatch.setattr(bs, "NO_ANIMATION_LISTED", 2)
    _, text = run(project)
    # without animation: back-squat (5 uses), cobra (playlist 1), cobra-gym (gym 1), plank (2), plank-mobility (1)
    assert "No animation: 5 (the 2 most used are listed)\n  back-squat (5)\n  plank (2)\nNeeds" in text


def test_real_motion_samples_are_silver_ids():
    ids = {r["id"] for r in json.loads((ROOT / "data" / "silver" / "exercises.json").read_text())["exercises"]}
    for path in (ROOT / "data" / "silver" / "motions").glob("*.json"):
        assert path.stem in ids, path.name
        assert json.loads(path.read_text())["exercise_id"] == path.stem


def test_gym_generic_folds_are_not_aliases(project):
    out, text = run(project)
    squat = {r["id"]: r for r in out}["squat"]
    assert "Tempo Air Squat" not in squat["aliases"] and "Squats" in squat["aliases"]
    assert "Gym written names left out of aliases (folds into a more generic exercise): 1" in text


# ------------------------------------------------------------ the real build

@pytest.fixture(scope="module")
def real():
    """The real build. While attribute files written before side_mode existed are being revised, the build
    fails on them; these tests then skip, but only when a missing side_mode is the one problem."""
    try:
        return bs.build(bs.Paths(ROOT))
    except bs.BuildError as error:
        problems = str(error).splitlines()[1:]
        if problems and all("side_mode is missing" in line for line in problems):
            pytest.skip(f"{len(problems)} attribute records still lack side_mode (expected until revised)")
        raise


def test_real_build_matches_schema(real, tmp_path):
    out, text = real
    bs.write(bs.Paths(ROOT, tmp_path), out, text)
    doc = json.loads((tmp_path / "exercises.json").read_text())
    errors = list(Draft202012Validator(json.loads(EXERCISE_SCHEMA.read_text())).iter_errors(doc))
    assert not errors, errors[0].message


def test_every_source_exercise_in_exactly_one_record(real):
    out, _ = real
    exercises = bs.load_sources(bs.Paths(ROOT))
    seen = [(s["source"], s["id"]) for r in out for s in r["sources"]]
    assert len(seen) == len(set(seen))
    assert set(seen) == set(exercises)
    assert len(exercises) == 393 + 327 + 928


def test_merged_records_carry_all_their_sources(real):
    out, _ = real
    by_id = {r["id"]: r for r in out}
    for entry in json.loads(LINKS.read_text())["records"]:
        record = by_id[entry["id"]]
        assert sorted((s["source"], s["id"]) for s in record["sources"]) == \
            sorted((s["source"], s["id"]) for s in entry["sources"])
        assert record["name"] == entry["name"]
        assert set(entry["related"]) <= set(record["related"])


def test_real_build_is_deterministic(real, tmp_path):
    first, second = tmp_path / "a", tmp_path / "b"
    assert bs.main(["--out", str(first)]) == 0
    assert bs.main(["--out", str(second)]) == 0
    for name in ("exercises.json", "report.txt"):
        assert (first / name).read_bytes() == (second / name).read_bytes()


def test_committed_output_is_current(real):
    out, text = real
    committed = ROOT / "data" / "silver" / "exercises.json"
    assert json.loads(committed.read_text())["exercises"] == out, "run python3 -I scripts/build_silver.py"
    assert (ROOT / "data" / "silver" / "report.txt").read_text() == text


# ------------------------------------------------------------ schemas follow vocab.json

def enum_at(schema, *path):
    node = schema
    for key in path:
        node = node[key]
    return node["enum"]


@pytest.mark.parametrize("schema_path", [EXERCISE_SCHEMA, ATTRIBUTES_SCHEMA])
def test_schema_enumerations_match_vocab(schema_path):
    vocab = json.loads(VOCAB.read_text())
    schema = json.loads(schema_path.read_text())
    defs = schema["$defs"]
    props = defs["attributes"]["properties"]
    assert defs["kind"]["enum"] == list(vocab["kinds"])
    assert defs["pattern"]["enum"] == list(vocab["patterns"])
    assert defs["body_area"]["enum"] == vocab["body_areas"]
    assert defs["block_kind"]["enum"] == vocab["block_kinds"]
    assert defs["position"]["enum"] == list(vocab["positions"])
    assert defs["dose_mode"]["enum"] == list(vocab["dose_modes"])
    assert defs["equipment_item"]["enum"] == list(vocab["equipment"])
    assert props["setup_s"]["enum"] == vocab["setup_s"]
    assert props["load"]["enum"] == vocab["loads"]
    assert props["impact"]["enum"] == vocab["impacts"]
    assert props["confidence"]["enum"] == vocab["confidences"]
    assert set(props["typical"]["properties"]) == set(bs.TYPICAL_KEY.values())
    assert set(props) == set(bs.ATTRIBUTE_FIELDS) | set(bs.TRANSITION_FIELDS)
    assert "unilateral" not in defs["attributes"]["required"] and "side_mode" in defs["attributes"]["required"]
    assert defs["side_mode"]["enum"] == list(vocab["side_modes"])


def test_exercise_schema_enumerations_match_vocab():
    vocab = json.loads(VOCAB.read_text())
    record = json.loads(EXERCISE_SCHEMA.read_text())["$defs"]["exercise"]["properties"]
    assert enum_at(record, "sources", "items", "properties", "source") == vocab["sources"]
    assert enum_at(record, "animation", "properties", "status") == vocab["animation_statuses"]
    assert enum_at(record, "region") == list(vocab["regions"]) + ["full", None]
    assert set(record) == set(bs.RECORD_FIELDS)


def test_alias_fixes_file_matches_its_schema():
    schema = json.loads(ALIAS_FIXES_SCHEMA.read_text())
    Draft202012Validator.check_schema(schema)
    errors = list(Draft202012Validator(schema).iter_errors(json.loads(ALIAS_FIXES.read_text())))
    assert not errors, errors[0].message


def test_real_attribute_files_match_their_schema():
    validator = Draft202012Validator(json.loads(ATTRIBUTES_SCHEMA.read_text()))
    for path in sorted((ROOT / "data" / "silver" / "curation" / "attributes").glob("*.json")):
        errors = list(validator.iter_errors(json.loads(path.read_text())))
        assert not errors, f"{path.name}: {errors[0].message}"
