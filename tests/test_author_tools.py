"""Tests for the authors' helpers: scripts/pose_math.py, scripts/video_frame_sheet.py
and the rep_s check in scripts/validate_motions.py.

Run with:  uv run --with pytest --with jsonschema pytest tests/

Cards and motions are written into temporary folders only.
"""
import json
import math
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS = ROOT / "scripts"
sys.path.insert(0, str(SCRIPTS))
import pose_math as pm  # noqa: E402
import validate_motions as vm  # noqa: E402

MOVES = ROOT / "data" / "sources" / "mobility-bundle" / "moves"


def dist(a, b):
    return math.dist(a, b)


def test_bone_lengths_come_from_the_engine():
    script = "process.stdout.write(JSON.stringify(require(process.argv[1]).BONES))"
    engine = json.loads(subprocess.run(["node", "-e", script, str(ROOT / "player" / "motion.js")],
                                       capture_output=True, text=True, check=True).stdout)
    assert pm.bones() == {joint: (parent, length) for joint, parent, length in engine}
    assert pm.length("chest") == 0.45 and pm.length("hand_l") == 0.27


def test_place_uses_the_bone_length_and_direction():
    shoulder = [0, 1.379, -0.18]
    elbow = pm.place(shoulder, "elbow_l", pm.direction(0, -90))
    assert elbow == [0, round(1.379 - 0.29, 3), -0.18]
    elbow = pm.place(shoulder, "elbow_l", [1, 1, 0])
    assert dist(elbow, shoulder) == pytest.approx(0.29, abs=0.002)
    assert elbow[0] == pytest.approx(elbow[1] - 1.379, abs=0.002)
    assert pm.direction(90) == pytest.approx([0, 0, 1], abs=1e-9)


def test_limb_bends_toward_the_hint_and_keeps_lengths():
    hip, ankle = [0, 0.929, -0.09], [0.2, 0.3, -0.1]
    knee, end = pm.limb(hip, ankle, "knee_l", "ankle_l", [1, 0, 0])
    assert end == ankle
    assert dist(knee, hip) == pytest.approx(0.44, abs=0.002)
    assert dist(knee, ankle) == pytest.approx(0.42, abs=0.002)
    assert knee[0] > 0.2  # bent forward
    knee_back, _ = pm.limb(hip, ankle, "knee_l", "ankle_l", [-1, 0, 0])
    assert knee_back[0] < knee[0]
    # Out of reach: a straight limb toward the target.
    knee, end = pm.limb(hip, [0, -1, -0.09], "knee_l", "ankle_l", [1, 0, 0])
    assert end == pytest.approx([0, round(0.929 - 0.86, 3), -0.09], abs=0.002)


def test_turn_upper_body_keeps_lengths_and_legs():
    joints = pm.full_joints({"base": "standing"})
    turned = pm.turn_upper_body(joints, turn=90)
    assert turned["shoulder_l"][0] == pytest.approx(-0.18, abs=0.002)  # left shoulder goes back
    for name in ("pelvis", "hip_l", "knee_r", "toe_l"):
        assert turned[name] == pytest.approx(joints[name], abs=0.001)
    assert pm.bone_errors(turned) == []
    leaned = pm.turn_upper_body(joints, lean=30)
    assert leaned["chest"][0] == pytest.approx(0.45 * math.sin(math.radians(30)), abs=0.002)
    bent = pm.turn_upper_body(joints, side=20)
    assert bent["chest"][2] < 0  # toward the figure's left


def test_mirror_swaps_sides_and_is_its_own_inverse():
    joints = pm.full_joints({"base": "high_lunge"})
    mirrored = pm.mirror_joints(joints)
    assert mirrored["knee_r"] == pytest.approx([joints["knee_l"][0], joints["knee_l"][1], -joints["knee_l"][2]])
    twice = pm.mirror_joints(mirrored)
    assert all(twice[k] == pytest.approx(v, abs=0.001) for k, v in joints.items())
    keyframe = {"t": 0.25, "base": "high_lunge", "joints": {"hand_l": [0.3, 1.2, -0.3]}, "ease": "linear"}
    out = pm.mirror_keyframe(keyframe, 0.75)
    assert out["t"] == 0.75 and out["ease"] == "linear"
    assert out["joints"]["hand_r"] == [0.3, 1.2, 0.3]
    # The base pose's contacts without the moved joint, mirrored.
    assert sorted(out["contacts"]) == sorted(["ankle_r", "toe_r", "toe_l"])


def mirror_motion():
    """A `both` cycle with only its left half written."""
    return {
        "exercise_id": "kneeling-torso-twists",
        "note": "Test: the chest turns left, back to the middle; the right half comes from pose_math mirror.",
        "sides": "both", "loop": "cycle", "cycle_s": 2.1, "camera": "front",
        "keyframes": [
            {"t": 0, "base": "kneeling"},
            {"t": 0.25, "base": "kneeling", "joints": pm.turn_upper_body(pm.full_joints({"base": "kneeling"}), turn=50)},
        ],
    }


def test_mirrored_second_half_passes_the_validator(tmp_path):
    moves, motions = tmp_path / "moves", tmp_path / "motions"
    moves.mkdir()
    motions.mkdir()
    shutil.copy(MOVES / "kneeling-torso-twists.json", moves)
    motion = mirror_motion()
    path = motions / "kneeling-torso-twists.json"
    path.write_text(json.dumps(motion))
    result = subprocess.run([sys.executable, SCRIPTS / "pose_math.py", "mirror", path, "--full"],
                            capture_output=True, text=True, check=True)
    keyframes = json.loads(result.stdout)
    assert [k["t"] for k in keyframes] == [0, 0.25, 0.5, 0.75]
    path.write_text(json.dumps(dict(motion, keyframes=keyframes)))
    result = subprocess.run([sys.executable, SCRIPTS / "validate_motions.py", "--library", moves, "--motions", motions],
                            capture_output=True, text=True)
    assert result.returncode == 0, result.stdout
    assert "1 motion files and the base poses checked: 0 errors, 0 warnings" in result.stdout


def test_rep_s_and_cycle_s():
    card = {"rep_s": 4, "mode": "reps", "unilateral": False}
    motion = {"loop": "cycle", "sides": "none", "cycle_s": 4}
    assert vm.expected_cycle_s(motion, card) == 4
    assert vm.expected_cycle_s(dict(motion, sides="one"), card) == 2
    assert vm.expected_cycle_s(dict(motion, sides="both"), card) == 4
    assert vm.expected_cycle_s(dict(motion, sides="one"), dict(card, unilateral=True)) == 4
    assert vm.expected_cycle_s(dict(motion, sides="both"), dict(card, unilateral=True)) == 8
    assert vm.expected_cycle_s(motion, dict(card, mode="hold", rep_s=None)) is None
    assert vm.expected_cycle_s(motion, {"usage": {}, "unilateral": False}) is None  # a first-library move
    assert vm.rep_findings(dict(motion, cycle_s=4.6), card) == []
    assert "cycle_s 6 does not match the card" in vm.rep_findings(dict(motion, cycle_s=6), card)[0]
    assert "gives 4 s" in vm.rep_findings(dict(motion, cycle_s=6), card)[0]
    # Exactly 20 percent off passes, also when the float sum is a hair over.
    assert vm.rep_findings(dict(motion, cycle_s=3.6), dict(card, rep_s=3)) == []
    # A pulse card's rep_s is one pulse, played at pulse.cycle_s (default 0.8 s).
    pulse_card = dict(card, mode="pulse", rep_s=1.6)
    assert vm.rep_findings(dict(motion, pulse={"cycle_s": 1.5}), pulse_card) == []
    assert "pulse.cycle_s 0.8 does not match" in vm.rep_findings(motion, pulse_card)[0]


def test_rep_s_is_checked_through_a_chain_of_reuse(tmp_path):
    """A card that uses a mobility move's motion, which uses a first-library
    motion, is checked against the motion it ends at."""
    moves, motions = tmp_path / "moves", tmp_path / "motions"
    moves.mkdir()
    motions.mkdir()
    library_motion = json.loads((ROOT / "data" / "motions" / "cat-cow.json").read_text())
    for move_id, rep_s, source, same_as in (
            ("cat-cow-stretch", library_motion["cycle_s"], "library", {"library_id": "cat-cow", "mobility_id": None}),
            ("cat-cow-hold-and-arch", 2 * library_motion["cycle_s"], "mobility",
             {"library_id": None, "mobility_id": "cat-cow-stretch"})):
        card = json.loads((MOVES / "cat-cow-stretch.json").read_text())
        card.update(id=move_id, rep_s=rep_s, animation=dict(card["animation"], motion=source), same_as=same_as)
        (moves / f"{move_id}.json").write_text(json.dumps(card))
    result = subprocess.run([sys.executable, SCRIPTS / "validate_motions.py", "--library", moves, "--motions", motions],
                            capture_output=True, text=True)
    assert "ok    cat-cow-stretch (uses data/motions/cat-cow.json)" in result.stdout
    assert "WARN  cat-cow-hold-and-arch (uses data/motions/cat-cow.json)" in result.stdout
    assert f"cycle_s {library_motion['cycle_s']:g} does not match the card" in result.stdout


# The knee check. Each pose moves only the left leg of a base pose; the
# figure is checked as the hold of a real card in a temporary library.
def backward_knee():
    """Standing, the left knee bent 20 degrees backward (hyperextended)."""
    hip = pm.full_joints({"base": "standing"})["hip_l"]
    knee, ankle = pm.limb(hip, [hip[0], round(hip[1] - 0.847, 3), hip[2]], "knee_l", "ankle_l", [-1, 0, 0])
    return "standing", {"knee_l": knee, "ankle_l": ankle, "toe_l": [ankle[0] + 0.16, ankle[1] - 0.03, ankle[2]]}


def fire_hydrant():
    """On all fours, the bent left knee lifted out to the side a little above
    the hip, the shin level behind the knee."""
    hip = pm.full_joints({"base": "all_fours"})["hip_l"]
    knee = pm.place(hip, "knee_l", [0, 0.3, -1])
    ankle = pm.place(knee, "ankle_l", [-1, 0, 0])
    return "all_fours", {"knee_l": knee, "ankle_l": ankle, "toe_l": pm.place(ankle, "toe_l", [0, -1, 0])}


def figure_four():
    """On the back with the right leg in tabletop, the left ankle crossed over
    the right knee and the left knee dropped out to the side."""
    joints = pm.full_joints({"base": "supine_tabletop"})
    right_knee = joints["knee_r"]
    target = [right_knee[0] - 0.03, right_knee[1] + 0.04, right_knee[2] + 0.06]
    knee, ankle = pm.limb(joints["hip_l"], target, "knee_l", "ankle_l", [0.4, 0.6, -1])
    return "supine_tabletop", {"knee_l": knee, "ankle_l": ankle, "toe_l": pm.place(ankle, "toe_l", [0.5, 0.8, 0])}


def knee_bends(base: str, joints: dict) -> dict:
    """The engine's old measure and the validator's measure of one pose."""
    script = ("const M=require(process.argv[1]);const {kneeBends}=require(process.argv[2]);"
              "const P=require(process.argv[3]).poses;const [base,joints]=JSON.parse(process.argv[4]);"
              "const pose=M.normalizePose(M.resolveKeyframe({t:0,base,joints},P),0);"
              "process.stdout.write(JSON.stringify({engine:M.kneeBends(pose),check:kneeBends(pose)}))")
    result = subprocess.run(["node", "-e", script, str(ROOT / "player" / "motion.js"),
                             str(ROOT / "player" / "motion_cli.js"), str(ROOT / "data" / "motions" / "base_poses.json"),
                             json.dumps([base, joints])], capture_output=True, text=True, check=True)
    return json.loads(result.stdout)


def validate_hold(tmp_path, base: str, joints: dict):
    moves, motions = tmp_path / "moves", tmp_path / "motions"
    moves.mkdir()
    motions.mkdir()
    shutil.copy(MOVES / "table-top-dog-wee.json", moves)
    motion = {"exercise_id": "table-top-dog-wee", "note": "Test pose for the knee check.", "sides": "one",
              "loop": "hold", "cycle_s": 4.5, "keyframes": [{"t": 0, "base": base, "joints": joints}]}
    (motions / "table-top-dog-wee.json").write_text(json.dumps(motion))
    return subprocess.run([sys.executable, SCRIPTS / "validate_motions.py", "--library", moves, "--motions", motions],
                          capture_output=True, text=True)


def test_a_knee_that_bends_backward_is_an_error(tmp_path):
    base, joints = backward_knee()
    bends = knee_bends(base, joints)
    # In the plane across the hip axis the check measures what the engine does.
    assert bends["check"]["left"] == pytest.approx(bends["engine"]["left"], abs=0.01)
    assert bends["check"]["left"] == pytest.approx(-20, abs=1.5)
    result = validate_hold(tmp_path, base, joints)
    assert result.returncode == 1
    assert "error: keyframe 0: the left knee bends backward by 20 degrees" in result.stdout


@pytest.mark.parametrize("pose", [fire_hydrant, figure_four])
def test_a_thigh_turned_out_is_not_a_backward_knee(tmp_path, pose):
    base, joints = pose()
    bends = knee_bends(base, joints)
    assert bends["engine"]["left"] < vm.KNEE_BACKWARD_LIMIT_DEG  # the old false error
    assert bends["check"]["left"] > 0
    result = validate_hold(tmp_path, base, joints)
    assert "knee bends backward" not in result.stdout
    assert result.returncode == 0, result.stdout


def test_frame_sheet_refuses_an_output_inside_the_project():
    result = subprocess.run(["uv", "run", SCRIPTS / "video_frame_sheet.py", "--clip", "x", "--out", ROOT / "scratch"],
                            capture_output=True, text=True)
    assert result.returncode == 2
    assert "--out must be outside the project" in result.stderr


def downloaded_clip() -> str:
    manifest_path = ROOT / "data" / "sources" / "mobility-bundle" / "videos" / "manifest.json"
    manifest = json.loads(manifest_path.read_text()) if manifest_path.exists() else {}
    for clip, entry in sorted(manifest.items()):
        if entry.get("status") == "ok" and (manifest_path.parent / f"{clip}.mp4").exists():
            return clip
    pytest.skip("no clip downloaded yet")


def frame_sheet(*args):
    return subprocess.run(["uv", "run", SCRIPTS / "video_frame_sheet.py", *map(str, args)],
                          capture_output=True, text=True)


def test_frame_sheet_from_a_downloaded_clip(tmp_path):
    clip = downloaded_clip()
    result = frame_sheet("--clip", clip, "--start", 1, "--end", 2, "--step", 0.25, "--columns", 2,
                         "--width", 120, "--crop", "0,0.5,1,1", "--out", tmp_path, "--name", "sheet.jpg")
    assert result.returncode == 0, result.stderr
    assert result.stdout.splitlines()[1].endswith(": 1 1.25 1.5 1.75 2")
    data = (tmp_path / "sheet.jpg").read_bytes()
    assert data[:2] == b"\xff\xd8"  # a JPEG
    result = frame_sheet("--clip", clip, "--times", 9999, "--out", tmp_path)
    assert result.returncode == 1 and "outside the clip" in result.stderr
