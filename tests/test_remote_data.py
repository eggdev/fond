"""Tests for scripts/remote_data.py: push, status, verify and pull against a local folder that stands in for the
R2 bucket (FOND_REMOTE_URL), on a small project tree in a temporary folder (FOND_PROJECT_ROOT).

Run with:  uv run --with pytest --with jsonschema pytest tests/test_remote_data.py

Needs rclone; the tests are skipped without it. Nothing outside the temporary folders is read or written.
"""
import os
import plistlib
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
TOOL = ROOT / "scripts" / "remote_data.py"
RCLONE = shutil.which("rclone") or next((p for p in ("/opt/homebrew/bin/rclone", "/usr/local/bin/rclone")
                                         if Path(p).exists()), None)
pytestmark = pytest.mark.skipif(RCLONE is None, reason="rclone is not installed")

FILES = {
    "data/catalog.json": "{}\n",
    "data/sources/bundle/videos/clip.mp4": "not really a video\n",
    "sessions/2026-11-18/log.json": '{"done": true}\n',
    "profile/equipment.json": '{"items": []}\n',
    "workouts/w1.json": '{"steps": []}\n',
}
JUNK = ["data/.DS_Store", "data/__pycache__/m.cpython-313.pyc", "data/tool.pyc", "profile/.DS_Store"]
OUTSIDE = ["player/index.html", "scripts/x.py"]


@pytest.fixture
def env(tmp_path):
    project = tmp_path / "project"
    for rel, text in FILES.items():
        (project / rel).parent.mkdir(parents=True, exist_ok=True)
        (project / rel).write_text(text)
    for rel in JUNK + OUTSIDE:
        (project / rel).parent.mkdir(parents=True, exist_ok=True)
        (project / rel).write_text("junk\n")
    values = {**os.environ, "FOND_PROJECT_ROOT": str(project), "FOND_REMOTE_URL": str(tmp_path / "remote"),
              "FOND_REMOTE_CONFIG": str(tmp_path / "no-config.env"), "FOND_REMOTE_STATE": str(tmp_path / "state"),
              "FOND_REMOTE_LOG_DIR": str(tmp_path / "logs"), "FOND_RCLONE": RCLONE}
    return {"project": project, "remote": tmp_path / "remote", "tmp": tmp_path, "vars": values}


def run(env, *args, extra=None):
    return subprocess.run([sys.executable, str(TOOL), *args], capture_output=True, text=True,
                          env={**env["vars"], **(extra or {})})


def remote_files(env, prefix="current"):
    top = env["remote"] / prefix
    return sorted(p.relative_to(top).as_posix() for p in top.rglob("*") if p.is_file()) if top.exists() else []


def history(env):
    top = env["remote"] / "history"
    return sorted(p.relative_to(top).as_posix() for p in top.rglob("*") if p.is_file()) if top.exists() else []


def test_push_copies_the_four_folders_without_junk(env):
    result = run(env, "push")
    assert result.returncode == 0, result.stderr
    assert remote_files(env) == sorted(FILES)
    assert "copied 5 files" in result.stdout and "no remote file was replaced" in result.stdout
    assert "  data/: 2 files" in result.stdout and "  sessions/: 1 file" in result.stdout
    assert history(env) == []


def test_second_push_copies_nothing(env):
    run(env, "push")
    os.utime(env["project"] / "data/catalog.json", (1, 1))  # a new modtime alone is not a change
    result = run(env, "push")
    assert result.returncode == 0
    assert "copied 0 files" in result.stdout and history(env) == []


def test_changed_file_keeps_old_remote_copy_in_history(env):
    run(env, "push")
    (env["project"] / "data/catalog.json").write_text('{"new": 1}\n')
    result = run(env, "push")
    assert result.returncode == 0
    assert "copied 1 file" in result.stdout and "kept the replaced remote copy of 1 file" in result.stdout
    assert (env["remote"] / "current/data/catalog.json").read_text() == '{"new": 1}\n'
    [old] = history(env)
    assert old.endswith("/data/catalog.json") and old.split("/")[0].endswith("Z")
    assert (env["remote"] / "history" / old).read_text() == "{}\n"
    # A second change gets its own history folder; the first old version stays.
    (env["project"] / "data/catalog.json").write_text('{"new": 2}\n')
    run(env, "push")
    assert len(history(env)) == 2


def test_push_dry_run_changes_nothing(env):
    result = run(env, "push", "--dry-run")
    assert result.returncode == 0
    assert "would copy 5 files" in result.stdout and remote_files(env) == []


def test_push_one_path(env):
    result = run(env, "push", "data/sources")
    assert result.returncode == 0
    assert remote_files(env) == ["data/sources/bundle/videos/clip.mp4"]


def test_local_deletion_leaves_the_remote_copy(env):
    run(env, "push")
    (env["project"] / "data/sources/bundle/videos/clip.mp4").unlink()
    result = run(env, "push")
    assert result.returncode == 0 and "copied 0 files" in result.stdout
    assert "data/sources/bundle/videos/clip.mp4" in remote_files(env)
    status = run(env, "status")
    assert status.returncode == 0
    assert "remote only (kept on the remote; not on this Mac): 1 file (19 B)" in status.stdout
    assert "  data/sources/bundle/videos/clip.mp4" in status.stdout
    assert "local only (not pushed yet): 0 files" in status.stdout


def test_status_reports_local_only_and_changed(env):
    run(env, "push")
    (env["project"] / "workouts/w2.json").write_text("{}\n")
    (env["project"] / "profile/equipment.json").write_text('{"items": ["bike"]}\n')
    result = run(env, "status")
    assert result.returncode == 0
    lines = result.stdout.splitlines()
    assert "local only (not pushed yet): 1 file (3 B)" in lines and "  workouts/w2.json" in lines
    assert any(line.startswith("changed (push keeps the remote copy under history/): 1 file") for line in lines)
    assert "  profile/equipment.json" in lines
    assert "same: 4 files" in result.stdout
    assert history(env) == [] and "workouts/w2.json" not in remote_files(env)  # status changes nothing


def test_verify_passes_when_equal(env):
    run(env, "push")
    result = run(env, "verify", "data", "sessions")
    assert result.returncode == 0, result.stdout + result.stderr
    assert "verified 3 files" in result.stdout and "(3 by MD5, 0 by download)" in result.stdout
    forced = run(env, "verify", "data", "--download")
    assert forced.returncode == 0 and "(0 by MD5, 2 by download)" in forced.stdout


def test_verify_fails_when_remote_file_is_corrupted_or_missing(env):
    run(env, "push")
    clip = env["remote"] / "current/data/sources/bundle/videos/clip.mp4"
    clip.write_text("NOT REALLY A VIDEO\n")  # same size, other bytes
    result = run(env, "verify", "data")
    assert result.returncode == 1
    assert "different on the remote (MD5): 1 file" in result.stdout and "verify FAILED" in result.stdout
    assert run(env, "verify", "data", "--download").returncode == 1
    clip.unlink()
    result = run(env, "verify", "data")
    assert result.returncode == 1
    assert "missing on the remote: 1 file" in result.stdout and "  data/sources/bundle/videos/clip.mp4" in result.stdout


def test_verify_before_any_push_fails(env):
    result = run(env, "verify", "data")
    assert result.returncode != 0 and "verified" not in result.stdout


def test_verify_without_remote_hashes_compares_by_download(env):
    """A crypt remote has no hashes: a plain rclone check would compare sizes only and pass."""
    obscured = subprocess.run([RCLONE, "obscure", "test-password"], capture_output=True, text=True).stdout.strip()
    crypt = {"RCLONE_CONFIG_FONDTESTCRYPT_TYPE": "crypt", "RCLONE_CONFIG_FONDTESTCRYPT_REMOTE": str(env["remote"]),
             "RCLONE_CONFIG_FONDTESTCRYPT_PASSWORD": obscured, "FOND_REMOTE_URL": "fondtestcrypt:"}
    assert run(env, "push", "data", extra=crypt).returncode == 0
    ok = run(env, "verify", "data", extra=crypt)
    assert ok.returncode == 0, ok.stdout + ok.stderr
    assert "the remote has no MD5 for 2 files: comparing them by download" in ok.stdout
    assert "(0 by MD5, 2 by download)" in ok.stdout
    # Same size, other content: only the download comparison sees it.
    (env["project"] / "data/catalog.json").write_text("{]\n")
    bad = run(env, "verify", "data", extra=crypt)
    assert bad.returncode == 1 and "different on the remote (bytes): 1 file" in bad.stdout


def test_pull_restores_a_deleted_file(env):
    run(env, "push")
    clip = env["project"] / "data/sources/bundle/videos/clip.mp4"
    clip.unlink()
    dry = run(env, "pull", "data/sources", "--dry-run")
    assert dry.returncode == 0 and "would restore 1 file" in dry.stdout and not clip.exists()
    result = run(env, "pull", "data/sources")
    assert result.returncode == 0, result.stderr
    assert "restored 1 file" in result.stdout and clip.read_text() == FILES["data/sources/bundle/videos/clip.mp4"]
    # A single file that is gone locally can be pulled by its path.
    clip.unlink()
    assert run(env, "pull", "data/sources/bundle/videos/clip.mp4").returncode == 0 and clip.exists()


def test_pull_does_not_replace_a_differing_file_without_force(env):
    run(env, "push")
    catalog = env["project"] / "data/catalog.json"
    catalog.write_text('{"local": "edit"}\n')
    (env["project"] / "data/sources/bundle/videos/clip.mp4").unlink()
    result = run(env, "pull", "data")
    assert result.returncode == 1
    assert "  data/catalog.json" in result.stdout and "--force" in result.stdout
    assert catalog.read_text() == '{"local": "edit"}\n'
    assert (env["project"] / "data/sources/bundle/videos/clip.mp4").exists()  # the rest is restored
    forced = run(env, "pull", "data", "--force")
    assert forced.returncode == 0, forced.stderr
    assert catalog.read_text() == "{}\n"
    [backup] = list((env["tmp"] / "state" / "pull-backups").rglob("catalog.json"))
    assert backup.read_text() == '{"local": "edit"}\n'


def test_paths_outside_the_stored_folders_are_refused(env):
    for path in ("player", "../elsewhere", "/etc/hosts"):
        result = run(env, "push", path)
        assert result.returncode == 2 and "error:" in result.stderr
    assert remote_files(env) == []
    assert run(env, "push", "data/nope.json").returncode == 2


def test_failed_scheduled_push_logs_and_notifies(env):
    calls = env["tmp"] / "notified.txt"
    fake = env["tmp"] / "fake-osascript"
    fake.write_text(f'#!/bin/sh\nprintf "%s\\n" "$@" > "{calls}"\n')
    fake.chmod(0o755)
    result = run(env, "push", "--scheduled",
                 extra={"FOND_REMOTE_URL": "fond-no-such-remote:bucket", "FOND_OSASCRIPT": str(fake)})
    assert result.returncode != 0 and result.stdout == ""
    log = (env["tmp"] / "logs" / "push.log").read_text()
    assert "UTC push" in log and "push failed" in log
    assert "The daily push of Fond data failed" in calls.read_text()


def test_successful_scheduled_push_does_not_notify(env):
    calls = env["tmp"] / "notified.txt"
    result = run(env, "push", "--scheduled", extra={"FOND_OSASCRIPT": "/usr/bin/false"})
    assert result.returncode == 0 and "copied 5 files" in (env["tmp"] / "logs" / "push.log").read_text()
    assert not calls.exists()


def test_missing_configuration_is_reported_without_a_remote_url(env):
    values = {k: v for k, v in env["vars"].items() if k != "FOND_REMOTE_URL"}
    result = subprocess.run([sys.executable, str(TOOL), "status"], capture_output=True, text=True, env=values)
    assert result.returncode == 2 and "no remote configuration at" in result.stderr


def test_schedule_plist_renders_with_absolute_paths(env):
    result = run(env, "install-schedule", "--print")
    assert result.returncode == 0
    plist = plistlib.loads(result.stdout.encode())
    assert plist["Label"] == "com.clyde.fond-remote"
    assert plist["ProgramArguments"] == ["/usr/bin/python3", "-I", str(TOOL), "push", "--scheduled"]
    assert plist["StartCalendarInterval"] == {"Hour": 3, "Minute": 45}
    assert plist["EnvironmentVariables"]["FOND_RCLONE"] == RCLONE
    assert all(Path(p).is_absolute() for p in (plist["StandardOutPath"], plist["WorkingDirectory"]))


def test_pull_does_not_replace_a_file_it_could_not_compare(env):
    run(env, "push")
    catalog = env["project"] / "data/catalog.json"
    catalog.write_text("[]\n")  # same size as the remote "{}\n", so rclone must read it to compare
    catalog.chmod(0)  # and it cannot: rclone check marks it "!" (could not compare), not "*"
    try:
        check = subprocess.run([RCLONE, "check", str(env["remote"] / "current/data"), str(env["project"] / "data"),
                                "--one-way", "--combined", "-"], capture_output=True, text=True)
        assert "! catalog.json" in check.stdout.splitlines()
        result = run(env, "pull", "data")
    finally:
        catalog.chmod(0o644)
    assert result.returncode == 1
    assert "could not be compared" in result.stdout and "  data/catalog.json" in result.stdout
    assert catalog.read_text() == "[]\n"


def test_symlinks_are_reported_and_fail_verify(env):
    project = env["project"]
    (project / "data/link.json").symlink_to("catalog.json")
    (project / "data/linked-folder").symlink_to("sources")
    run(env, "push")
    assert "data/link.json" not in remote_files(env)
    result = run(env, "verify", "data")
    assert result.returncode == 1 and "verify FAILED" in result.stdout
    assert "symlinks, not copied by push and so not verified: 2 files" in result.stdout
    assert "  data/link.json" in result.stdout and "  data/linked-folder" in result.stdout
    status = run(env, "status")
    assert "skipped (push does not copy symlinks): 2 symlinks" in status.stdout
    assert "  data/linked-folder" in status.stdout
    # A PATH that is itself a symlink is reported, not followed.
    only_link = run(env, "verify", "data/link.json")
    assert only_link.returncode == 1 and "  data/link.json" in only_link.stdout


def test_second_push_waits_for_no_one_and_exits_75(env):
    import fcntl
    state = env["tmp"] / "state"
    state.mkdir()
    with (state / "push.lock").open("a") as held:
        fcntl.flock(held, fcntl.LOCK_EX | fcntl.LOCK_NB)
        result = run(env, "push")
        assert result.returncode == 75 and "another push is running" in result.stderr
        assert remote_files(env) == []
        assert run(env, "push", "--dry-run").returncode == 0  # a dry run changes nothing and needs no lock
    assert run(env, "push").returncode == 0 and remote_files(env) == sorted(FILES)
