"""Tests for `validate_motions.py --sampled`: the sampled check's findings
are warnings, they appear only with the option, and they never change the
exit code or the output of the existing checks. The motions are the small
fixtures in tests/fixtures/sampled/ (see tests/sampled_check.test.js)."""
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS = ROOT / "scripts"
FIXTURES = ROOT / "tests" / "fixtures" / "sampled"


def validate(tmp_path: Path, names: list[str], *options: str) -> subprocess.CompletedProcess:
    folder = tmp_path / "motions"
    folder.mkdir(exist_ok=True)
    library = []
    for name in names:
        motion = json.loads((FIXTURES / f"{name}.json").read_text())
        (folder / f"{name}.json").write_text(json.dumps(motion))
        library.append({"id": name, "name": name, "position": "standing", "end_position": "standing",
                        "unilateral": motion["sides"] != "none", "usage": {"modes": {"reps": 1}}})
    (tmp_path / "library.json").write_text(json.dumps(library))
    return subprocess.run([sys.executable, SCRIPTS / "validate_motions.py", "--library", tmp_path / "library.json",
                           "--motions", folder, *options], capture_output=True, text=True)


def test_sampled_findings_are_warnings_only_with_the_option(tmp_path):
    plain = validate(tmp_path, ["foot-drags", "foot-lifted"])
    sampled = validate(tmp_path, ["foot-drags", "foot-lifted"], "--sampled")
    assert plain.returncode == 0 and sampled.returncode == 0
    assert "sampled" not in plain.stdout
    drag = [line for line in sampled.stdout.splitlines() if "kind 2 drag" in line]
    assert len(drag) == 1 and drag[0].strip().startswith("warning: sampled:")
    assert "of the cycle" in drag[0]
    assert "sampled check: 1 of 2 files with findings: 1 kind 2 (drag)" in sampled.stdout
    # Without the sampled warnings, the report is the same as without the option.
    kept = [line for line in sampled.stdout.splitlines() if "sampled" not in line]
    assert [line for line in kept if not line.startswith("2 motion files")] == \
        [line for line in plain.stdout.splitlines() if not line.startswith("2 motion files")]


def test_sampled_json_is_written(tmp_path):
    out = tmp_path / "sampled.json"
    result = validate(tmp_path, ["knee-backward", "standing-hold"], "--sampled", "--sampled-json", str(out))
    assert result.returncode == 1  # the keyframe check fails the backward knee, as before
    data = json.loads(out.read_text())
    assert set(data["files"]) == {"knee-backward", "standing-hold"}
    assert [f["kind"] for f in data["files"]["knee-backward"]["findings"]] == [3]
    assert data["files"]["standing-hold"]["findings"] == []
    assert data["thresholds"]["KNEE_BACKWARD_DEG"] > 0


def test_sampled_json_needs_sampled(tmp_path):
    result = validate(tmp_path, ["standing-hold"], "--sampled-json", str(tmp_path / "x.json"))
    assert result.returncode == 2 and "--sampled-json needs --sampled" in result.stderr
