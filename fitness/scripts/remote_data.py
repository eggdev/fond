#!/usr/bin/env python3
"""Keep a copy of all Fond data in a private Cloudflare R2 bucket, with rclone.

    python3 -I scripts/remote_data.py push [PATH...] [--dry-run] [--scheduled]
    python3 -I scripts/remote_data.py status [PATH...] [--all]
    python3 -I scripts/remote_data.py verify PATH... [--download]
    python3 -I scripts/remote_data.py pull PATH... [--dry-run] [--force]
    python3 -I scripts/remote_data.py install-schedule [--print] | uninstall-schedule

The remote mirrors four project folders: data/, sessions/, profile/ and workouts/.
  current/<path>              the latest pushed copy of every file (a plain copy back restores it)
  history/<UTC time>/<path>   the earlier remote copy of each file that a push replaced
A PATH is project-relative (or absolute inside the project) and must be in one of the four folders. Without a
PATH, push and status use all four. .DS_Store, __pycache__/ and *.pyc files are never sent.

push copies new and changed files (rclone copy, never sync). It never deletes a remote file, also when the local
file is gone: removing local media later leaves the remote copy in place. Before a changed file replaces its
remote copy, rclone moves the remote copy to history/ (--backup-dir). Files are compared by size and MD5
(--checksum): R2 lists the MD5 of every single-part upload as its ETag, so the check needs no extra request per
file, while a size+modtime check would need one HEAD request per file to read the modtime that rclone keeps as
object metadata. A file whose content did not change is not sent again, even when its modtime changed.

status lists local-only files (not pushed yet), remote-only files (for example media removed from this Mac on
purpose) and changed files. It changes nothing.

verify proves that every local file under PATH is on the remote with the same bytes. It computes the MD5 of
each local file and compares it with the MD5 in the remote listing (rclone lsjson --hash). An object uploaded in
parts (multipart, above rclone's 200 MiB cutoff; no Fond file is that big today) has an ETag that is not an MD5;
rclone then gives the MD5 that it stored in the object's metadata at upload. A remote file without an MD5 is
compared by downloading it (rclone check --download; R2 charges no egress); --download does that for every
file. A symlink under PATH fails verify: push does not copy symlinks. Run verify before deleting local files.

pull copies files from current/ back to the same project path. Without --force it never replaces a local file
(rclone copy --ignore-existing), and it lists the local files that differ from the remote copy or could not be
compared. With --force each replaced local file is kept under
~/Library/Application Support/fond-remote/pull-backups/<UTC time>/.

Only one push runs at a time (a lock file in ~/Library/Application Support/fond-remote/); a second push exits
with code 75 and copies nothing.

Configuration: ~/.config/fond/remote.env (or $FOND_REMOTE_CONFIG) holds FOND_R2_ENDPOINT and FOND_R2_BUCKET. The
two keys come from the macOS login Keychain (services fond-remote.r2-access-key-id and
fond-remote.r2-secret-access-key, account $USER). rclone gets them through environment variables only: no
rclone config file holds them. $FOND_REMOTE_URL (any rclone remote or a local folder) replaces R2 entirely.
$FOND_PROJECT_ROOT replaces the project folder (tests). $FOND_RCLONE is the rclone program.

push --scheduled (for launchd) appends its output to ~/Library/Logs/fond-remote/push.log and shows a macOS
notification when the push fails. install-schedule installs com.clyde.fond-remote.plist (every day at 03:45) in
~/Library/LaunchAgents; --print only prints it. Standard library only; runs with /usr/bin/python3 (3.9).
"""
from __future__ import annotations

import argparse
import fcntl
import getpass
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import traceback
from datetime import datetime, timezone
from pathlib import Path
from xml.sax.saxutils import escape as xml_escape

SCRIPT = Path(__file__).resolve()
ROOT = Path(os.environ.get("FOND_PROJECT_ROOT") or SCRIPT.parent.parent).resolve()
ROOTS = ("data", "sessions", "profile", "workouts")
JUNK_RULES = ("- .DS_Store", "- __pycache__/**", "- *.pyc")
HOME = Path.home()
CONFIG = Path(os.environ.get("FOND_REMOTE_CONFIG") or HOME / ".config" / "fond" / "remote.env")
STATE = Path(os.environ.get("FOND_REMOTE_STATE") or HOME / "Library" / "Application Support" / "fond-remote")
LOG_DIR = Path(os.environ.get("FOND_REMOTE_LOG_DIR") or HOME / "Library" / "Logs" / "fond-remote")
KEYCHAIN_SERVICES = ("fond-remote.r2-access-key-id", "fond-remote.r2-secret-access-key")
RCLONE_REMOTE = "fondr2"  # defined by RCLONE_CONFIG_FONDR2_* environment variables only
LABEL = "com.clyde.fond-remote"
PLIST_TEMPLATE = SCRIPT.parent / f"{LABEL}.plist"
LAUNCHD_PATH = "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
SHOW = 10  # paths listed per group by status without --all
LOCKED = 75  # exit code of a push that found another push running (EX_TEMPFAIL)


class Failure(Exception):
    """A problem to report in one line, with the exit code."""

    def __init__(self, message: str, code: int = 2):
        super().__init__(message)
        self.code = code


# ---- remote and rclone ------------------------------------------------------------------------------------


def read_config(path: Path) -> dict:
    if not path.exists():
        raise Failure(f"no remote configuration at {path}: write FOND_R2_ENDPOINT=https://<account>.r2.cloudflarestorage.com "
                      "and FOND_R2_BUCKET=fond-data there (or set FOND_REMOTE_URL)")
    values = {}
    for line in path.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        values[key.strip().removeprefix("export ").strip()] = value.strip().strip("'\"")
    return values


def keychain(service: str) -> str:
    result = subprocess.run(["/usr/bin/security", "find-generic-password", "-a", getpass.getuser(), "-s", service, "-w"],
                            capture_output=True, text=True)
    if result.returncode != 0 or not result.stdout.strip():
        raise Failure(f"no key in the login Keychain for service {service} (account {getpass.getuser()})")
    return result.stdout.strip()


def remote() -> tuple[str, dict]:
    """The remote's base (an rclone path) and the environment variables that rclone needs for it."""
    url = os.environ.get("FOND_REMOTE_URL")
    if url:
        return url, {}
    config = read_config(CONFIG)
    endpoint, bucket = config.get("FOND_R2_ENDPOINT", ""), config.get("FOND_R2_BUCKET", "fond-data")
    if not endpoint.startswith("https://"):
        raise Failure(f"FOND_R2_ENDPOINT in {CONFIG} must be https://<account>.r2.cloudflarestorage.com")
    key_id, secret = (keychain(service) for service in KEYCHAIN_SERVICES)
    prefix = f"RCLONE_CONFIG_{RCLONE_REMOTE.upper()}_"
    env = {prefix + "TYPE": "s3", prefix + "PROVIDER": "Cloudflare", prefix + "ENDPOINT": endpoint,
           prefix + "ACCESS_KEY_ID": key_id, prefix + "SECRET_ACCESS_KEY": secret,
           prefix + "REGION": "auto", prefix + "ACL": "private",
           # The bucket exists already; a key limited to one bucket may not list or create buckets.
           prefix + "NO_CHECK_BUCKET": "true"}
    return f"{RCLONE_REMOTE}:{bucket}", env


def join(base: str, *parts: str) -> str:
    sep = "" if base.endswith((":", "/")) else "/"
    return base + sep + "/".join(parts)


def rclone_program() -> str:
    for candidate in (os.environ.get("FOND_RCLONE"), shutil.which("rclone"), "/opt/homebrew/bin/rclone",
                      "/usr/local/bin/rclone"):
        if candidate and Path(candidate).exists():
            return candidate
    raise Failure("rclone not found: install it (brew install rclone) or set FOND_RCLONE")


def rclone(args: list, env: dict, file_errors: bool = True) -> tuple[int, list]:
    """Run rclone with JSON logs. Returns the exit code and the log entries; prints errors to stderr.

    file_errors=False leaves out the errors about one file (rclone check reports each difference as one)."""
    command = [rclone_program(), *args, "--use-json-log", "--stats", "0"]
    result = subprocess.run(command, capture_output=True, text=True, env={**os.environ, **env})
    entries = []
    for line in result.stderr.splitlines():
        try:
            entry = json.loads(line)
        except json.JSONDecodeError:
            if line.strip():
                print(line, file=sys.stderr)
            continue
        entries.append(entry)
        if entry.get("level") in ("error", "critical") and (file_errors or not entry.get("object")):
            where = f"{entry['object']}: " if entry.get("object") else ""
            print(f"rclone: {where}{entry.get('msg', '')}", file=sys.stderr)
    return result.returncode, entries


# ---- paths and filters ------------------------------------------------------------------------------------


def select(paths: list) -> list:
    """Project-relative POSIX paths for the PATH arguments (all four folders when there are none)."""
    if not paths:
        return list(ROOTS)
    selected = []
    for raw in paths:
        path = Path(raw)
        # normpath, not resolve: a PATH that is a symlink must stay a symlink, so that it is reported.
        path = Path(os.path.normpath(path if path.is_absolute() else ROOT / path))
        try:
            rel = path.relative_to(ROOT).as_posix()
        except ValueError:
            try:  # the same folder by another name, for example /tmp and /private/tmp
                rel = path.resolve().relative_to(ROOT).as_posix()
            except ValueError:
                raise Failure(f"{raw} is not inside the project {ROOT}") from None
        if rel.split("/")[0] not in ROOTS:
            raise Failure(f"{raw} is not in one of the stored folders: {', '.join(r + '/' for r in ROOTS)}")
        selected.append(rel)
    return selected


def glob_escape(path: str) -> str:
    return re.sub(r"([\\*?\[\]{}])", r"\\\1", path)


def write_filter(selected: list) -> str:
    """An rclone filter file: no junk, only the selected paths."""
    rules = list(JUNK_RULES)
    for path in selected:
        rules += [f"+ /{glob_escape(path)}", f"+ /{glob_escape(path)}/**"]
    rules.append("- **")
    handle, name = tempfile.mkstemp(prefix="fond-remote-", suffix=".filter")
    with os.fdopen(handle, "w") as file:
        file.write("\n".join(rules) + "\n")
    return name


def is_junk(path: Path) -> bool:
    return path.name == ".DS_Store" or path.suffix == ".pyc" or "__pycache__" in path.parts


def walk(selected: list) -> tuple[dict, list]:
    """The local files that push sends, as {project-relative path: size}, and the symlinks that it skips.

    rclone does not copy symlinks (it would need --links or --copy-links), so they are listed apart."""
    files, links = {}, []

    def take(path: Path) -> None:
        rel = path.relative_to(ROOT)
        if is_junk(rel):
            return
        if path.is_symlink():
            links.append(rel.as_posix())
        elif path.is_file():
            files[rel.as_posix()] = path.stat().st_size

    for rel in selected:
        top = ROOT / rel
        if top.is_symlink() or not top.is_dir():
            if top.is_symlink() or top.exists():
                take(top)
            continue
        for folder, dirs, names in os.walk(top):  # does not go into symlinked folders
            for name in dirs + names:
                take(Path(folder) / name)
    return files, sorted(links)


def print_symlinks(links: list, title: str) -> None:
    if links:
        print(f"{title}: {len(links)} symlink{'' if len(links) == 1 else 's'}")
        for link in links:
            print(f"  {link}")


def md5(path: Path) -> str:
    digest = hashlib.md5()
    with path.open("rb") as file:
        for block in iter(lambda: file.read(1 << 20), b""):
            digest.update(block)
    return digest.hexdigest()


def write_list(paths: list) -> str:
    handle, name = tempfile.mkstemp(prefix="fond-remote-", suffix=".files")
    with os.fdopen(handle, "w") as file:
        file.write("".join(path + "\n" for path in paths))
    return name


def run_check(source: str, dest: str, selected: list, env: dict, *options: str, files: list = None) -> dict:
    """rclone check, as {"=": [...], "+": [...], "-": [...], "*": [...], "!": [...], "code": exit code}.

    "+" is a file only on source, "-" a file only on dest, "*" a file whose content differs, "!" a file that
    could not be compared. With files, only those project-relative paths are checked (--files-from)."""
    selection = write_list(files) if files is not None else write_filter(selected)
    handle, combined = tempfile.mkstemp(prefix="fond-remote-", suffix=".check")
    os.close(handle)
    try:
        code, entries = rclone(["check", source, dest, "--files-from" if files is not None else "--filter-from",
                                selection, "--combined", combined, "--fast-list", *options], env, file_errors=False)
        groups = {mark: [] for mark in "=-+*!"}
        for line in Path(combined).read_text().splitlines():
            if len(line) > 2 and line[0] in groups and line[1] == " ":
                groups[line[0]].append(line[2:])
            elif line.strip():
                raise Failure(f"unexpected line in rclone check output: {line!r}", 1)
    finally:
        os.unlink(selection)
        os.unlink(combined)
    if code not in (0, 1) or (code == 1 and not any(groups[m] for m in "-+*!")):
        raise Failure(f"rclone check failed (exit code {code})", code or 1)
    groups["code"] = code
    return groups


def remote_listing(base: str, env: dict, selected: list, hashes: bool) -> dict:
    """{project-relative path: (size, md5 or "")} of the files in current/ under the selected paths."""
    filters = write_filter(selected)
    command = [rclone_program(), "lsjson", "-R", "--files-only", "--no-modtime", "--no-mimetype", "--fast-list",
               "--filter-from", filters, *(["--hash", "--hash-type", "md5"] if hashes else []), join(base, "current")]
    try:
        result = subprocess.run(command, capture_output=True, text=True, env={**os.environ, **env})
    finally:
        os.unlink(filters)
    if result.returncode != 0:
        raise Failure(f"could not list {join(base, 'current')} (rclone exit code {result.returncode}): "
                      f"{result.stderr.strip().splitlines()[-1] if result.stderr.strip() else ''}", 1)
    return {item["Path"]: (item["Size"], (item.get("Hashes") or {}).get("md5") or "")
            for item in json.loads(result.stdout)}


# ---- output -----------------------------------------------------------------------------------------------


def human(size: int) -> str:
    value = float(size)
    for unit in ("B", "KB", "MB", "GB"):
        if value < 1000 or unit == "GB":
            return f"{value:.0f} {unit}" if unit == "B" else f"{value:.1f} {unit}"
        value /= 1000
    return f"{size} B"


def files_text(count: int, size: int = None) -> str:
    text = f"{count} file{'' if count == 1 else 's'}"
    return text if size is None else f"{text} ({human(size)})"


def utc_stamp() -> str:
    # Microseconds keep two pushes in the same second from writing into the same history folder.
    return datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S.%fZ")


# ---- commands ---------------------------------------------------------------------------------------------


def push_lock():
    """Hold an exclusive lock for this push, so that the scheduled push and a manual push never overlap."""
    STATE.mkdir(parents=True, exist_ok=True)
    path = STATE / "push.lock"
    handle = path.open("a")
    try:
        fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        handle.close()
        raise Failure(f"another push is running (lock {path}); nothing was copied. Try again when it ends.",
                      LOCKED) from None
    return handle


def push(args) -> int:
    selected = select(args.paths)
    for raw, rel in zip(args.paths, selected):
        if not (ROOT / rel).exists() and not (ROOT / rel).is_symlink():
            raise Failure(f"{raw} does not exist locally")
    lock = None if args.dry_run else push_lock()
    try:
        return push_locked(args, selected)
    finally:
        if lock:
            lock.close()


def push_locked(args, selected: list) -> int:
    base, env = remote()
    stamp = utc_stamp()
    filters = write_filter(selected)
    options = ["copy", str(ROOT), join(base, "current"), "--checksum", "--backup-dir", join(base, "history", stamp),
               "--filter-from", filters, "--fast-list", "--no-update-dir-modtime", "-v"]
    if args.dry_run:
        options.append("--dry-run")
    try:
        code, entries = rclone(options, env)
    finally:
        os.unlink(filters)
    copied, versioned = {}, []
    for entry in entries:
        name, msg, skipped = entry.get("object", ""), entry.get("msg", ""), entry.get("skipped")
        if not str(entry.get("objectType", "")).endswith("Object"):
            continue
        if msg.startswith("Copied") or skipped == "copy":
            copied[name] = entry.get("size") or 0
        elif msg.startswith("Moved") or skipped == "move":
            versioned.append(name)
        elif entry.get("level") in ("notice", "warning") and not skipped and not msg.startswith("Can't follow symlink"):
            print(f"rclone: {name}: {msg}", file=sys.stderr)  # anything else rclone left out
    verb = "would copy" if args.dry_run else "copied"
    print(f"{verb} {files_text(len(copied), sum(copied.values()))} to {join(base, 'current')}")
    for top in ROOTS:
        sizes = [size for name, size in copied.items() if name.split("/")[0] == top]
        if sizes:
            print(f"  {top}/: {files_text(len(sizes), sum(sizes))}")
    if versioned:
        verb = "would keep" if args.dry_run else "kept"
        print(f"{verb} the replaced remote copy of {files_text(len(versioned))} under {join(base, 'history', stamp)}")
    else:
        print("no remote file was replaced")
    print_symlinks(walk(selected)[1], "not copied (push does not copy symlinks)")
    if code != 0:
        print(f"push failed: rclone exit code {code}", file=sys.stderr)
    return code


def status(args) -> int:
    selected = select(args.paths)
    base, env = remote()
    groups = run_check(str(ROOT), join(base, "current"), selected, env)
    local, links = walk(selected)
    remote_sizes = {}
    if groups["-"]:
        remote_sizes = {path: size for path, (size, _) in remote_listing(base, env, selected, False).items()}
    rows = [("local only (not pushed yet)", groups["+"], local),
            ("remote only (kept on the remote; not on this Mac)", groups["-"], remote_sizes),
            ("changed (push keeps the remote copy under history/)", groups["*"], local),
            ("could not compare", groups["!"], local),
            ("same", groups["="], local)]
    for title, names, sizes in rows:
        if not names and title.startswith("could not"):
            continue
        print(f"{title}: {files_text(len(names), sum(sizes.get(n, 0) for n in names))}")
        if title != "same":
            shown = sorted(names) if args.all else sorted(names)[:SHOW]
            for name in shown:
                print(f"  {name}")
            if len(names) > len(shown):
                print(f"  ... and {len(names) - len(shown)} more (--all lists them)")
    print_symlinks(links, "skipped (push does not copy symlinks)")
    return 0


def verify(args) -> int:
    """Every local file under PATH must be in current/ with the same size and bytes.

    Local MD5s are computed here; remote MD5s come from the listing (rclone lsjson --hash: the ETag of a
    single-part upload, or the MD5 that rclone stored in the metadata of a multipart upload). A remote file
    without an MD5, or every file with --download, is compared by downloading it (rclone check --download)."""
    selected = select(args.paths)
    local, links = walk(selected)
    if not local and not links:
        raise Failure(f"no local files under {', '.join(selected)}: nothing to verify", 1)
    base, env = remote()
    remote_files = remote_listing(base, env, selected, hashes=not args.download)
    missing = sorted(p for p in local if p not in remote_files)
    wrong_size = sorted(p for p in local if p in remote_files and remote_files[p][0] != local[p])
    same_size = [p for p in sorted(local) if p in remote_files and remote_files[p][0] == local[p]]
    by_download = [p for p in same_size if args.download or not remote_files[p][1]]
    by_hash = [p for p in same_size if p not in set(by_download)]
    wrong_hash, not_compared = [], []
    for path in by_hash:
        try:
            if md5(ROOT / path) != remote_files[path][1].lower():
                wrong_hash.append(path)
        except OSError as problem:
            print(f"cannot read {path}: {problem.strerror}", file=sys.stderr)
            not_compared.append(path)
    wrong_bytes = []
    if by_download:
        if not args.download:
            print(f"the remote has no MD5 for {files_text(len(by_download))}: comparing them by download")
        groups = run_check(str(ROOT), join(base, "current"), selected, env, "--one-way", "--download",
                           files=by_download)
        wrong_bytes = sorted(set(groups["*"]) | set(groups["+"]))
        not_compared += sorted(set(by_download) - set(groups["="]) - set(wrong_bytes))
    problems = [("missing on the remote", missing), ("different size on the remote", wrong_size),
                ("different on the remote (MD5)", wrong_hash), ("different on the remote (bytes)", wrong_bytes),
                ("could not be compared", not_compared),
                ("symlinks, not copied by push and so not verified", links)]
    failed = False
    for title, names in problems:
        if names:
            failed = True
            print(f"{title}: {files_text(len(names))}")
            for name in names:
                print(f"  {name}")
    checked = len(same_size) - len(wrong_hash) - len(wrong_bytes) - len(not_compared)
    if failed or checked != len(local):
        print(f"verify FAILED: do not delete local files under {', '.join(selected)}")
        return 1
    method = f"{len(by_hash)} by MD5, {len(by_download)} by download"
    print(f"verified {files_text(len(local), sum(local.values()))}: every local file under {', '.join(selected)} "
          f"is on the remote with identical content ({method})")
    return 0


def pull(args) -> int:
    """Copy current/ back into the project. Without --force, an existing local file is never replaced:
    rclone copy runs with --ignore-existing, which skips every file that exists locally at copy time, so a
    file that changes between the check and the copy is safe too. The check before only says which local
    files differ from the remote copy or could not be compared, to report them."""
    selected = select(args.paths)
    base, env = remote()
    groups = run_check(join(base, "current"), str(ROOT), selected, env, "--one-way")
    if not any(groups[m] for m in "=+*!"):
        raise Failure(f"nothing on the remote under {', '.join(selected)}", 1)
    kept = sorted(set(groups["*"]) | set(groups["!"]))
    filters = write_filter(selected)
    options = ["copy", join(base, "current"), str(ROOT), "--checksum", "--filter-from", filters,
               "--no-update-dir-modtime", "--fast-list", "-v"]
    backup = STATE / "pull-backups" / utc_stamp()
    # With --force, every local file that rclone replaces is first moved to the backup folder.
    options += ["--backup-dir", str(backup)] if args.force else ["--ignore-existing"]
    if args.dry_run:
        options.append("--dry-run")
    try:
        code, entries = rclone(options, env)
    finally:
        os.unlink(filters)
    copied, replaced = {}, []
    for entry in entries:
        if not str(entry.get("objectType", "")).endswith("Object"):
            continue
        msg, skipped = entry.get("msg", ""), entry.get("skipped")
        if msg.startswith("Copied") or skipped == "copy":
            copied[entry.get("object")] = entry.get("size") or 0
        elif msg.startswith("Moved") or skipped == "move":
            replaced.append(entry.get("object"))
    verb = "would restore" if args.dry_run else "restored"
    print(f"{verb} {files_text(len(copied), sum(copied.values()))} into {ROOT}")
    if replaced:
        verb = "would keep" if args.dry_run else "kept"
        print(f"{verb} the replaced local version of {files_text(len(replaced))} under {backup}")
    if kept and not args.force:
        print(f"did not replace {files_text(len(kept))} that differ from the remote copy or could not be compared "
              "(--force replaces them):")
        for name in kept:
            print(f"  {name}")
    if code != 0:
        print(f"pull failed: rclone exit code {code}", file=sys.stderr)
        return code
    return 1 if kept and not args.force else 0


def render_plist() -> str:
    values = {"__PYTHON__": "/usr/bin/python3", "__SCRIPT__": str(SCRIPT), "__PROJECT__": str(ROOT),
              "__RCLONE__": rclone_program(), "__PATH__": LAUNCHD_PATH, "__LOG_DIR__": str(LOG_DIR)}
    text = PLIST_TEMPLATE.read_text()
    for key, value in values.items():
        text = text.replace(key, xml_escape(value))
    return text


def install_schedule(args) -> int:
    text = render_plist()
    if args.print:
        print(text, end="")
        return 0
    LOG_DIR.mkdir(parents=True, exist_ok=True)
    target = HOME / "Library" / "LaunchAgents" / f"{LABEL}.plist"
    target.parent.mkdir(parents=True, exist_ok=True)
    domain = f"gui/{os.getuid()}"
    subprocess.run(["/bin/launchctl", "bootout", f"{domain}/{LABEL}"], capture_output=True)
    target.write_text(text)
    result = subprocess.run(["/bin/launchctl", "bootstrap", domain, str(target)], capture_output=True, text=True)
    if result.returncode != 0:
        raise Failure(f"launchctl bootstrap failed: {result.stderr.strip()}", 1)
    print(f"installed {target}: push every day at 03:45; log in {LOG_DIR}")
    return 0


def uninstall_schedule(args) -> int:
    target = HOME / "Library" / "LaunchAgents" / f"{LABEL}.plist"
    subprocess.run(["/bin/launchctl", "bootout", f"gui/{os.getuid()}/{LABEL}"], capture_output=True)
    if target.exists():
        target.unlink()
    print(f"removed {LABEL}")
    return 0


def notify(message: str) -> None:
    script = ["-e", "on run argv", "-e", 'display notification (item 1 of argv) with title "Fond remote storage"',
              "-e", "end run"]
    program = os.environ.get("FOND_OSASCRIPT", "/usr/bin/osascript")
    subprocess.run([program, *script, message], capture_output=True)


# ---- main -------------------------------------------------------------------------------------------------


def parser() -> argparse.ArgumentParser:
    top = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    commands = top.add_subparsers(dest="command", required=True)
    p = commands.add_parser("push", help="copy new and changed files to the remote")
    p.add_argument("paths", nargs="*", metavar="PATH")
    p.add_argument("--dry-run", action="store_true", help="show what would be copied; change nothing")
    p.add_argument("--scheduled", action="store_true", help="for launchd: log to a file, notify on failure")
    p.set_defaults(run=push)
    p = commands.add_parser("status", help="show what differs between local and remote")
    p.add_argument("paths", nargs="*", metavar="PATH")
    p.add_argument("--all", action="store_true", help="list every path, not the first %d per group" % SHOW)
    p.set_defaults(run=status)
    p = commands.add_parser("verify", help="prove that every local file is on the remote, identical")
    p.add_argument("paths", nargs="+", metavar="PATH")
    p.add_argument("--download", action="store_true", help="compare the bytes of every file, not hashes")
    p.set_defaults(run=verify)
    p = commands.add_parser("pull", help="copy files from the remote back into the project")
    p.add_argument("paths", nargs="+", metavar="PATH")
    p.add_argument("--dry-run", action="store_true", help="show what would be restored; change nothing")
    p.add_argument("--force", action="store_true", help="also replace local files that differ")
    p.set_defaults(run=pull)
    p = commands.add_parser("install-schedule", help="install the daily launchd push (03:45)")
    p.add_argument("--print", action="store_true", help="print the plist; install nothing")
    p.set_defaults(run=install_schedule)
    p = commands.add_parser("uninstall-schedule", help="remove the daily launchd push")
    p.set_defaults(run=uninstall_schedule)
    return top


def main() -> int:
    args = parser().parse_args()
    scheduled = getattr(args, "scheduled", False)
    if scheduled:
        LOG_DIR.mkdir(parents=True, exist_ok=True)
        log = (LOG_DIR / "push.log").open("a")
        sys.stdout = sys.stderr = log
        print(f"\n== {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M:%S')} UTC push", flush=True)
    try:
        code = args.run(args)
    except Failure as problem:
        print(f"error: {problem}", file=sys.stderr)
        code = problem.code
    except Exception:  # a scheduled run must still log and notify
        if not scheduled:
            raise
        traceback.print_exc()
        code = 1
    if scheduled:
        sys.stdout.flush()
        if code != 0:
            notify(f"The daily push of Fond data failed. See {LOG_DIR / 'push.log'}")
    return code


if __name__ == "__main__":
    sys.exit(main())
