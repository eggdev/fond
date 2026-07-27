#!/usr/bin/env python3
from __future__ import annotations

import hashlib
import json
from pathlib import Path, PurePosixPath
import re
import stat
import sys
from typing import Never

SHA256_PATTERN = re.compile(r"^[0-9a-f]{64}$")
READ_CHUNK_BYTES = 8 * 1024 * 1024


def fail(message: str) -> Never:
    raise SystemExit(f"verify-model-snapshot: {message}")


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as file:
        while chunk := file.read(READ_CHUNK_BYTES):
            digest.update(chunk)
    return digest.hexdigest()


def require_immutable(path: Path) -> None:
    if stat.S_IMODE(path.stat().st_mode) & 0o222:
        fail(f"writable snapshot path: {path}")


def main() -> None:
    if len(sys.argv) != 5:
        fail("usage: verify-model-snapshot.py MODEL_DIR MANIFEST REPOSITORY REVISION")

    model_directory = Path(sys.argv[1]).resolve(strict=True)
    manifest_path = Path(sys.argv[2]).resolve(strict=True)
    expected_repository = sys.argv[3]
    expected_revision = sys.argv[4]
    if not model_directory.is_dir():
        fail("model directory is not a directory")

    try:
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        fail(f"invalid manifest: {error}")
    if not isinstance(manifest, dict) or set(manifest) != {
        "schemaVersion",
        "repository",
        "revision",
        "files",
    }:
        fail("manifest envelope is invalid")
    if manifest["schemaVersion"] != 1:
        fail("manifest schema version is invalid")
    if manifest["repository"] != expected_repository:
        fail("manifest repository does not match")
    if manifest["revision"] != expected_revision:
        fail("manifest revision does not match")
    if not isinstance(manifest["files"], list) or not manifest["files"]:
        fail("manifest file list is invalid")

    expected_files: dict[str, tuple[int, str]] = {}
    for entry in manifest["files"]:
        if not isinstance(entry, dict) or set(entry) != {"path", "size", "sha256"}:
            fail("manifest file entry is invalid")
        relative_path = entry["path"]
        size = entry["size"]
        expected_sha256 = entry["sha256"]
        if not isinstance(relative_path, str) or not relative_path:
            fail("manifest path is invalid")
        pure_path = PurePosixPath(relative_path)
        if pure_path.is_absolute() or ".." in pure_path.parts or str(pure_path) != relative_path:
            fail(f"manifest path escapes the snapshot: {relative_path}")
        if relative_path.startswith(".cache/"):
            fail("manifest must not trust local Hugging Face cache metadata")
        if relative_path in expected_files:
            fail(f"duplicate manifest path: {relative_path}")
        if not isinstance(size, int) or isinstance(size, bool) or size < 0:
            fail(f"manifest size is invalid: {relative_path}")
        if not isinstance(expected_sha256, str) or not SHA256_PATTERN.fullmatch(expected_sha256):
            fail(f"manifest SHA-256 is invalid: {relative_path}")
        expected_files[relative_path] = (size, expected_sha256)

    require_immutable(model_directory)
    actual_files: dict[str, Path] = {}
    for path in model_directory.rglob("*"):
        relative_path = path.relative_to(model_directory).as_posix()
        if path.is_symlink():
            fail(f"snapshot symlink is forbidden: {relative_path}")
        if path.is_dir():
            require_immutable(path)
            continue
        if not path.is_file():
            fail(f"unsupported snapshot entry: {relative_path}")
        require_immutable(path)
        actual_files[relative_path] = path

    missing = sorted(set(expected_files) - set(actual_files))
    unexpected = sorted(set(actual_files) - set(expected_files))
    if missing:
        fail(f"missing snapshot files: {', '.join(missing)}")
    if unexpected:
        fail(f"unexpected snapshot files: {', '.join(unexpected)}")

    for relative_path in sorted(expected_files):
        path = actual_files[relative_path]
        expected_size, expected_sha256 = expected_files[relative_path]
        if path.stat().st_size != expected_size:
            fail(f"size mismatch: {relative_path}")
        if sha256(path) != expected_sha256:
            fail(f"SHA-256 mismatch: {relative_path}")

    print("model_snapshot_sha256_manifest=valid")


if __name__ == "__main__":
    main()
