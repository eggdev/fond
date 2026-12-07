"""Tests for equipment (props) in motion files: the schema, the validator
(scripts/validate_motions.py), the gym catalogue as a library, and the
pose_math mirror of prop contacts.

Run with:  uv run --with pytest --with jsonschema pytest tests/

Test motions are written into temporary folders only.
"""
import copy
import json
import re
import subprocess
import sys
from pathlib import Path

import pytest
from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS = ROOT / "scripts"
sys.path.insert(0, str(SCRIPTS))
import pose_math as pm  # noqa: E402
from move_library import load_library  # noqa: E402

SCHEMA = json.loads((ROOT / "schema" / "motion.schema.json").read_text())
VALIDATOR = Draft202012Validator(SCHEMA)
SILVER = ROOT / "data" / "silver" / "motions"
SAMPLES = ["deadlift", "dumbbell-box-step-over", "pull-up", "bench-press", "kettlebell-swing", "box-jump"]


def sample(move_id: str) -> dict:
    return json.loads((SILVER / f"{move_id}.json").read_text())


def schema_ok(motion: dict) -> bool:
    return not list(VALIDATOR.iter_errors(motion))


def validate(tmp_path: Path, *motions: dict) -> subprocess.CompletedProcess:
    """Run the validator on motions in a temporary folder, with a library
    file that lists exactly these moves."""
    folder = tmp_path / "motions"
    folder.mkdir(exist_ok=True)
    library = []
    for motion in motions:
        (folder / f"{motion['exercise_id']}.json").write_text(json.dumps(motion))
        library.append({"id": motion["exercise_id"], "name": motion["exercise_id"], "position": "standing",
                        "end_position": "standing", "unilateral": False, "usage": {"modes": {"reps": 1}}})
    (tmp_path / "library.json").write_text(json.dumps(library))
    return subprocess.run([sys.executable, SCRIPTS / "validate_motions.py", "--library", tmp_path / "library.json",
                           "--motions", folder], capture_output=True, text=True)


# --- Schema -----------------------------------------------------------------

def test_the_six_samples_follow_the_schema():
    for move_id in SAMPLES:
        motion = sample(move_id)
        assert schema_ok(motion), move_id
        assert motion["exercise_id"] == move_id and motion["props"]


def test_a_motion_without_props_still_follows_the_schema():
    motion = json.loads((ROOT / "data" / "motions" / "squat.json").read_text())
    assert "props" not in motion and schema_ok(motion)


@pytest.mark.parametrize("props", [
    [{"id": "bar", "type": "barbell"}],
    [{"id": "bar", "type": "pvc", "length": 1.2}],
    [{"id": "d", "type": "dumbbell", "hand": "left", "grip": "across"}],
    [{"id": "k", "type": "kettlebell", "hand": "both"}],
    [{"id": "b", "type": "ball", "radius": 0.18}, {"id": "p", "type": "plate"}],
    [{"id": "band", "type": "band", "from": "hand_l", "to": [0.5, 1.0, 0]}],
    [{"id": "box", "type": "box", "at": [0.5, 0], "size": [0.6, 0.6, 0.75]}],
    [{"id": "bench", "type": "bench", "at": [-0.35, 0]}, {"id": "step", "type": "step", "at": [1, 0]}],
    [{"id": "bar", "type": "bar", "at": [0, 2.3, 0]}, {"id": "rings", "type": "rings", "at": [1, 2.0, 0], "spread": 0.45}],
    [{"id": "bars", "type": "parallel_bars", "at": [0, 1.2, 0]}],
    [{"id": "wall", "type": "wall", "x": 0.45, "faces": "-x"}],
])
def test_the_schema_accepts_every_prop_type(props):
    motion = dict(sample("deadlift"), props=props)
    assert schema_ok(motion)


@pytest.mark.parametrize("props", [
    [],                                                             # props, when present, is not empty
    [{"id": "x", "type": "rower"}],                                 # machines are not props
    [{"id": "d", "type": "dumbbell"}],                              # a dumbbell needs a hand
    [{"id": "d", "type": "dumbbell", "hand": "both"}],              # ... one hand
    [{"type": "barbell"}],                                          # every prop has an id
    [{"id": "Bar", "type": "barbell"}],                             # ids are lower case
    [{"id": "bar", "type": "barbell", "hand": "left"}],             # a barbell is in both hands
    [{"id": "box", "type": "box"}],                                 # a box needs a place
    [{"id": "box", "type": "box", "at": [0.5, 0, 0]}],              # ... on the floor: [x, z]
    [{"id": "bar", "type": "bar", "at": [0, 2.3]}],                 # a bar needs its height
    [{"id": "wall", "type": "wall", "x": 0.4}],                     # a wall says which way it faces
    [{"id": "box", "type": "box", "at": [0.5, 0], "size": [0.6, 0, 0.75]}],  # no flat box
])
def test_the_schema_rejects_bad_props(props):
    motion = dict(sample("deadlift"), props=props)
    assert not schema_ok(motion)


@pytest.mark.parametrize("contact, ok", [
    ("ankle_l", True), ("ankle_l@box", True), ("hand_r@pull_bar", True),
    ("ankle_l@", False), ("foot_l@box", False), ("ankle_l@Box", False), ("@box", False),
])
def test_the_schema_checks_contact_names(contact, ok):
    motion = sample("box-jump")
    motion["keyframes"][0]["contacts"] = [contact]
    assert schema_ok(motion) is ok


# --- Validator ----------------------------------------------------------------

def test_the_samples_pass_the_validator_with_the_silver_option():
    result = subprocess.run([sys.executable, SCRIPTS / "validate_motions.py", "--silver"], capture_output=True, text=True)
    assert result.returncode == 0, result.stdout
    # The folder grows as animations are written; an author may leave an explained warning.
    assert re.search(r"\d+ motion files and the base poses checked: 0 errors, \d+ warnings", result.stdout), result.stdout


def test_the_silver_option_does_not_mix_with_library_options():
    result = subprocess.run([sys.executable, SCRIPTS / "validate_motions.py", "--silver", "--motions", SILVER],
                            capture_output=True, text=True)
    assert result.returncode != 0 and "--silver" in result.stderr


def test_a_hand_on_a_bar_and_a_foot_on_a_box_validate(tmp_path):
    result = validate(tmp_path, sample("pull-up"), sample("box-jump"))
    assert result.returncode == 0, result.stdout
    assert "2 motion files and the base poses checked: 0 errors, 0 warnings" in result.stdout


def test_a_hand_that_misses_the_bar_fails(tmp_path):
    motion = sample("pull-up")
    motion["props"][0]["at"][0] = 0.3      # the bar is 30 cm in front of the hands
    result = validate(tmp_path, motion)
    assert result.returncode == 1
    assert "hand_l should be at the bar but is 0.30 m from it" in result.stdout


def test_a_foot_off_the_box_top_fails(tmp_path):
    motion = sample("box-jump")
    motion["props"][0]["at"] = [1.4, 0]     # the box is far beyond the feet
    result = validate(tmp_path, motion)
    assert result.returncode == 1
    assert "ankle_l should be on the box top but is" in result.stdout


def test_a_floating_figure_fails(tmp_path):
    motion = sample("pull-up")
    # The hands no longer hang from the bar and nothing else carries the body.
    for keyframe in motion["keyframes"]:
        keyframe["contacts"] = []
    result = validate(tmp_path, motion)
    assert result.returncode == 1
    assert "keyframe 0: nothing carries the figure" in result.stdout


def test_a_wall_alone_carries_nothing(tmp_path):
    motion = sample("deadlift")
    motion["props"].append({"id": "wall", "type": "wall", "x": -0.6, "faces": "+x"})
    motion["keyframes"][0]["contacts"] = ["pelvis@wall"]
    result = validate(tmp_path, motion)
    assert result.returncode == 1
    assert "keyframe 0: nothing carries the figure" in result.stdout


def test_an_airborne_keyframe_needs_no_support(tmp_path):
    result = validate(tmp_path, sample("box-jump"))
    motion = sample("box-jump")
    assert any(k.get("airborne") and not k.get("contacts") for k in motion["keyframes"])
    assert result.returncode == 0, result.stdout


@pytest.mark.parametrize("contact, message", [
    ("ankle_l@crate", "names no prop of the file"),
    ("hand_l@bar", "a barbell is held, nothing rests on it"),
])
def test_contacts_must_name_a_static_prop(tmp_path, contact, message):
    motion = sample("deadlift")
    motion["keyframes"][0]["contacts"] = ["ankle_r", "toe_r", contact]
    result = validate(tmp_path, motion)
    assert result.returncode == 1 and message in result.stdout


def test_only_hands_hold_a_bar(tmp_path):
    motion = sample("pull-up")
    motion["keyframes"][0]["contacts"] = ["hand_l@bar", "hand_r@bar", "ankle_l@bar"]
    result = validate(tmp_path, motion)
    assert result.returncode == 1 and "only a hand holds a bar" in result.stdout


def test_a_prop_contact_in_a_file_without_props_fails(tmp_path):
    motion = json.loads((ROOT / "data" / "motions" / "squat.json").read_text())
    motion["keyframes"][0]["contacts"] = ["ankle_l@box"]
    result = validate(tmp_path, motion)
    assert result.returncode == 1 and "names a prop, but the file has no props" in result.stdout


def test_a_joint_behind_a_wall_fails(tmp_path):
    motion = sample("deadlift")
    motion["props"].append({"id": "wall", "type": "wall", "x": 0.2, "faces": "-x"})   # through the head
    result = validate(tmp_path, motion)
    assert result.returncode == 1 and "behind a wall" in result.stdout


def test_duplicate_prop_ids_fail(tmp_path):
    motion = sample("dumbbell-box-step-over")
    motion["props"][2]["id"] = motion["props"][1]["id"]
    result = validate(tmp_path, motion)
    assert result.returncode == 1 and "is used more than once" in result.stdout


def test_a_floor_contact_without_props_is_still_only_a_warning(tmp_path):
    motion = json.loads((ROOT / "data" / "motions" / "squat.json").read_text())
    motion["keyframes"][0]["contacts"] = ["head"]
    result = validate(tmp_path, motion)
    assert result.returncode == 0
    assert "warning: keyframe 0: head should touch the floor" in result.stdout


# --- Library and author helpers ------------------------------------------------

def test_the_gym_catalogue_loads_as_a_library():
    library = load_library(ROOT / "data" / "sources" / "sugarwod-catalyst" / "exercises.json", SILVER)
    for move_id in SAMPLES:
        assert library.moves[move_id]["usage"] == {"modes": {"reps": 1}}
        assert move_id in library.motion_files


def test_the_silver_tier_loads_as_a_library():
    library = load_library(ROOT / "data" / "silver" / "exercises.json", SILVER)
    for move_id in SAMPLES:
        assert move_id in library.moves and move_id in library.motion_files
    # the move is read as done in its default mode; a silver rep_s has no mode, so the tempo is not checked
    assert library.moves["pull-up"]["usage"] == {"modes": {"reps": 1}}
    assert "mode" not in library.moves["pull-up"]
    holds = [m for m in library.moves.values() if m.get("default_mode") == "hold"]
    assert holds and all(m["usage"] == {"modes": {"hold": 1}} for m in holds)


def test_the_silver_option_checks_ids_against_the_silver_tier():
    source = (SCRIPTS / "validate_motions.py").read_text()
    assert 'SILVER_LIBRARY = Path(__file__).resolve().parent.parent / "data" / "silver" / "exercises.json"' in source


def test_a_motion_named_after_a_gym_id_that_is_not_a_silver_id_fails(tmp_path):
    # double-dumbbell-box-step-over is a gym exercise merged into the silver record dumbbell-box-step-over
    folder = tmp_path / "motions"
    folder.mkdir()
    motion = dict(sample("dumbbell-box-step-over"), exercise_id="double-dumbbell-box-step-over")
    (folder / "double-dumbbell-box-step-over.json").write_text(json.dumps(motion))
    result = subprocess.run([sys.executable, SCRIPTS / "validate_motions.py", "--library",
                             ROOT / "data" / "silver" / "exercises.json", "--motions", folder],
                            capture_output=True, text=True)
    assert result.returncode == 1
    assert "unknown exercise id double-dumbbell-box-step-over" in result.stdout


def test_mirroring_a_prop_contact_keeps_the_prop():
    assert pm.mirror_name("hand_l@bar") == "hand_r@bar"
    assert pm.mirror_name("pelvis@bench") == "pelvis@bench"
    keyframe = {"t": 0, "base": "dead_hang", "contacts": ["hand_l@bar", "ankle_r"]}
    assert pm.mirror_keyframe(keyframe, 0.5)["contacts"] == ["hand_r@bar", "ankle_l"]


def test_the_new_base_poses_are_there_and_the_old_ones_unchanged():
    poses = json.loads((ROOT / "data" / "motions" / "base_poses.json").read_text())["poses"]
    new = {"dead_hang", "pull_up_top", "handstand", "wall_handstand", "bench_supine", "bench_seated",
           "straight_arm_support", "front_rack", "overhead_lockout", "deadlift_start"}
    assert new <= set(poses)
    assert poses["standing"]["joints"]["pelvis"] == [0, 0.929, 0]
    assert len(poses) == 62
    assert copy.deepcopy(poses["dead_hang"]["contacts"]) == []
