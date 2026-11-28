"""Tests for the second move library: move cards, --library and --motions.

Run with:  uv run --with pytest --with jsonschema pytest tests/

Every test writes its cards and motions into a temporary folder; nothing is
written into data/. The validators run with this Python (it has jsonschema);
the preview runs through uv, because it needs pillow.
"""
import json
import subprocess
import sys
from pathlib import Path

import pytest
from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS = ROOT / "scripts"
CLI = ROOT / "player" / "motion_cli.js"
SOURCE = json.loads((ROOT / "data" / "sources" / "mobility-bundle" / "exercises.json").read_text())
EXERCISES = {e["id"]: e for e in SOURCE}
CARD_SCHEMA = json.loads((ROOT / "schema" / "mobility_move.schema.json").read_text())

MOVE = "pelvic-tilts"
MOTION = {
    "exercise_id": MOVE,
    "note": "Test motion: from lying with the knees bent, the hips lift and lower.",
    "sides": "none",
    "loop": "pingpong",
    "cycle_s": 3,
    "keyframes": [{"t": 0, "base": "supine_knees_bent"}, {"t": 1, "base": "bridge"}],
}


def card(move_id=MOVE, **changes):
    """A valid card for a real mobility exercise, with some fields changed."""
    base = {
        "id": move_id,
        "name": "Pelvic Tilts",
        "kind": "mobility",
        "position": "supine",
        "end_position": "supine",
        "targets": ["lower_back", "core"],
        "unilateral": False,
        "description": "Lie on the back with bent knees. Press the low back down, then let it arch a little, "
                       "moving only the pelvis.",
        "cues": ["Keep the feet flat"],
        "mode": "reps",
        "rep_s": 3,
        "equipment": [],
        "videos": [EXERCISES[move_id]["videos"][0]["id"]] if move_id in EXERCISES else ["0" * 32],
        "animation": {"status": "approximate", "motion": "own", "limits": "The figure cannot curve the low back."},
        "same_as": {"library_id": None, "mobility_id": None},
        "confidence": "low",
        "notes": "",
    }
    base.update(changes)
    return base


@pytest.fixture
def lib(tmp_path):
    """An empty card library: (moves folder, motions folder)."""
    moves, motions = tmp_path / "moves", tmp_path / "motions"
    moves.mkdir()
    motions.mkdir()
    return moves, motions


def write(folder: Path, name: str, document):
    (folder / f"{name}.json").write_text(json.dumps(document, indent=2))


def run(*args, python=True):
    command = ([sys.executable] if python else ["uv", "run"]) + [str(a) for a in args]
    return subprocess.run(command, capture_output=True, text=True, cwd=ROOT)


def validate_motions(moves, motions, *ids):
    return run(SCRIPTS / "validate_motions.py", *ids, "--library", moves, "--motions", motions)


def validate_cards(moves, motions, *ids):
    return run(SCRIPTS / "validate_mobility_moves.py", *ids, "--moves", moves, "--motions", motions)


def preview(moves, motions, *args):
    return run(SCRIPTS / "preview_motion.py", *args, "--library", moves, "--motions", motions, python=False)


def test_valid_card_and_motion_pass(lib, tmp_path):
    moves, motions = lib
    write(moves, MOVE, card())
    write(motions, MOVE, MOTION)
    result = validate_cards(moves, motions)
    assert result.returncode == 0, result.stdout
    assert "with a valid card:   1" in result.stdout
    result = validate_motions(moves, motions)
    assert result.returncode == 0, result.stdout
    assert f"ok    {MOVE}.json" in result.stdout
    assert "1 motion files and the base poses checked: 0 errors, 0 warnings" in result.stdout
    out = tmp_path / "out"
    result = preview(moves, motions, MOVE, "--out", out)
    assert result.returncode == 0, result.stderr
    assert (out / f"{MOVE}.png").exists()
    result = preview(moves, motions, MOVE, "--numbers")
    assert result.returncode == 0, result.stderr
    assert "keyframe 1  t 1  base bridge" in result.stdout


def test_unknown_id_fails(lib):
    moves, motions = lib
    write(moves, "not-a-move", card("not-a-move"))
    result = validate_cards(moves, motions)
    assert result.returncode == 1
    assert "unknown exercise id not-a-move" in result.stdout
    # A motion file without a card is rejected by both validators.
    write(motions, MOVE, MOTION)
    result = validate_motions(moves, motions, MOVE)
    assert result.returncode == 1
    assert f"unknown exercise id {MOVE}" in result.stdout
    assert "has no card" in validate_cards(moves, motions, MOVE).stdout


def test_video_of_another_exercise_fails(lib):
    moves, motions = lib
    write(moves, MOVE, card(videos=[EXERCISES["cat-cow"]["videos"][0]["id"]]))
    write(motions, MOVE, MOTION)
    result = validate_cards(moves, motions)
    assert result.returncode == 1
    assert "is not a video of pelvic-tilts" in result.stdout


def test_card_that_breaks_the_schema_is_rejected_by_every_tool(lib, tmp_path):
    moves, motions = lib
    write(moves, MOVE, card(position="squatting"))
    write(motions, MOVE, MOTION)
    for result in (validate_cards(moves, motions), validate_motions(moves, motions),
                   preview(moves, motions, MOVE, "--out", tmp_path)):
        assert result.returncode == 1
        assert "position" in result.stdout + result.stderr
        assert "squatting" in result.stdout + result.stderr
    result = subprocess.run(["node", CLI, "motion", MOVE, "--library", moves, "--motions", motions],
                            capture_output=True, text=True)
    assert result.returncode == 1
    assert "card pelvic-tilts.json: position" in result.stderr


def test_reused_library_motion_works(lib, tmp_path):
    moves, motions = lib
    write(moves, "cat-cow", card(
        "cat-cow", name="Cat Cow", position="all_fours", end_position="all_fours", mode="flow", rep_s=5,
        animation={"status": "done", "motion": "library", "limits": ""},
        same_as={"library_id": "cat-cow", "mobility_id": None}))
    # Another name for the same movement uses it in turn.
    write(moves, "cat-cows", card(
        "cat-cows", name="Cat Cows", position="all_fours", end_position="all_fours", mode="flow", rep_s=5,
        animation={"status": "done", "motion": "mobility", "limits": ""},
        same_as={"library_id": None, "mobility_id": "cat-cow"}))
    assert validate_cards(moves, motions).returncode == 0
    result = validate_motions(moves, motions)
    assert result.returncode == 0, result.stdout
    assert "ok    cat-cow (uses data/motions/cat-cow.json)" in result.stdout
    assert "ok    cat-cows (uses data/motions/cat-cow.json)" in result.stdout
    out = tmp_path / "out"
    assert preview(moves, motions, "cat-cows", "--out", out).returncode == 0
    assert (out / "cat-cows.png").exists()
    result = preview(moves, motions, "--transition", "cat-cow", "cat-cows", "--out", out)
    assert result.returncode == 0, result.stderr
    assert (out / "transition__cat-cow__cat-cows.png").exists()


def test_broken_reuse_is_reported(lib):
    moves, motions = lib
    loop_a = card("cat-cow", animation={"status": "done", "motion": "mobility", "limits": ""},
                  same_as={"library_id": None, "mobility_id": "cat-cows"})
    loop_b = card("cat-cows", animation={"status": "done", "motion": "mobility", "limits": ""},
                  same_as={"library_id": None, "mobility_id": "cat-cow"})
    write(moves, "cat-cow", loop_a)
    write(moves, "cat-cows", loop_b)
    write(moves, MOVE, card(animation={"status": "done", "motion": "library", "limits": ""},
                            same_as={"library_id": "cat-cow", "mobility_id": None}))
    write(motions, MOVE, MOTION)
    result = validate_cards(moves, motions)
    assert result.returncode == 1
    assert "goes round in a circle" in result.stdout
    assert "uses another move's motion (animation.motion library); keep one" in result.stdout
    assert validate_motions(moves, motions).returncode == 1


def test_copied_text_is_caught(lib):
    moves, motions = lib
    tip = EXERCISES["deep-squat-shifts"]["tips_source"][0]
    write(moves, MOVE, card(cues=[tip.upper() + "!"]))
    write(motions, MOVE, MOTION)
    result = validate_cards(moves, motions)
    assert result.returncode == 1
    assert "cue 1 copies the coach's text of deep-squat-shifts" in result.stdout
    # Seven shared words in a row are allowed; eight are not.
    words = tip.split()
    write(moves, MOVE, card(description="The figure does this: " + " ".join(words[:7]) + " and more."))
    assert validate_cards(moves, motions).returncode == 0
    write(moves, MOVE, card(description="The figure does this: " + " ".join(words[:8]) + " and more."))
    assert validate_cards(moves, motions).returncode == 1


def test_animation_status_rules(lib):
    moves, motions = lib
    write(moves, MOVE, card())  # approximate, own, but no motion file
    assert "there is no motion file" in validate_cards(moves, motions).stdout
    write(moves, MOVE, card(animation={"status": "none", "motion": None, "limits": ""}))
    assert "say why in animation.limits" in validate_cards(moves, motions).stdout
    # A card without animation is not a missing motion file.
    result = validate_motions(moves, motions, MOVE)
    assert result.returncode == 0, result.stdout
    assert f"none  {MOVE}: the card has no animation" in result.stdout
    assert "file not found" not in result.stdout
    assert "0 motion files and the base poses checked (1 without animation): 0 errors" in result.stdout
    write(moves, MOVE, card(mode="hold"))
    assert "rep_s must be null for a hold" in validate_cards(moves, motions).stdout


def test_node_schema_check_agrees_with_jsonschema():
    """The small schema check in motion_cli.js finds the same broken fields."""
    broken = [
        card(),
        card(kind="yoga"),
        card(targets=[]),
        card(cues=["a", "b", "c", "d"]),
        card(rep_s=0),
        card(videos=["abc"]),
        card(extra=1),
        dict((k, v) for k, v in card().items() if k != "notes"),
        card(animation={"status": "done", "motion": "copy", "limits": ""}),
        card(same_as={"library_id": "Cat Cow", "mobility_id": None}),
    ]
    script = ("const {schemaErrors}=require(process.argv[1]);const s=require(process.argv[2]);"
              "const cards=JSON.parse(require('fs').readFileSync(0,'utf8'));"
              "process.stdout.write(JSON.stringify(cards.map(c=>schemaErrors(c,s,s).length>0)))")
    result = subprocess.run(["node", "-e", script, str(CLI), str(ROOT / "schema" / "mobility_move.schema.json")],
                            input=json.dumps(broken), capture_output=True, text=True, check=True)
    validator = Draft202012Validator(CARD_SCHEMA)
    assert json.loads(result.stdout) == [not validator.is_valid(c) for c in broken]
    assert json.loads(result.stdout) == [False] + [True] * (len(broken) - 1)


def test_default_behaviour_is_unchanged():
    files = sorted(p for p in (ROOT / "data" / "motions").glob("*.json") if p.name != "base_poses.json")
    result = run(SCRIPTS / "validate_motions.py")
    assert result.returncode == 0, result.stdout
    assert f"{len(files)} motion files and the base poses checked: 0 errors, 0 warnings" in result.stdout
    assert "(uses" not in result.stdout
    check = json.loads(subprocess.run(["node", CLI, "check"], capture_output=True, text=True, check=True).stdout)
    assert list(check["motions"]) == sorted(p.stem for p in files)
    explicit = subprocess.run(["node", CLI, "motion", "side-plank", "--side", "side_b"],
                              capture_output=True, text=True, check=True).stdout
    default = subprocess.run(["node", CLI, "motion", "side-plank", "--side", "side_b", "--library",
                              ROOT / "data" / "exercises.json", "--motions", ROOT / "data" / "motions"],
                             capture_output=True, text=True, check=True).stdout
    assert explicit == default
