#!/usr/bin/env python3
"""Repeatable training program & progressive overload tracker for Fond Fitness.

    python3 -I scripts/program.py show [--program ID] [--json]
    python3 -I scripts/program.py status [--program ID] [--json]
    python3 -I scripts/program.py log EXERCISE_ID --weight N --reps "10,10,10,10" [--date YYYY-MM-DD] [--rpe N] [--note TEXT]
    python3 -I scripts/program.py build DAY_ID [--out DIR] [--date YYYY-MM-DD] [--peloton-mode]

Loads a program definition from programs/<id>.json, tracks completed sets in
profile/lifts.jsonl (overrideable via FOND_FITNESS_STATE), computes progressive
overload recommendations and cut-safety regression alerts, injects live target
loads into session plans, validates them with scripts/validate_session.py, and
builds follow-along HTML workouts via scripts/plan_to_workout.py and
scripts/build_player.py.

Standard library only; importable as a module by blueprint/ or run as a CLI.
"""
from __future__ import annotations

import argparse
import copy
import datetime as dt
import fcntl
import json
import os
import sys
from pathlib import Path
from typing import Any

# `python3 -I` omits the script's directory from sys.path.
_SCRIPTS_DIR = Path(__file__).resolve().parent
if str(_SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(_SCRIPTS_DIR))

from session_rules import (  # noqa: E402
    ROOT,
    Data,
    InputError,
    load_profile,
    profile_path,
    read_json,
)
import plan_to_workout  # noqa: E402
import validate_session  # noqa: E402

DEFAULT_PROGRAM_ID = "shred-upper-lower-4day"
PROGRAMS_DIR = ROOT / "programs"
STATE_ENV_VAR = "FOND_FITNESS_STATE"
LIFTS_FILENAME = "lifts.jsonl"
REGRESSION_THRESHOLD = 0.10
TRAILING_PEAK_WINDOW = 3
WEEKDAYS = ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday")

_PELOTON_SADDLE_CSS = """<style id="peloton-saddle-style">
html.peloton-mode,
html.peloton-mode body {
  background: #000000 !important;
  color: #ffffff !important;
}
html.peloton-mode .player {
  --bg: #000000;
  --surface: #0b0d10;
  --ink: #ffffff;
  --muted: #cbd5e1;
  --accent: #38bdf8;
}
html.peloton-mode .sheet,
html.peloton-mode .top {
  background: #090b0f !important;
  color: #ffffff !important;
}
html.peloton-mode .meta-text {
  font-size: clamp(1.15rem, 2.3vw, 1.6rem) !important;
  font-weight: 700 !important;
  color: #facc15 !important;
  letter-spacing: 0.02em;
}
html.peloton-mode .name {
  font-size: clamp(2.1rem, 5vw, 3.6rem) !important;
  line-height: 1.08 !important;
  font-weight: 800 !important;
  color: #ffffff !important;
}
html.peloton-mode .measure {
  font-size: clamp(3.2rem, 9vw, 6.2rem) !important;
  font-weight: 800 !important;
  color: #38bdf8 !important;
  font-variant-numeric: tabular-nums;
}
html.peloton-mode .measure-sub {
  font-size: clamp(1.35rem, 3.2vw, 2.2rem) !important;
  font-weight: 700 !important;
  color: #f8fafc !important;
}
html.peloton-mode .cue,
html.peloton-mode .upnext {
  font-size: clamp(1.25rem, 2.8vw, 1.85rem) !important;
  line-height: 1.3 !important;
  color: #e2e8f0 !important;
}
html.peloton-mode .pill,
html.peloton-mode .round-btn-main {
  min-height: 56px;
  font-size: 1.2rem;
}
</style>"""

_PELOTON_SADDLE_JS = """<script id="peloton-saddle-script">
(function () {
  try {
    var params = new URLSearchParams(window.location.search);
    if (params.get("mode") === "peloton") {
      document.documentElement.classList.add("peloton-mode");
    }
  } catch (e) {}
})();
</script>"""


# ---------------------------------------------------------------- paths & IO

def default_state_dir(state_dir: Path | str | None = None) -> Path:
    """Resolve the fitness state directory (arg -> FOND_FITNESS_STATE -> fitness/profile)."""
    if state_dir is not None and str(state_dir).strip():
        return Path(state_dir)
    env = os.environ.get(STATE_ENV_VAR)
    if env:
        return Path(env)
    return ROOT / "profile"


def profile_state_dir(
    profile_id: str | None = None,
    state_dir: Path | str | None = None,
    is_owner: bool = False,
) -> Path:
    """Resolve per-profile fitness state directory.

    The owner (or None) stays directly in default_state_dir(state_dir) for backwards
    compatibility (e.g. fitness/profile/lifts.jsonl). Other profiles use
    <state_dir>/profiles/<profile_id>/lifts.jsonl.
    """
    base = default_state_dir(state_dir)
    if not profile_id or is_owner:
        return base
    safe = "".join(ch for ch in str(profile_id).strip().lower() if ch.isalnum() or ch in ("-", "_"))
    if not safe:
        raise ValueError(f"Invalid profile_id {profile_id!r}")
    return base / "profiles" / safe


def lifts_path(state_dir: Path | str | None = None) -> Path:
    return default_state_dir(state_dir) / LIFTS_FILENAME


def list_programs() -> list[dict[str, Any]]:
    """Return metadata for all workout programs in fitness/programs/*.json."""
    if not PROGRAMS_DIR.is_dir():
        return []
    out: list[dict[str, Any]] = []
    for path in sorted(PROGRAMS_DIR.glob("*.json")):
        data = read_json(path)
        pid = str(data.get("id") or path.stem)
        out.append(
            {
                "id": pid,
                "name": str(data.get("name") or pid),
                "description": str(data.get("description") or ""),
                "training_days": list(data.get("training_days") or []),
                "zone2_days": list(data.get("zone2_days") or []),
            }
        )
    out.sort(key=lambda item: (0 if item["id"] == DEFAULT_PROGRAM_ID else 1, item["id"]))
    return out


def _fmt_num(value: float | int) -> str:
    """Format a weight cleanly: 25.0 -> '25', 12.5 -> '12.5'."""
    val = round(float(value), 2)
    return str(int(val)) if val == int(val) else f"{val:g}"


def _clean_num(value: float | int) -> int | float:
    val = round(float(value), 2)
    return int(val) if val == int(val) else val


def load_program(program_id: str = DEFAULT_PROGRAM_ID) -> dict[str, Any]:
    """Load a program definition JSON by ID (from fitness/programs/<id>.json) or direct path."""
    candidate = Path(program_id)
    if candidate.is_file():
        path = candidate
    else:
        name = program_id if program_id.endswith(".json") else f"{program_id}.json"
        path = PROGRAMS_DIR / name
    if not path.is_file():
        raise FileNotFoundError(f"Program {program_id!r} not found at {path}")
    return read_json(path)


def read_lifts(state_dir: Path | str | None = None) -> list[dict[str, Any]]:
    """Read all logged lift entries from lifts.jsonl (empty list if none exist yet)."""
    path = lifts_path(state_dir)
    if not path.is_file():
        return []
    entries: list[dict[str, Any]] = []
    with path.open("r", encoding="utf-8") as fh:
        for lineno, raw in enumerate(fh, start=1):
            line = raw.strip()
            if not line:
                continue
            try:
                entry = json.loads(line)
            except json.JSONDecodeError as exc:
                raise ValueError(f"Invalid JSON on line {lineno} of {path}: {exc}") from exc
            entries.append(entry)
    return entries


def parse_reps(reps_input: str | list[int] | tuple[int, ...]) -> list[int]:
    """Parse reps from a comma-separated string ('10,10,10,10') or sequence of ints."""
    if isinstance(reps_input, str):
        parts = [p.strip() for p in reps_input.split(",") if p.strip()]
        if not parts:
            raise ValueError("reps_list must contain at least one rep count")
        try:
            reps = [int(p) for p in parts]
        except ValueError as exc:
            raise ValueError(f"reps must be integers: {reps_input!r}") from exc
    else:
        reps = [int(r) for r in reps_input]
    if not reps or any(r <= 0 for r in reps):
        raise ValueError(f"Every set in reps_list must be a positive integer; got {reps!r}")
    return reps


def compute_e1rm(weight_lb: float | int, reps_list: list[int]) -> float:
    """Epley estimated 1RM using average reps across sets: weight * (1 + avg_reps / 30)."""
    avg_reps = sum(reps_list) / len(reps_list)
    return round(float(weight_lb) * (1.0 + avg_reps / 30.0), 2)


def compute_volume(weight_lb: float | int, reps_list: list[int]) -> int | float:
    """Total session volume: weight * sum(reps)."""
    return _clean_num(float(weight_lb) * sum(reps_list))


def log_lift(
    state_dir: Path | str | None,
    exercise_id: str,
    weight_lb: float | int,
    reps_list: list[int] | tuple[int, ...] | str,
    day: str | None = None,
    rpe: float | int | None = None,
    note: str | None = None,
) -> dict[str, Any]:
    """Atomically append one completed lift entry to lifts.jsonl and return the entry."""
    if not exercise_id or not isinstance(exercise_id, str):
        raise ValueError("exercise_id must be a non-empty string")
    weight = _clean_num(weight_lb)
    if weight < 0:
        raise ValueError(f"weight_lb must be >= 0; got {weight_lb}")
    reps = parse_reps(reps_list)
    date_str = day or dt.date.today().isoformat()
    # Validate ISO date format
    dt.date.fromisoformat(date_str)
    if rpe is not None:
        rpe_val = _clean_num(rpe)
        if not (1 <= rpe_val <= 10):
            raise ValueError(f"rpe must be between 1 and 10; got {rpe}")
    else:
        rpe_val = None

    avg_reps = round(sum(reps) / len(reps), 2)
    entry: dict[str, Any] = {
        "date": date_str,
        "exercise_id": exercise_id,
        "weight_lb": weight,
        "reps": reps,
        "sets": len(reps),
        "total_reps": sum(reps),
        "avg_reps": avg_reps,
        "e1rm": compute_e1rm(weight, reps),
        "volume": compute_volume(weight, reps),
        "logged_at": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
    }
    if rpe_val is not None:
        entry["rpe"] = rpe_val
    if note:
        entry["note"] = str(note)

    target = lifts_path(state_dir)
    target.parent.mkdir(parents=True, exist_ok=True)
    payload = (json.dumps(entry, ensure_ascii=False) + "\n").encode("utf-8")

    fd = os.open(str(target), os.O_WRONLY | os.O_CREAT | os.O_APPEND, 0o644)
    try:
        fcntl.flock(fd, fcntl.LOCK_EX)
        os.write(fd, payload)
        os.fsync(fd)
    finally:
        try:
            fcntl.flock(fd, fcntl.LOCK_UN)
        finally:
            os.close(fd)

    return entry


# ---------------------------------------------------------------- progression

def _exercise_meta(program: dict[str, Any], exercise_id: str) -> dict[str, Any]:
    meta = program.get("progression", {}).get(exercise_id)
    if meta:
        return meta
    return {
        "rep_min": 8,
        "rep_max": 12,
        "target_sets": 3,
        "increment_lb": 5,
        "default_weight_lb": 0,
        "unit": "lb",
        "implement": "",
    }


def _sorted_history(lifts: list[dict[str, Any]], exercise_id: str) -> list[dict[str, Any]]:
    indexed = [
        (entry.get("date", ""), entry.get("logged_at", ""), idx, entry)
        for idx, entry in enumerate(lifts)
        if entry.get("exercise_id") == exercise_id
    ]
    indexed.sort(key=lambda row: (row[0], row[1], row[2]))
    return [row[3] for row in indexed]


def _entry_e1rm(entry: dict[str, Any]) -> float:
    if "e1rm" in entry and entry["e1rm"] is not None:
        return round(float(entry["e1rm"]), 2)
    return compute_e1rm(entry.get("weight_lb", 0), entry.get("reps", [1]))


def exercise_progression(
    program: dict[str, Any],
    lifts: list[dict[str, Any]],
    exercise_id: str,
) -> dict[str, Any]:
    """Compute progressive overload status, recommended load/reps, and cue for one exercise."""
    meta = _exercise_meta(program, exercise_id)
    rep_min = int(meta["rep_min"])
    rep_max = int(meta["rep_max"])
    target_sets = int(meta["target_sets"])
    increment_lb = _clean_num(meta.get("increment_lb", 0))
    default_weight_lb = _clean_num(meta.get("default_weight_lb", 0))
    unit = str(meta.get("unit", "lb"))

    history = _sorted_history(lifts, exercise_id)
    if not history:
        if default_weight_lb > 0:
            cue = f"New lift — start at {_fmt_num(default_weight_lb)} {unit} for {target_sets}x{rep_min}-{rep_max}"
        else:
            cue = f"New lift — aim for {target_sets}x{rep_min}-{rep_max}"
        return {
            "exercise_id": exercise_id,
            "last_date": None,
            "last_weight_lb": None,
            "last_reps": [],
            "last_e1rm": None,
            "baseline_e1rm": None,
            "status": "new",
            "recommended_weight_lb": default_weight_lb,
            "recommended_reps": rep_min,
            "rep_range": [rep_min, rep_max],
            "target_sets": target_sets,
            "increment_lb": increment_lb,
            "unit": unit,
            "sessions_logged": 0,
            "cue": cue,
        }

    latest = history[-1]
    last_date = latest.get("date")
    last_weight = _clean_num(latest.get("weight_lb", 0))
    last_reps = [int(r) for r in latest.get("reps", [])]
    last_e1rm = _entry_e1rm(latest)

    prior = history[:-1]
    if len(prior) >= 2:
        trailing = prior[-TRAILING_PEAK_WINDOW:]
        baseline_e1rm = round(max(_entry_e1rm(e) for e in trailing), 2)
    else:
        baseline_e1rm = round(max(_entry_e1rm(e) for e in history), 2)

    # Cut-safety regression check: >= 2 prior sessions and > 10% drop below trailing 3-session peak e1RM.
    drop_ratio = (
        (baseline_e1rm - last_e1rm) / baseline_e1rm
        if len(prior) >= 2 and baseline_e1rm > 0
        else 0.0
    )

    hit_rep_ceiling = len(last_reps) >= target_sets and all(r >= rep_max for r in last_reps)

    if len(prior) >= 2 and baseline_e1rm > 0 and drop_ratio > REGRESSION_THRESHOLD:
        status = "regression_alert"
        recommended_weight = last_weight
        recommended_reps = rep_min
        drop_pct = round(drop_ratio * 100)
        cue = f"Down {drop_pct}% vs baseline — check recovery or deficit"
    elif hit_rep_ceiling:
        status = "ready_to_increase"
        if increment_lb > 0:
            recommended_weight = _clean_num(last_weight + increment_lb)
            recommended_reps = rep_min
            cue = (
                f"Hit {len(last_reps)}x{min(last_reps)} at {_fmt_num(last_weight)} {unit} — "
                f"bump to {_fmt_num(recommended_weight)} {unit} next session"
            )
        else:
            recommended_weight = last_weight
            recommended_reps = rep_max
            cue = f"Hit {len(last_reps)}x{min(last_reps)} — Ready to add load or harder variation"
    else:
        status = "building"
        recommended_weight = last_weight
        min_rep = min(last_reps) if last_reps else rep_min
        if len(last_reps) >= target_sets:
            recommended_reps = min(rep_max, max(rep_min, min_rep + 1))
        else:
            recommended_reps = max(rep_min, min(rep_max, min_rep))
        if last_weight > 0:
            cue = (
                f"Hold {_fmt_num(last_weight)} {unit} — "
                f"build toward {target_sets}x{rep_max} (last {len(last_reps)}x{min_rep})"
            )
        else:
            cue = f"Build toward {target_sets}x{rep_max} (last {len(last_reps)}x{min_rep})"

    return {
        "exercise_id": exercise_id,
        "last_date": last_date,
        "last_weight_lb": last_weight,
        "last_reps": last_reps,
        "last_e1rm": last_e1rm,
        "baseline_e1rm": baseline_e1rm,
        "status": status,
        "recommended_weight_lb": recommended_weight,
        "recommended_reps": recommended_reps,
        "rep_range": [rep_min, rep_max],
        "target_sets": target_sets,
        "increment_lb": increment_lb,
        "unit": unit,
        "sessions_logged": len(history),
        "cue": cue,
    }


def _day_exercise_ids(day: dict[str, Any]) -> list[str]:
    ids: list[str] = []
    for block in day.get("plan", {}).get("blocks", []):
        if block.get("kind") in ("warm_up", "cool_down", "ride"):
            continue
        for item in block.get("items", []):
            eid = item.get("exercise_id")
            if eid and eid not in ids:
                ids.append(eid)
    return ids


def program_status(program: dict[str, Any], lifts: list[dict[str, Any]]) -> dict[str, Any]:
    """Structured summary of the 7-day schedule, per-day metadata, progression, and cut-safety alerts."""
    progression_map: dict[str, dict[str, Any]] = {}
    for eid in program.get("progression", {}):
        progression_map[eid] = exercise_progression(program, lifts, eid)

    days_summary: dict[str, dict[str, Any]] = {}
    for day_id, day in program.get("days", {}).items():
        plan = day["plan"]
        main_ids = _day_exercise_ids(day)
        days_summary[day_id] = {
            "id": day["id"],
            "name": day["name"],
            "weekday": day["weekday"],
            "kind": day["kind"],
            "optional": bool(day.get("optional", False)),
            "minutes": plan["request"]["minutes"],
            "title": plan["title"],
            "exercises": main_ids,
        }

    alerts = [p for p in progression_map.values() if p["status"] == "regression_alert"]
    ready = [p for p in progression_map.values() if p["status"] == "ready_to_increase"]

    return {
        "program_id": program["id"],
        "name": program["name"],
        "description": program.get("description", ""),
        "schedule": dict(program["schedule"]),
        "training_days": list(program["training_days"]),
        "zone2_days": list(program["zone2_days"]),
        "days": days_summary,
        "progression": progression_map,
        "ready_to_increase": ready,
        "cut_safety_alerts": alerts,
        "total_logged_entries": len(lifts),
    }


# ---------------------------------------------------------------- plan rendering & build

def _format_weight_implement(weight_lb: int | float, unit: str, implement: str) -> str:
    w = _fmt_num(weight_lb)
    if implement.startswith("two "):
        return f"two {w} {unit} {implement[4:]}"
    if implement.startswith("one "):
        return f"one {w} {unit} {implement[4:]}"
    if implement:
        return f"{w} {unit} {implement}"
    return f"{w} {unit}"


def _build_load_note(
    meta: dict[str, Any],
    prog: dict[str, Any],
    existing_note: str | None,
) -> str | None:
    implement = str(meta.get("implement", "")).strip()
    rep_min, rep_max = prog["rep_range"]
    target_sets = prog["target_sets"]
    unit = prog["unit"]
    rec_w = prog["recommended_weight_lb"]
    inc = prog["increment_lb"]
    status = prog["status"]

    if rec_w and rec_w > 0:
        base = _format_weight_implement(rec_w, unit, implement)
        if status == "ready_to_increase" and inc > 0:
            return f"{base} (bump +{_fmt_num(inc)} {unit}, aim {rep_min}-{rep_max} reps)"
        if status == "regression_alert":
            return f"{base} (cut-safety alert: {prog['cue'].lower()}, aim {rep_min}-{rep_max} reps)"
        if status == "building":
            return f"{base} (build toward {target_sets}x{rep_max} reps)"
        return f"{base} (aim {rep_min}-{rep_max} reps)"

    # Bodyweight or band exercises (weight_lb == 0)
    base = implement or existing_note or "bodyweight"
    if status == "ready_to_increase":
        return f"{base} (ready to add load or harder variation)"
    if status == "building":
        return f"{base} (build toward {target_sets}x{rep_max})"
    return existing_note or f"{base} (aim {rep_min}-{rep_max})"


def render_plan_with_loads(
    program: dict[str, Any],
    lifts: list[dict[str, Any]],
    day_id: str,
) -> dict[str, Any]:
    """Return a deep-copied session_plan dict with live load_note strings injected from the lift log."""
    days = program.get("days", {})
    if day_id not in days:
        valid = ", ".join(sorted(days))
        raise KeyError(f"Unknown day_id {day_id!r}; expected one of: {valid}")

    plan = copy.deepcopy(days[day_id]["plan"])
    prog_defs = program.get("progression", {})

    for block in plan.get("blocks", []):
        if block.get("kind") in ("warm_up", "cool_down", "ride"):
            continue
        for item in block.get("items", []):
            eid = item.get("exercise_id")
            if eid not in prog_defs:
                continue
            prog = exercise_progression(program, lifts, eid)
            note = _build_load_note(prog_defs[eid], prog, item.get("load_note"))
            if note:
                item["load_note"] = note

    return plan


def inject_peloton_mode(html: str, peloton_mode: bool = False) -> str:
    """Add non-breaking ?mode=peloton saddle view CSS/JS (and pre-enable when peloton_mode=True)."""
    if peloton_mode:
        html = html.replace('<html lang="en">', '<html lang="en" class="peloton-mode">', 1)
    if 'id="peloton-saddle-style"' not in html and "</head>" in html:
        html = html.replace("</head>", _PELOTON_SADDLE_CSS + "\n</head>", 1)
    if 'id="peloton-saddle-script"' not in html and "</body>" in html:
        html = html.replace("</body>", _PELOTON_SADDLE_JS + "\n</body>", 1)
    return html


def build_day_session(
    day_id: str,
    out_dir: Path | str | None = None,
    state_dir: Path | str | None = None,
    program_id: str = DEFAULT_PROGRAM_ID,
    peloton_mode: bool = False,
    session_date: str | None = None,
    profile: str | None = None,
) -> dict[str, Any]:
    """Validate a program day with live target loads and build plan/session JSON, TXT, and HTML."""
    program = load_program(program_id)
    lifts = read_lifts(state_dir)
    plan = render_plan_with_loads(program, lifts, day_id)

    date_str = session_date or dt.date.today().isoformat()
    dt.date.fromisoformat(date_str)
    target_dir = Path(out_dir) if out_dir is not None else (ROOT / "sessions" / f"{date_str}-{day_id}")

    prof_path, _ = profile_path(profile)
    data = Data()
    counts, _ = load_profile(prof_path, data)

    workout, check_result = plan_to_workout.convert(plan, data, counts, "plan.json")

    import build_player
    from move_library import load_silver_library

    target_dir.mkdir(parents=True, exist_ok=True)
    plan_file = target_dir / "plan.json"
    workout_file = target_dir / "session.json"
    text_file = target_dir / "session.txt"
    html_file = target_dir / "session.html"

    plan_file.write_text(json.dumps(plan, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    workout_file.write_text(json.dumps(workout, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    text_file.write_text(
        plan_to_workout.render_text(workout, check_result["summary"]["total_s"]),
        encoding="utf-8",
    )

    raw_html = build_player.build(workout, load_silver_library())
    final_html = inject_peloton_mode(raw_html, peloton_mode=peloton_mode)
    html_file.write_text(final_html, encoding="utf-8")

    return {
        "program_id": program["id"],
        "day_id": day_id,
        "date": date_str,
        "out_dir": str(target_dir),
        "plan_path": str(plan_file),
        "workout_path": str(workout_file),
        "text_path": str(text_file),
        "html_path": str(html_file),
        "steps": len(workout["steps"]),
        "planned_s": plan_to_workout.planned_length(workout),
        "checker_s": check_result["summary"]["total_s"],
        "peloton_mode": peloton_mode,
        "check_result": check_result,
    }


# ---------------------------------------------------------------- text formatting

def format_show(program: dict[str, Any]) -> str:
    lines = [f"{program['name']} ({program['id']})", program.get("description", ""), ""]
    lines.append("Weekly schedule:")
    for weekday in WEEKDAYS:
        slot = program["schedule"].get(weekday, "rest")
        if slot == "rest":
            lines.append(f"  {weekday.capitalize():<10} Rest / recovery")
            continue
        day = program["days"][slot]
        opt = " (optional)" if day.get("optional") else ""
        mins = day["plan"]["request"]["minutes"]
        lines.append(f"  {weekday.capitalize():<10} {slot:<10} {day['name']} [{mins} min]{opt}")
    lines.append("")
    lines.append("Tracked lifts:")
    for eid, meta in program.get("progression", {}).items():
        w = (
            f"{_fmt_num(meta['default_weight_lb'])} {meta['unit']} (+{_fmt_num(meta['increment_lb'])})"
            if meta.get("increment_lb", 0) > 0
            else "bodyweight/band"
        )
        lines.append(
            f"  {eid:<36} {meta['target_sets']}x{meta['rep_min']}-{meta['rep_max']:<5} {w}"
        )
    return "\n".join(lines)


def format_status(summary: dict[str, Any]) -> str:
    lines = [
        f"{summary['name']} ({summary['program_id']}) — {summary['total_logged_entries']} lift log(s)",
        "",
    ]
    if summary["cut_safety_alerts"]:
        lines.append("CUT-SAFETY ALERTS:")
        for item in summary["cut_safety_alerts"]:
            lines.append(f"  ! {item['exercise_id']}: {item['cue']}")
        lines.append("")
    if summary["ready_to_increase"]:
        lines.append("Ready to increase:")
        for item in summary["ready_to_increase"]:
            lines.append(f"  + {item['exercise_id']}: {item['cue']}")
        lines.append("")
    lines.append("Exercise progression:")
    for eid, p in summary["progression"].items():
        last = (
            f"{p['last_date']} {_fmt_num(p['last_weight_lb'])} {p['unit']} {p['last_reps']}"
            if p["last_date"]
            else "no logs yet"
        )
        lines.append(f"  {eid:<36} [{p['status']:<17}] {last} | {p['cue']}")
    return "\n".join(lines)


# ---------------------------------------------------------------- CLI

def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Fond Fitness repeatable program & progressive overload tracker.",
    )
    sub = parser.add_subparsers(dest="command", required=True)

    p_show = sub.add_parser("show", help="Show the 7-day program schedule and tracked lifts.")
    p_show.add_argument("--program", default=DEFAULT_PROGRAM_ID, help="Program ID or JSON path.")
    p_show.add_argument("--json", action="store_true", help="Output JSON.")

    p_status = sub.add_parser("status", help="Show progressive overload status and cut-safety alerts.")
    p_status.add_argument("--program", default=DEFAULT_PROGRAM_ID, help="Program ID or JSON path.")
    p_status.add_argument("--state-dir", help="Override state directory (default FOND_FITNESS_STATE or profile/).")
    p_status.add_argument("--json", action="store_true", help="Output JSON.")

    p_log = sub.add_parser("log", help="Log a completed lift session to lifts.jsonl.")
    p_log.add_argument("exercise_id", help="Silver exercise ID (e.g. dumbbell-floor-press).")
    p_log.add_argument("--weight", type=float, required=True, help="Weight in lb (use 0 for bodyweight).")
    p_log.add_argument("--reps", required=True, help='Comma-separated reps per set, e.g. "10,10,10,10".')
    p_log.add_argument("--date", dest="day", help="Session date YYYY-MM-DD (default today).")
    p_log.add_argument("--rpe", type=float, help="Optional session RPE (1-10).")
    p_log.add_argument("--note", help="Optional note.")
    p_log.add_argument("--program", default=DEFAULT_PROGRAM_ID, help="Program ID for progression cue.")
    p_log.add_argument("--state-dir", help="Override state directory.")
    p_log.add_argument("--json", action="store_true", help="Output JSON.")

    p_build = sub.add_parser("build", help="Build a validated follow-along session with live target loads.")
    p_build.add_argument("day_id", help="Day slot ID (e.g. upper-a, lower-a, zone2-a).")
    p_build.add_argument("--out", help="Output folder (default sessions/<date>-<day_id>/).")
    p_build.add_argument("--date", dest="session_date", help="Session date YYYY-MM-DD (default today).")
    p_build.add_argument("--program", default=DEFAULT_PROGRAM_ID, help="Program ID or JSON path.")
    p_build.add_argument("--state-dir", help="Override state directory.")
    p_build.add_argument("--profile", help="Equipment profile path.")
    p_build.add_argument("--peloton-mode", action="store_true", help="Enable high-contrast large-font saddle mode by default.")
    p_build.add_argument("--json", action="store_true", help="Output JSON.")

    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        if args.command == "show":
            program = load_program(args.program)
            if args.json:
                print(json.dumps(program, indent=1, ensure_ascii=False))
            else:
                print(format_show(program))
            return 0

        if args.command == "status":
            program = load_program(args.program)
            lifts = read_lifts(args.state_dir)
            summary = program_status(program, lifts)
            if args.json:
                print(json.dumps(summary, indent=1, ensure_ascii=False))
            else:
                print(format_status(summary))
            return 0

        if args.command == "log":
            entry = log_lift(
                args.state_dir,
                args.exercise_id,
                args.weight,
                args.reps,
                day=args.day,
                rpe=args.rpe,
                note=args.note,
            )
            program = load_program(args.program)
            lifts = read_lifts(args.state_dir)
            prog = exercise_progression(program, lifts, args.exercise_id)
            out = {"logged": entry, "progression": prog}
            if args.json:
                print(json.dumps(out, indent=1, ensure_ascii=False))
            else:
                print(
                    f"Logged {entry['exercise_id']} on {entry['date']}: "
                    f"{_fmt_num(entry['weight_lb'])} lb x {entry['reps']} "
                    f"(e1RM {entry['e1rm']} lb, volume {entry['volume']} lb)"
                )
                print(f"Next: [{prog['status']}] {prog['cue']}")
            return 0

        if args.command == "build":
            result = build_day_session(
                args.day_id,
                out_dir=args.out,
                state_dir=args.state_dir,
                program_id=args.program,
                peloton_mode=args.peloton_mode,
                session_date=args.session_date,
                profile=args.profile,
            )
            if args.json:
                print(json.dumps(result, indent=1, ensure_ascii=False))
            else:
                print(
                    f"Built {result['day_id']} ({result['steps']} steps, "
                    f"{plan_to_workout.clock_text(result['planned_s'])}): "
                    f"{result['html_path']}"
                )
            return 0
    except (FileNotFoundError, KeyError, ValueError, InputError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2
    except plan_to_workout.PlanRejected as exc:
        print(f"plan rejected:\n{exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
