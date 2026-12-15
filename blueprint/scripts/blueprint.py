#!/usr/bin/env python3
"""Fond Blueprint v1 — Cross-channel 90-day Shred & Eat-What-We-Want engine.

    python3 -I blueprint/scripts/blueprint.py status [--json] [--date YYYY-MM-DD]
    python3 -I blueprint/scripts/blueprint.py checkin [--weight LB] [--steps N] [--sleep H]
                                                      [--creatine | --no-creatine]
                                                      [--workout | --no-workout] [--zone2 | --no-zone2]
                                                      [--calories | --no-calories] [--protein | --no-protein]
                                                      [--date YYYY-MM-DD] [--note TEXT]
    python3 -I blueprint/scripts/blueprint.py draft [--start YYYY-MM-DD] [--force] [--json]
    python3 -I blueprint/scripts/blueprint.py finalize [START] [--json]
    python3 -I blueprint/scripts/blueprint.py install-schedule [--port 8765] [--load] [--print] [--out-dir DIR]

Standard library only. Override storage directories with:
    FOND_BLUEPRINT_DATA  — blueprint config, checkins, ballots, calendar, player cache
    FOND_KITCHEN         — nutrition kitchen state (profile.json, pantry.json, log.jsonl, defaults.json)
    FOND_FITNESS_STATE   — fitness lift log (lifts.jsonl)
    FOND_PLANS           — finalized nutrition plans directory (optional)
"""
from __future__ import annotations

import argparse
import copy
import datetime as dt
import fcntl
import json
import os
import re
import subprocess
import sys
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any
from xml.sax.saxutils import escape as xml_escape

_SCRIPTS_DIR = Path(__file__).resolve().parent
BLUEPRINT_ROOT = _SCRIPTS_DIR.parent
REPO_ROOT = BLUEPRINT_ROOT.parent
FITNESS_SCRIPTS = REPO_ROOT / "fitness" / "scripts"
NUTRITION_SCRIPTS = REPO_ROOT / "nutrition" / "scripts"

for _p in (str(FITNESS_SCRIPTS), str(NUTRITION_SCRIPTS)):
    if _p not in sys.path:
        sys.path.insert(0, _p)

import catalog  # noqa: E402
import intake  # noqa: E402
import pantry as pt  # noqa: E402
import program as fitness_program  # noqa: E402
import week  # noqa: E402

DATA_ENV_VAR = "FOND_BLUEPRINT_DATA"
PLANS_ENV_VAR = "FOND_PLANS"
DEFAULT_DATA_DIR = BLUEPRINT_ROOT / "data"
CHECKINS_FILENAME = "checkins.jsonl"
CONFIG_FILENAME = "blueprint.json"
PROFILES_FILENAME = "profiles.json"
CALENDAR_FILENAME = "calendar.ics"
LAUNCHD_PATH = "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
WEEKDAYS = ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday")
AVATAR_PALETTE = (
    "#c2522d",
    "#1f6f54",
    "#2563eb",
    "#7c3aed",
    "#b45309",
    "#be185d",
    "#0f766e",
    "#4338ca",
)
_HEX_COLOR_RE = re.compile(r"^#[0-9a-fA-F]{6}$")
DEFAULT_PARTNER_PROGRAM_ID = "pilates-sculpt-peloton-4day"


class ProfileNotFoundError(KeyError):
    """Raised when an explicitly requested profile ID does not exist."""

DEFAULT_CONFIG: dict[str, Any] = {
    "name": "90-Day Shred & Eat-What-We-Want Blueprint",
    "start_date": "2026-12-14",
    "duration_days": 90,
    "phase": "cut",
    "program_id": "shred-upper-lower-4day",
    "goals": {
        "deficit_kcal_range": [300, 500],
        "weekly_loss_pct_range": [0.5, 1.0],
        "protein_g_per_lb": 1.0,
        "lifts_per_week": 4,
        "zone2_per_week": 2,
        "steps_daily": 8000,
        "steps_stretch": 10000,
        "sleep_hours_range": [7.0, 9.0],
        "creatine_g": 5,
    },
    "schedule": {
        "draft_day": "thursday",
        "draft_time": "17:00",
        "lock_day": "saturday",
        "lock_time": "18:00",
        "shop_day": "sunday",
        "shop_time": "10:00",
        "workout_time": "07:00",
        "zone2_time": "07:30",
    },
    "server": {
        "host": "0.0.0.0",
        "port": 8765,
        "tailnet_host": "dev-hub.taild8ff28.ts.net",
    },
}

CRAVING_SYNONYMS: dict[str, tuple[str, ...]] = {
    "burger": ("burger", "smash", "beef"),
    "burgers": ("burger", "smash", "beef"),
    "wrap": ("wrap", "wraps", "roll", "pita", "tortilla"),
    "wraps": ("wrap", "wraps", "roll", "pita", "tortilla"),
    "pasta": ("pasta", "marinara", "tuscan", "noodle", "spaghetti"),
    "taco": ("taco", "tacos", "quesadilla", "fajita", "burrito", "mexican"),
    "tacos": ("taco", "tacos", "quesadilla", "fajita", "burrito", "mexican"),
    "steak": ("steak", "sirloin", "chimichurri", "beef"),
    "sweet": ("chocolate", "peanut", "berry", "banana", "pancake", "oats", "honey", "shake", "protein-bowl"),
    "dessert": ("chocolate", "peanut", "berry", "banana", "pancake", "protein-bowl", "shake"),
    "chocolate": ("chocolate", "cocoa", "peanut-butter"),
    "spicy": ("spicy", "buffalo", "hot", "chili", "fajitas", "curry", "quesadillas"),
    "crispy": ("crispy", "sandwich", "sandwiches", "smash", "quesadillas"),
    "comfort": ("pasta", "burger", "chili", "meatballs", "pancakes", "quesadillas", "potatoes", "sandwich"),
    "seafood": ("shrimp", "fish", "cod", "tuna"),
    "quick": ("wrap", "shake", "bowl", "toast", "scramble", "roll-ups", "pita"),
}


# ---------------------------------------------------------------- paths & IO


def default_data_dir(data_dir: Path | str | None = None) -> Path:
    if data_dir is not None:
        return Path(data_dir)
    env = os.environ.get(DATA_ENV_VAR)
    if env:
        return Path(env)
    return DEFAULT_DATA_DIR


def resolve_plans_dir(data_dir: Path | str | None = None, plans_dir: Path | str | None = None) -> Path:
    """Resolve finalized nutrition plans folder.

    Uses FOND_PLANS if set; if running in an isolated test environment
    (FOND_BLUEPRINT_DATA or data_dir != default, or FOND_KITCHEN overridden),
    keeps finalized plans inside the isolated data_dir/plans so tests never
    pollute real nutrition/plans/.
    """
    if plans_dir is not None:
        return Path(plans_dir)
    env_plans = os.environ.get(PLANS_ENV_VAR)
    if env_plans:
        return Path(env_plans)
    resolved_data = default_data_dir(data_dir).resolve()
    is_custom_data = resolved_data != DEFAULT_DATA_DIR.resolve()
    env_kitchen = os.environ.get("FOND_KITCHEN")
    is_custom_kitchen = bool(
        env_kitchen and Path(env_kitchen).resolve() != (REPO_ROOT / "nutrition" / "kitchen").resolve()
    )
    if is_custom_data or is_custom_kitchen:
        return resolved_data / "plans"
    return REPO_ROOT / "nutrition" / "plans"


def write_atomic(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(f".{path.name}.{os.getpid()}.tmp")
    tmp.write_bytes(text.encode("utf-8"))
    os.replace(tmp, path)


def write_json_atomic(path: Path, payload: Any) -> None:
    write_atomic(path, json.dumps(payload, indent=2, ensure_ascii=False) + "\n")


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _parse_date(val: date | str | None) -> date:
    if val is None:
        return date.today()
    if isinstance(val, date) and not isinstance(val, datetime):
        return val
    try:
        return date.fromisoformat(str(val))
    except ValueError as exc:
        raise ValueError(f"Invalid ISO date {val!r}; expected YYYY-MM-DD") from exc


def load_config(data_dir: Path | str | None = None) -> dict[str, Any]:
    ddir = default_data_dir(data_dir)
    for candidate in (ddir / CONFIG_FILENAME, DEFAULT_DATA_DIR / CONFIG_FILENAME):
        if candidate.is_file():
            raw = json.loads(candidate.read_text(encoding="utf-8"))
            merged = copy.deepcopy(DEFAULT_CONFIG)
            for k, v in raw.items():
                if isinstance(v, dict) and isinstance(merged.get(k), dict):
                    merged[k].update(v)
                else:
                    merged[k] = v
            return merged
    return copy.deepcopy(DEFAULT_CONFIG)


def load_nutrition_state() -> dict[str, Any]:
    cat = catalog.load()
    kdir = pt.kitchen_dir()
    profile = pt.load_profile(kdir)
    pantry_data = pt.load_pantry(kdir)
    log = pt.read_log(kdir)
    equipment = pt.load_equipment(kdir)
    defaults = pt.load_defaults(kdir)
    return {
        "cat": cat,
        "kitchen_dir": kdir,
        "profile": profile,
        "pantry": pantry_data,
        "log": log,
        "equipment": equipment,
        "defaults": defaults,
    }


def _to_jsonable(obj: Any) -> Any:
    if isinstance(obj, date):
        return obj.isoformat()
    if isinstance(obj, Path):
        return str(obj)
    if isinstance(obj, dict):
        return {k: _to_jsonable(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return [_to_jsonable(v) for v in obj]
    return obj


# ---------------------------------------------------------------- first-class household profiles


def profiles_path(data_dir: Path | str | None = None) -> Path:
    return default_data_dir(data_dir) / PROFILES_FILENAME


def _compute_initials(name: str) -> str:
    parts = [p for p in re.split(r"\s+", str(name or "").strip()) if p]
    if not parts:
        return "?"
    if len(parts) >= 2:
        return (parts[0][0] + parts[1][0]).upper()
    return parts[0][0].upper()


def _slugify_profile_id(name: str, existing_ids: set[str]) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", str(name or "").strip().lower()).strip("-")
    if not base:
        base = "member"
    candidate = base
    n = 2
    while candidate in existing_ids:
        candidate = f"{base}-{n}"
        n += 1
    return candidate


def _pick_avatar_color(requested: str | None, used_colors: set[str]) -> str:
    if requested and isinstance(requested, str) and _HEX_COLOR_RE.match(requested.strip()):
        return requested.strip().lower()
    for color in AVATAR_PALETTE:
        if color.lower() not in used_colors:
            return color
    return AVATAR_PALETTE[len(used_colors) % len(AVATAR_PALETTE)]


def _parse_word_list(value: Any) -> list[str]:
    if value is None:
        return []
    if isinstance(value, str):
        raw = [part.strip().lower() for part in value.split(",") if part.strip()]
    elif isinstance(value, (list, tuple)):
        raw = [str(item).strip().lower() for item in value if str(item).strip()]
    else:
        raise ValueError("avoid and allergies must be a list of words or comma-separated string")
    return list(dict.fromkeys(raw))


def _estimate_carbs_fat(kcal: float, protein: float) -> tuple[int, int]:
    fat = max(35, round((kcal * 0.28) / 9.0 / 5.0) * 5)
    rem_kcal = max(0.0, kcal - protein * 4.0 - fat * 9.0)
    carbs = max(40, round(rem_kcal / 4.0 / 5.0) * 5)
    return int(carbs), int(fat)


def _normalize_macro_dict(
    raw: dict[str, Any] | None,
    fallback_kcal: float,
    fallback_protein: float,
    fallback_carbs: float | None = None,
    fallback_fat: float | None = None,
) -> dict[str, int]:
    src = raw if isinstance(raw, dict) else {}
    kcal = int(round(float(src["kcal"]))) if src.get("kcal") is not None else int(round(float(fallback_kcal)))
    protein = int(round(float(src["protein"]))) if src.get("protein") is not None else int(round(float(fallback_protein)))
    if kcal < 800 or kcal > 8000:
        raise ValueError(f"kcal must be between 800 and 8000; got {kcal}")
    if protein < 20 or protein > 500:
        raise ValueError(f"protein must be between 20 and 500; got {protein}")
    est_c, est_f = _estimate_carbs_fat(kcal, protein)
    carbs = int(round(float(src["carbs"]))) if src.get("carbs") is not None else (
        int(round(float(fallback_carbs))) if fallback_carbs is not None else est_c
    )
    fat = int(round(float(src["fat"]))) if src.get("fat") is not None else (
        int(round(float(fallback_fat))) if fallback_fat is not None else est_f
    )
    return {"kcal": kcal, "protein": protein, "carbs": max(0, carbs), "fat": max(0, fat)}


def _program_schedule_days(program_id: str) -> tuple[list[str], list[str]]:
    prog = fitness_program.load_program(program_id)
    return list(prog.get("training_days") or []), list(prog.get("zone2_days") or [])


def _owner_profile(profiles: list[dict[str, Any]]) -> dict[str, Any]:
    for prof in profiles:
        if prof.get("role") == "owner":
            return prof
    return profiles[0]


def _is_owner_profile(profile: dict[str, Any], profiles: list[dict[str, Any]]) -> bool:
    return bool(profiles) and _owner_profile(profiles)["id"] == profile["id"]


def _profile_to_nutrition_member(prof: dict[str, Any]) -> dict[str, Any]:
    nut = prof["nutrition"]
    return {
        "id": prof["id"],
        "name": prof["name"],
        "role": prof.get("role", "member"),
        "targets": dict(nut["targets"]),
        "training_day_targets": dict(nut["training_day_targets"]),
        "rest_day_targets": dict(nut["rest_day_targets"]),
        "portion": round(float(nut["portion"]), 2),
        "avoid": list(nut.get("avoid") or []),
        "allergies": list(nut.get("allergies") or []),
    }


def _build_nutrition_profile_update(
    profiles: list[dict[str, Any]],
    existing_kitchen: dict[str, Any],
) -> dict[str, Any]:
    updated = copy.deepcopy(existing_kitchen)
    owner = _owner_profile(profiles)
    members = [_profile_to_nutrition_member(p) for p in profiles]

    all_avoid: list[str] = []
    all_allergies: list[str] = []
    for p in profiles:
        for w in p["nutrition"].get("avoid") or []:
            if w not in all_avoid:
                all_avoid.append(w)
        for w in p["nutrition"].get("allergies") or []:
            if w not in all_allergies:
                all_allergies.append(w)

    updated["people"] = len(profiles)
    updated["members"] = members
    updated["avoid"] = all_avoid
    updated["allergies"] = all_allergies
    updated["training_days"] = list(owner["fitness"].get("training_days") or ["monday", "tuesday", "thursday", "friday"])
    owner_t = owner["nutrition"]["targets"]
    updated["targets"] = {
        "kcal": int(round(owner_t["kcal"])),
        "protein": int(round(owner_t["protein"])),
    }
    return updated


def sync_profiles_to_nutrition(
    profiles: list[dict[str, Any]],
    kitchen_dir: Path | str | None = None,
) -> dict[str, Any]:
    """Atomically sync household profiles to nutrition/kitchen/profile.json."""
    kdir = Path(kitchen_dir) if kitchen_dir is not None else pt.kitchen_dir()
    prof_file = kdir / "profile.json"
    if prof_file.is_file():
        existing = json.loads(prof_file.read_text(encoding="utf-8"))
    else:
        existing = {}
    updated = _build_nutrition_profile_update(profiles, existing)
    write_json_atomic(prof_file, updated)
    return updated


def _validate_nutrition_restrictions(profiles: list[dict[str, Any]], kitchen_dir: Path | str | None = None) -> None:
    cat = catalog.load()
    kdir = Path(kitchen_dir) if kitchen_dir is not None else pt.kitchen_dir()
    existing = json.loads((kdir / "profile.json").read_text(encoding="utf-8")) if (kdir / "profile.json").is_file() else {}
    candidate = _build_nutrition_profile_update(profiles, existing)
    problems = catalog.profile_problems(cat, candidate)
    if problems:
        raise ValueError("; ".join(msg for _, msg in problems))


def _bootstrap_profiles(data_dir: Path) -> list[dict[str, Any]]:
    config = load_config(data_dir)
    goals = config.get("goals", {})
    default_prog_id = config.get("program_id", fitness_program.DEFAULT_PROGRAM_ID)
    default_t_days, default_z2_days = _program_schedule_days(default_prog_id)
    try:
        partner_t_days, partner_z2_days = _program_schedule_days(DEFAULT_PARTNER_PROGRAM_ID)
        partner_prog_id = DEFAULT_PARTNER_PROGRAM_ID
    except FileNotFoundError:
        partner_prog_id = default_prog_id
        partner_t_days, partner_z2_days = default_t_days, default_z2_days

    kdir = pt.kitchen_dir()
    kprof_file = kdir / "profile.json"
    kitchen_prof = json.loads(kprof_file.read_text(encoding="utf-8")) if kprof_file.is_file() else {}
    kitchen_members = week.profile_members(kitchen_prof) if kitchen_prof else []
    kitchen_avoid = list(kitchen_prof.get("avoid") or ["pork"])
    kitchen_allergies = list(kitchen_prof.get("allergies") or [])
    migrated_legacy_wife = False

    profiles: list[dict[str, Any]] = []
    used_colors: set[str] = set()

    if kitchen_members:
        for idx, mem in enumerate(kitchen_members):
            raw_id = str(mem["id"]).strip()
            raw_name = str(mem.get("name") or raw_id).strip()
            is_legacy_wife = raw_id.lower() == "wife"
            if is_legacy_wife:
                migrated_legacy_wife = True
            pid = "partner" if is_legacy_wife else raw_id
            name = "Partner" if (is_legacy_wife and raw_name.lower() == "wife") else raw_name
            is_owner = (mem.get("role") == "owner") or (idx == 0 and not any(m.get("role") == "owner" for m in kitchen_members))
            role = "owner" if is_owner else "member"

            default_color = "#c2522d" if is_owner else ("#1f6f54" if idx == 1 else None)
            color = _pick_avatar_color(default_color, used_colors)
            used_colors.add(color.lower())

            base_t = _normalize_macro_dict(
                mem.get("targets"),
                fallback_kcal=2250 if is_owner else 1700,
                fallback_protein=175 if is_owner else 120,
            )
            train_t = _normalize_macro_dict(
                mem.get("training_day_targets"),
                fallback_kcal=2400 if is_owner else 1750,
                fallback_protein=base_t["protein"],
            )
            rest_t = _normalize_macro_dict(
                mem.get("rest_day_targets"),
                fallback_kcal=2100 if is_owner else 1650,
                fallback_protein=base_t["protein"],
            )
            prog_id = default_prog_id if is_owner else partner_prog_id
            t_days = list(kitchen_prof.get("training_days") or default_t_days) if is_owner else list(partner_t_days)
            z2_days = list(default_z2_days) if is_owner else list(partner_z2_days)

            profiles.append(
                {
                    "id": pid,
                    "name": name,
                    "role": role,
                    "avatar_color": color,
                    "initials": _compute_initials(name),
                    "setup_complete": True if is_owner else (pid != "partner" or name.lower() != "partner"),
                    "blueprint": {
                        "phase": str(config.get("phase", "cut")),
                        "start_date": str(config.get("start_date", "2026-12-14")),
                        "duration_days": int(config.get("duration_days", 90)),
                        "steps_daily": int(goals.get("steps_daily", 8000)),
                        "steps_stretch": int(goals.get("steps_stretch", 10000)),
                        "sleep_hours_range": [
                            float((goals.get("sleep_hours_range") or [7.0, 9.0])[0]),
                            float((goals.get("sleep_hours_range") or [7.0, 9.0])[1]),
                        ],
                        "creatine_g": int(goals.get("creatine_g", 5)),
                        "lifts_per_week": int(goals.get("lifts_per_week", len(t_days) or 4)),
                        "zone2_per_week": int(goals.get("zone2_per_week", len(z2_days) or 2)),
                    },
                    "nutrition": {
                        "portion": round(float(mem.get("portion", 1.25 if is_owner else 0.85)), 2),
                        "targets": base_t,
                        "training_day_targets": train_t,
                        "rest_day_targets": rest_t,
                        "avoid": list(mem.get("avoid") if mem.get("avoid") is not None else kitchen_avoid),
                        "allergies": list(mem.get("allergies") if mem.get("allergies") is not None else kitchen_allergies),
                    },
                    "fitness": {
                        "program_id": prog_id,
                        "training_days": t_days,
                        "zone2_days": z2_days,
                    },
                }
            )
    else:
        profiles = [
            {
                "id": "brendan",
                "name": "Brendan",
                "role": "owner",
                "avatar_color": "#c2522d",
                "initials": "B",
                "setup_complete": True,
                "blueprint": {
                    "phase": str(config.get("phase", "cut")),
                    "start_date": str(config.get("start_date", "2026-12-14")),
                    "duration_days": int(config.get("duration_days", 90)),
                    "steps_daily": int(goals.get("steps_daily", 8000)),
                    "steps_stretch": int(goals.get("steps_stretch", 10000)),
                    "sleep_hours_range": [7.0, 9.0],
                    "creatine_g": int(goals.get("creatine_g", 5)),
                    "lifts_per_week": 4,
                    "zone2_per_week": 2,
                },
                "nutrition": {
                    "portion": 1.25,
                    "targets": {"kcal": 2250, "protein": 175, "carbs": 215, "fat": 70},
                    "training_day_targets": {"kcal": 2400, "protein": 175, "carbs": 255, "fat": 70},
                    "rest_day_targets": {"kcal": 2100, "protein": 175, "carbs": 180, "fat": 70},
                    "avoid": ["pork"],
                    "allergies": [],
                },
                "fitness": {
                    "program_id": default_prog_id,
                    "training_days": list(default_t_days),
                    "zone2_days": list(default_z2_days),
                },
            },
            {
                "id": "partner",
                "name": "Partner",
                "role": "member",
                "avatar_color": "#1f6f54",
                "initials": "P",
                "setup_complete": False,
                "blueprint": {
                    "phase": "recomp",
                    "start_date": str(config.get("start_date", "2026-12-14")),
                    "duration_days": int(config.get("duration_days", 90)),
                    "steps_daily": 8000,
                    "steps_stretch": 10000,
                    "sleep_hours_range": [7.0, 9.0],
                    "creatine_g": 5,
                    "lifts_per_week": 4,
                    "zone2_per_week": 2,
                },
                "nutrition": {
                    "portion": 0.85,
                    "targets": {"kcal": 1700, "protein": 120, "carbs": 175, "fat": 55},
                    "training_day_targets": {"kcal": 1750, "protein": 120, "carbs": 190, "fat": 55},
                    "rest_day_targets": {"kcal": 1650, "protein": 120, "carbs": 165, "fat": 55},
                    "avoid": ["pork"],
                    "allergies": [],
                },
                "fitness": {
                    "program_id": partner_prog_id,
                    "training_days": list(partner_t_days),
                    "zone2_days": list(partner_z2_days),
                },
            },
        ]

    save_profiles(profiles, data_dir=data_dir)
    if migrated_legacy_wife and kprof_file.is_file():
        sync_profiles_to_nutrition(profiles, kitchen_dir=kdir)
    return profiles


def save_profiles(profiles: list[dict[str, Any]], data_dir: Path | str | None = None) -> Path:
    path = profiles_path(data_dir)
    payload = {
        "version": 1,
        "updated_at": _utc_now(),
        "profiles": profiles,
    }
    write_json_atomic(path, payload)
    return path


def load_profiles(data_dir: Path | str | None = None) -> list[dict[str, Any]]:
    ddir = default_data_dir(data_dir)
    path = profiles_path(ddir)
    if not path.is_file():
        return _bootstrap_profiles(ddir)
    raw = json.loads(path.read_text(encoding="utf-8"))
    items = raw.get("profiles") if isinstance(raw, dict) else raw
    if not isinstance(items, list) or not items:
        return _bootstrap_profiles(ddir)
    return items


def resolve_profile(data_dir: Path | str | None = None, profile_id: str | None = None) -> dict[str, Any]:
    """Resolve an active household profile by ID (defaulting to owner/first; ProfileNotFoundError if unknown)."""
    profiles = load_profiles(data_dir)
    if profile_id is None or not str(profile_id).strip():
        return _owner_profile(profiles)
    want = str(profile_id).strip()
    for prof in profiles:
        if prof["id"] == want:
            return prof
    raise ProfileNotFoundError(f"Unknown profile {want!r}")


def profile_fitness_state_dir(data_dir: Path | str | None = None, profile_id: str | None = None) -> Path:
    ddir = default_data_dir(data_dir)
    profiles = load_profiles(ddir)
    prof = resolve_profile(ddir, profile_id)
    return fitness_program.profile_state_dir(prof["id"], is_owner=_is_owner_profile(prof, profiles))


def _profile_member_meta(profiles: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [
        {
            "id": p["id"],
            "name": p["name"],
            "initials": p.get("initials") or _compute_initials(p["name"]),
            "avatar_color": p.get("avatar_color") or AVATAR_PALETTE[0],
            "portion": round(float(p["nutrition"]["portion"]), 2),
            "role": p.get("role", "member"),
            "setup_complete": bool(p.get("setup_complete", True)),
        }
        for p in profiles
    ]


def _profile_day_targets(prof: dict[str, Any], d: date) -> dict[str, Any]:
    wd = WEEKDAYS[d.weekday()]
    t_days = set(prof.get("fitness", {}).get("training_days") or [])
    z2_days = set(prof.get("fitness", {}).get("zone2_days") or [])
    nut = prof["nutrition"]
    if wd in t_days and isinstance(nut.get("training_day_targets"), dict):
        raw = nut["training_day_targets"]
        day_type = "training"
        how = f"{prof['id']} training day"
    elif isinstance(nut.get("rest_day_targets"), dict):
        raw = nut["rest_day_targets"]
        day_type = "zone2" if wd in z2_days else "rest"
        how = f"{prof['id']} rest day"
    else:
        raw = nut["targets"]
        day_type = "standard"
        how = f"{prof['id']} targets"
    out = {
        "kcal": int(round(raw["kcal"])),
        "protein": int(round(raw["protein"])),
        "day_type": day_type,
        "how": how,
    }
    for macro in ("carbs", "fat"):
        if raw.get(macro) is not None:
            out[macro] = int(round(raw[macro]))
    return out


def _apply_profile_payload(
    base: dict[str, Any],
    payload: dict[str, Any],
    *,
    is_create: bool,
    used_colors: set[str],
) -> dict[str, Any]:
    prof = copy.deepcopy(base)
    bp_in = payload.get("blueprint") if isinstance(payload.get("blueprint"), dict) else {}
    nut_in = payload.get("nutrition") if isinstance(payload.get("nutrition"), dict) else {}
    fit_in = payload.get("fitness") if isinstance(payload.get("fitness"), dict) else {}

    old_name = prof.get("name", "")
    if "name" in payload:
        name = str(payload["name"] or "").strip()
        if not name:
            raise ValueError("Profile name cannot be empty")
        prof["name"] = name

    if "initials" in payload and payload["initials"] is not None:
        init_clean = str(payload["initials"]).strip().upper()[:2]
        prof["initials"] = init_clean or _compute_initials(prof["name"])
    elif is_create or prof["name"] != old_name:
        prof["initials"] = _compute_initials(prof["name"])

    if "avatar_color" in payload and payload["avatar_color"] is not None:
        raw_color = str(payload["avatar_color"]).strip()
        if not _HEX_COLOR_RE.match(raw_color):
            raise ValueError(f"avatar_color must be a 6-digit hex color like #c2522d; got {raw_color!r}")
        prof["avatar_color"] = raw_color.lower()
    elif is_create:
        prof["avatar_color"] = _pick_avatar_color(None, used_colors)

    if "role" in payload and payload["role"] in ("owner", "member"):
        prof["role"] = payload["role"]

    if "setup_complete" in payload and payload["setup_complete"] is not None:
        prof["setup_complete"] = bool(payload["setup_complete"])
    elif not is_create and "name" in payload and prof["name"] != old_name and prof["name"].lower() != "partner":
        prof["setup_complete"] = True

    # Blueprint goals
    bp_sec = prof["blueprint"]
    for key in ("phase", "start_date"):
        val = bp_in.get(key) if key in bp_in else payload.get(key)
        if val is not None:
            if key == "start_date":
                _parse_date(val)
            bp_sec[key] = str(val).strip()
    for key, lo, hi in (
        ("duration_days", 7, 365),
        ("steps_daily", 1000, 50000),
        ("steps_stretch", 1000, 60000),
        ("creatine_g", 0, 20),
        ("lifts_per_week", 0, 7),
        ("zone2_per_week", 0, 7),
    ):
        val = bp_in.get(key) if key in bp_in else payload.get(key)
        if val is not None:
            ival = int(val)
            if not (lo <= ival <= hi):
                raise ValueError(f"{key} must be between {lo} and {hi}; got {val}")
            bp_sec[key] = ival

    sleep_range = bp_in.get("sleep_hours_range") if "sleep_hours_range" in bp_in else payload.get("sleep_hours_range")
    sleep_min = bp_in.get("sleep_min") if "sleep_min" in bp_in else payload.get("sleep_min")
    sleep_max = bp_in.get("sleep_max") if "sleep_max" in bp_in else payload.get("sleep_max")
    if isinstance(sleep_range, (list, tuple)) and len(sleep_range) == 2:
        lo_s, hi_s = round(float(sleep_range[0]), 2), round(float(sleep_range[1]), 2)
        if not (3.0 <= lo_s <= hi_s <= 14.0):
            raise ValueError("sleep_hours_range must be within 3.0 to 14.0 hours")
        bp_sec["sleep_hours_range"] = [lo_s, hi_s]
    elif sleep_min is not None or sleep_max is not None:
        cur_lo, cur_hi = bp_sec.get("sleep_hours_range", [7.0, 9.0])
        lo_s = round(float(sleep_min), 2) if sleep_min is not None else float(cur_lo)
        hi_s = round(float(sleep_max), 2) if sleep_max is not None else float(cur_hi)
        if not (3.0 <= lo_s <= hi_s <= 14.0):
            raise ValueError("sleep_min/sleep_max must be within 3.0 to 14.0 hours with sleep_min <= sleep_max")
        bp_sec["sleep_hours_range"] = [lo_s, hi_s]

    # Fitness program & schedule
    fit_sec = prof["fitness"]
    old_program_id = fit_sec.get("program_id")
    new_program_id = fit_in.get("program_id") if "program_id" in fit_in else payload.get("program_id")
    explicit_t_days = "training_days" in fit_in or "training_days" in payload
    explicit_z2_days = "zone2_days" in fit_in or "zone2_days" in payload

    if new_program_id is not None:
        pid_str = str(new_program_id).strip()
        prog_t_days, prog_z2_days = _program_schedule_days(pid_str)
        fit_sec["program_id"] = pid_str
        if is_create or pid_str != old_program_id:
            if not explicit_t_days:
                fit_sec["training_days"] = prog_t_days
            if not explicit_z2_days:
                fit_sec["zone2_days"] = prog_z2_days
            if "lifts_per_week" not in bp_in and "lifts_per_week" not in payload:
                bp_sec["lifts_per_week"] = len(fit_sec["training_days"])
            if "zone2_per_week" not in bp_in and "zone2_per_week" not in payload:
                bp_sec["zone2_per_week"] = len(fit_sec["zone2_days"])

    if explicit_t_days:
        raw_td = fit_in.get("training_days") if "training_days" in fit_in else payload.get("training_days")
        if not isinstance(raw_td, list):
            raise ValueError("training_days must be a list of weekday names")
        clean_td = [str(d).strip().lower() for d in raw_td if str(d).strip().lower() in WEEKDAYS]
        fit_sec["training_days"] = list(dict.fromkeys(clean_td))

    if explicit_z2_days:
        raw_z2 = fit_in.get("zone2_days") if "zone2_days" in fit_in else payload.get("zone2_days")
        if not isinstance(raw_z2, list):
            raise ValueError("zone2_days must be a list of weekday names")
        clean_z2 = [str(d).strip().lower() for d in raw_z2 if str(d).strip().lower() in WEEKDAYS]
        fit_sec["zone2_days"] = list(dict.fromkeys(clean_z2))

    # Nutrition targets, portions, avoids, allergies
    nut_sec = prof["nutrition"]
    portion_val = nut_in.get("portion") if "portion" in nut_in else payload.get("portion")
    if portion_val is not None:
        pval = round(float(portion_val), 2)
        if pval <= 0 or pval > 5.0:
            raise ValueError(f"portion must be between 0.1 and 5.0; got {portion_val}")
        nut_sec["portion"] = pval

    cur_base = nut_sec["targets"]
    cur_train = nut_sec["training_day_targets"]
    cur_rest = nut_sec["rest_day_targets"]

    flat_kcal = payload.get("kcal")
    flat_protein = payload.get("protein")
    flat_carbs = payload.get("carbs")
    flat_fat = payload.get("fat")
    flat_train_kcal = payload.get("training_kcal")
    flat_train_protein = payload.get("training_protein")
    flat_rest_kcal = payload.get("rest_kcal")
    flat_rest_protein = payload.get("rest_protein")

    # Base targets
    base_raw = dict(nut_in.get("targets") or {})
    if flat_kcal is not None and "kcal" not in base_raw:
        base_raw["kcal"] = flat_kcal
    if flat_protein is not None and "protein" not in base_raw:
        base_raw["protein"] = flat_protein
    if flat_carbs is not None and "carbs" not in base_raw:
        base_raw["carbs"] = flat_carbs
    if flat_fat is not None and "fat" not in base_raw:
        base_raw["fat"] = flat_fat
    if base_raw:
        nut_sec["targets"] = _normalize_macro_dict(
            base_raw,
            fallback_kcal=cur_base["kcal"],
            fallback_protein=cur_base["protein"],
        )

    # Training-day targets
    train_raw = dict(nut_in.get("training_day_targets") or {})
    if flat_train_kcal is not None and "kcal" not in train_raw:
        train_raw["kcal"] = flat_train_kcal
    if flat_train_protein is not None and "protein" not in train_raw:
        train_raw["protein"] = flat_train_protein
    elif flat_protein is not None and "protein" not in train_raw:
        train_raw["protein"] = flat_protein
    if flat_kcal is not None and not train_raw.get("kcal") and is_create:
        train_raw["kcal"] = round(float(flat_kcal) + 100)
    if train_raw:
        nut_sec["training_day_targets"] = _normalize_macro_dict(
            train_raw,
            fallback_kcal=cur_train["kcal"] if not is_create else nut_sec["targets"]["kcal"],
            fallback_protein=nut_sec["targets"]["protein"],
        )
    elif base_raw and is_create:
        nut_sec["training_day_targets"] = _normalize_macro_dict(
            {"kcal": nut_sec["targets"]["kcal"] + 100, "protein": nut_sec["targets"]["protein"]},
            fallback_kcal=nut_sec["targets"]["kcal"] + 100,
            fallback_protein=nut_sec["targets"]["protein"],
        )

    # Rest-day targets
    rest_raw = dict(nut_in.get("rest_day_targets") or {})
    if flat_rest_kcal is not None and "kcal" not in rest_raw:
        rest_raw["kcal"] = flat_rest_kcal
    if flat_rest_protein is not None and "protein" not in rest_raw:
        rest_raw["protein"] = flat_rest_protein
    elif flat_protein is not None and "protein" not in rest_raw:
        rest_raw["protein"] = flat_protein
    if flat_kcal is not None and not rest_raw.get("kcal") and is_create:
        rest_raw["kcal"] = max(1200, round(float(flat_kcal) - 100))
    if rest_raw:
        nut_sec["rest_day_targets"] = _normalize_macro_dict(
            rest_raw,
            fallback_kcal=cur_rest["kcal"] if not is_create else nut_sec["targets"]["kcal"],
            fallback_protein=nut_sec["targets"]["protein"],
        )
    elif base_raw and is_create:
        nut_sec["rest_day_targets"] = _normalize_macro_dict(
            {"kcal": max(1200, nut_sec["targets"]["kcal"] - 100), "protein": nut_sec["targets"]["protein"]},
            fallback_kcal=max(1200, nut_sec["targets"]["kcal"] - 100),
            fallback_protein=nut_sec["targets"]["protein"],
        )

    # Keep base targets aligned if only training/rest kcal were edited
    if not base_raw and (train_raw or rest_raw):
        avg_k = round((nut_sec["training_day_targets"]["kcal"] + nut_sec["rest_day_targets"]["kcal"]) / 2.0)
        avg_p = round((nut_sec["training_day_targets"]["protein"] + nut_sec["rest_day_targets"]["protein"]) / 2.0)
        nut_sec["targets"] = _normalize_macro_dict({"kcal": avg_k, "protein": avg_p}, avg_k, avg_p)

    if "avoid" in nut_in or "avoid" in payload:
        raw_avoid = nut_in.get("avoid") if "avoid" in nut_in else payload.get("avoid")
        nut_sec["avoid"] = _parse_word_list(raw_avoid)
    if "allergies" in nut_in or "allergies" in payload:
        raw_all = nut_in.get("allergies") if "allergies" in nut_in else payload.get("allergies")
        nut_sec["allergies"] = _parse_word_list(raw_all)

    return prof


def _refresh_active_ballot_after_profile_change(ddir: Path) -> None:
    active = find_active_ballot(ddir)
    if active is not None:
        enriched = enrich_ballot(active, data_dir=ddir)
        save_ballot(enriched, data_dir=ddir)


def create_profile(
    data_dir: Path | str | None = None,
    payload: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Create a new household profile, sync nutrition/kitchen/profile.json, and refresh active ballot."""
    ddir = default_data_dir(data_dir)
    body = payload if isinstance(payload, dict) else {}
    raw_name = str(body.get("name") or "").strip()
    if not raw_name:
        raise ValueError("name is required to create a profile")

    profiles = load_profiles(ddir)
    existing_ids = {p["id"] for p in profiles}
    used_colors = {str(p.get("avatar_color", "")).lower() for p in profiles}
    config = load_config(ddir)

    req_id = body.get("id")
    pid = _slugify_profile_id(str(req_id) if req_id else raw_name, existing_ids)
    default_prog_id = fitness_program.DEFAULT_PROGRAM_ID
    t_days, z2_days = _program_schedule_days(default_prog_id)

    template: dict[str, Any] = {
        "id": pid,
        "name": raw_name,
        "role": "member",
        "avatar_color": _pick_avatar_color(None, used_colors),
        "initials": _compute_initials(raw_name),
        "setup_complete": True,
        "blueprint": {
            "phase": str(config.get("phase", "cut")),
            "start_date": date.today().isoformat(),
            "duration_days": int(config.get("duration_days", 90)),
            "steps_daily": 8000,
            "steps_stretch": 10000,
            "sleep_hours_range": [7.0, 9.0],
            "creatine_g": 5,
            "lifts_per_week": len(t_days) or 4,
            "zone2_per_week": len(z2_days) or 2,
        },
        "nutrition": {
            "portion": 1.0,
            "targets": {"kcal": 2000, "protein": 150, "carbs": 200, "fat": 65},
            "training_day_targets": {"kcal": 2100, "protein": 150, "carbs": 225, "fat": 65},
            "rest_day_targets": {"kcal": 1900, "protein": 150, "carbs": 175, "fat": 65},
            "avoid": [],
            "allergies": [],
        },
        "fitness": {
            "program_id": default_prog_id,
            "training_days": t_days,
            "zone2_days": z2_days,
        },
    }

    created = _apply_profile_payload(template, body, is_create=True, used_colors=used_colors)
    new_list = profiles + [created]
    _validate_nutrition_restrictions(new_list)
    save_profiles(new_list, data_dir=ddir)
    sync_profiles_to_nutrition(new_list)
    _refresh_active_ballot_after_profile_change(ddir)
    return created


def update_profile(
    data_dir: Path | str | None = None,
    profile_id: str = "",
    payload: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Update an existing household profile, sync nutrition/kitchen/profile.json, and refresh active ballot."""
    ddir = default_data_dir(data_dir)
    body = payload if isinstance(payload, dict) else {}
    profiles = load_profiles(ddir)
    idx = next((i for i, p in enumerate(profiles) if p["id"] == profile_id), None)
    if idx is None:
        raise ProfileNotFoundError(f"Unknown profile {profile_id!r}")

    used_colors = {str(p.get("avatar_color", "")).lower() for i, p in enumerate(profiles) if i != idx}
    updated = _apply_profile_payload(profiles[idx], body, is_create=False, used_colors=used_colors)
    new_list = list(profiles)
    new_list[idx] = updated

    _validate_nutrition_restrictions(new_list)
    save_profiles(new_list, data_dir=ddir)
    sync_profiles_to_nutrition(new_list)
    _refresh_active_ballot_after_profile_change(ddir)
    return updated


def delete_profile(
    data_dir: Path | str | None = None,
    profile_id: str = "",
) -> list[dict[str, Any]]:
    """Delete a household profile (refuses deleting the last remaining profile)."""
    ddir = default_data_dir(data_dir)
    profiles = load_profiles(ddir)
    if not any(p["id"] == profile_id for p in profiles):
        raise ProfileNotFoundError(f"Unknown profile {profile_id!r}")
    if len(profiles) <= 1:
        raise ValueError("Cannot delete the last remaining household profile")

    remaining = [p for p in profiles if p["id"] != profile_id]
    if not any(p.get("role") == "owner" for p in remaining):
        remaining[0]["role"] = "owner"

    save_profiles(remaining, data_dir=ddir)
    sync_profiles_to_nutrition(remaining)
    _refresh_active_ballot_after_profile_change(ddir)
    return remaining


# ---------------------------------------------------------------- daily check-ins & weight trend


_CHECKIN_ALIASES = {
    "weight": "weight_lb",
    "sleep": "sleep_hours",
    "workout": "workout_done",
    "zone2": "zone2_done",
    "calories": "calories_on_target",
    "protein": "protein_on_target",
    "notes": "note",
}

_CHECKIN_FIELDS = {
    "weight_lb",
    "steps",
    "sleep_hours",
    "creatine",
    "workout_done",
    "workout_id",
    "zone2_done",
    "calories_on_target",
    "protein_on_target",
    "kcal",
    "protein_g",
    "note",
}


def checkins_path(data_dir: Path | str | None = None, profile_id: str | None = None) -> Path:
    ddir = default_data_dir(data_dir)
    if profile_id is None or not str(profile_id).strip():
        return ddir / CHECKINS_FILENAME
    profiles = load_profiles(ddir)
    prof = resolve_profile(ddir, profile_id)
    if _is_owner_profile(prof, profiles):
        return ddir / CHECKINS_FILENAME
    return ddir / "checkins" / f"{prof['id']}.jsonl"


def read_checkins(data_dir: Path | str | None = None, profile_id: str | None = None) -> list[dict[str, Any]]:
    """Read checkins jsonl for a profile and merge entries by date (latest fields win per date)."""
    path = checkins_path(data_dir, profile_id=profile_id)
    if not path.is_file():
        return []
    by_date: dict[str, dict[str, Any]] = {}
    with path.open("r", encoding="utf-8") as fh:
        for lineno, raw in enumerate(fh, start=1):
            line = raw.strip()
            if not line:
                continue
            try:
                entry = json.loads(line)
            except json.JSONDecodeError as exc:
                raise ValueError(f"Invalid JSON on line {lineno} of {path}: {exc}") from exc
            day = entry.get("date")
            if not day:
                continue
            merged = by_date.get(day, {"date": day})
            for k, v in entry.items():
                if v is not None:
                    merged[k] = v
            if "note" in merged and "notes" not in merged:
                merged["notes"] = merged["note"]
            elif "notes" in merged and "note" not in merged:
                merged["note"] = merged["notes"]
            by_date[day] = merged
    return [by_date[d] for d in sorted(by_date)]


def _normalize_checkin_fields(fields: dict[str, Any]) -> dict[str, Any]:
    clean: dict[str, Any] = {}
    for raw_k, val in fields.items():
        if val is None:
            continue
        k = _CHECKIN_ALIASES.get(raw_k, raw_k)
        if k not in _CHECKIN_FIELDS:
            continue
        if k == "weight_lb":
            w = round(float(val), 2)
            if w <= 0 or w > 1000:
                raise ValueError(f"weight_lb must be between 0 and 1000; got {val}")
            clean[k] = w
        elif k == "steps":
            s = int(val)
            if s < 0 or s > 200000:
                raise ValueError(f"steps must be >= 0; got {val}")
            clean[k] = s
        elif k == "sleep_hours":
            h = round(float(val), 2)
            if h < 0 or h > 24:
                raise ValueError(f"sleep_hours must be between 0 and 24; got {val}")
            clean[k] = h
        elif k in ("creatine", "workout_done", "zone2_done", "calories_on_target", "protein_on_target"):
            clean[k] = bool(val)
        elif k in ("kcal", "protein_g"):
            num = round(float(val), 1)
            if num < 0:
                raise ValueError(f"{k} must be >= 0; got {val}")
            clean[k] = num
        elif k in ("workout_id", "note"):
            clean[k] = str(val).strip()
    return clean


def log_checkin(
    data_dir: Path | str | None = None,
    day: date | str | None = None,
    profile_id: str | None = None,
    **fields: Any,
) -> dict[str, Any]:
    """Merge partial fields into the latest entry for `day` and atomically append to checkins jsonl."""
    day_str = _parse_date(day).isoformat()
    updates = _normalize_checkin_fields(fields)

    existing_map = {c["date"]: c for c in read_checkins(data_dir, profile_id=profile_id)}
    entry: dict[str, Any] = copy.deepcopy(existing_map.get(day_str, {"date": day_str}))
    entry["date"] = day_str
    entry.update(updates)
    if "note" in entry:
        entry["notes"] = entry["note"]
    entry["updated_at"] = _utc_now()

    target = checkins_path(data_dir, profile_id=profile_id)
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


def weight_trend(
    checkins: list[dict[str, Any]],
    config: dict[str, Any],
    today: date | str | None = None,
) -> dict[str, Any]:
    """Compute 7-day rolling weight averages and Hawks0x 2-week recalibration advice."""
    today_d = _parse_date(today)
    points: list[tuple[date, float]] = []
    for c in checkins:
        w = c.get("weight_lb")
        if w is None:
            continue
        d = _parse_date(c["date"])
        if d <= today_d:
            points.append((d, float(w)))
    points.sort(key=lambda pair: pair[0])

    history = [{"date": d.isoformat(), "weight_lb": round(w, 2)} for d, w in points[-30:]]
    if not points:
        return {
            "latest_lb": None,
            "latest_date": None,
            "avg_7d_lb": None,
            "prev_7d_lb": None,
            "weekly_delta_lb": None,
            "weekly_delta_pct": None,
            "status": "collecting",
            "advice": "Log morning weigh-ins to track your 7-day rolling average.",
            "entries_count": 0,
            "span_days": 0,
            "history": [],
        }

    latest_d, latest_lb = points[-1]
    span_days = (points[-1][0] - points[0][0]).days

    # Primary 7-day window ending today (fall back to window ending at latest_d if >7d stale)
    win_end = today_d if (today_d - latest_d).days < 7 else latest_d
    cur_start = win_end - timedelta(days=6)
    prev_end = cur_start - timedelta(days=1)
    prev_start = prev_end - timedelta(days=6)

    cur_vals = [w for d, w in points if cur_start <= d <= win_end]
    prev_vals = [w for d, w in points if prev_start <= d <= prev_end]

    avg_7d = round(sum(cur_vals) / len(cur_vals), 2) if cur_vals else None
    prev_7d = round(sum(prev_vals) / len(prev_vals), 2) if prev_vals else None

    if len(points) < 2 or span_days < 5:
        return {
            "latest_lb": round(latest_lb, 2),
            "latest_date": latest_d.isoformat(),
            "avg_7d_lb": avg_7d,
            "prev_7d_lb": prev_7d,
            "weekly_delta_lb": None,
            "weekly_delta_pct": None,
            "status": "collecting",
            "advice": "Keep logging morning weigh-ins — need at least 5 days of data for a weekly trend.",
            "entries_count": len(points),
            "span_days": span_days,
            "history": history,
        }

    if avg_7d is not None and prev_7d is not None and prev_7d > 0:
        weekly_delta_lb = round(avg_7d - prev_7d, 2)
        weekly_delta_pct = round((weekly_delta_lb / prev_7d) * 100.0, 2)
    else:
        first_d, first_w = points[0]
        last_d, last_w = points[-1]
        days_diff = max((last_d - first_d).days, 1)
        weekly_delta_lb = round((last_w - first_w) / days_diff * 7.0, 2)
        weekly_delta_pct = round((weekly_delta_lb / first_w) * 100.0, 2) if first_w > 0 else 0.0

    # Loss is negative weekly_delta_pct, so loss_pct_per_wk > 0 means losing weight
    loss_pct_per_wk = -weekly_delta_pct
    if loss_pct_per_wk < 0.25:
        status = "stalled"
        advice = "Weight flat over 2 weeks — consider trimming 100-150 kcal or adding 2,000 steps."
    elif loss_pct_per_wk > 1.2:
        status = "too_fast"
        advice = "Losing faster than 1%/wk — bump calories +150 kcal to protect muscle & lifts."
    else:
        status = "on_track"
        advice = "Right in the 0.5-1% BW/wk sweet spot."

    return {
        "latest_lb": round(latest_lb, 2),
        "latest_date": latest_d.isoformat(),
        "avg_7d_lb": avg_7d,
        "prev_7d_lb": prev_7d,
        "weekly_delta_lb": weekly_delta_lb,
        "weekly_delta_pct": weekly_delta_pct,
        "status": status,
        "advice": advice,
        "entries_count": len(points),
        "span_days": span_days,
        "history": history,
    }


def _compute_today_score(
    today_checkin: dict[str, Any],
    owner_target: dict[str, Any],
    today_workout: dict[str, Any],
    config: dict[str, Any],
    has_lift_today: bool,
) -> dict[str, Any]:
    goals = config.get("goals", {})
    kcal_target = int(round(owner_target["kcal"]))
    protein_target = int(round(owner_target["protein"]))
    steps_goal = int(goals.get("steps_daily", 8000))
    steps_stretch = int(goals.get("steps_stretch", 10000))
    sleep_lo, sleep_hi = goals.get("sleep_hours_range", [7.0, 9.0])
    creatine_g = goals.get("creatine_g", 5)

    logged_kcal = today_checkin.get("kcal")
    cal_done = bool(
        today_checkin.get("calories_on_target") is True
        or (logged_kcal is not None and abs(logged_kcal - kcal_target) <= 0.10 * kcal_target)
    )

    logged_prot = today_checkin.get("protein_g")
    prot_done = bool(
        today_checkin.get("protein_on_target") is True
        or (logged_prot is not None and logged_prot >= 0.90 * protein_target)
    )

    w_kind = today_workout.get("kind", "rest")
    if w_kind == "zone2":
        train_done = bool(today_checkin.get("zone2_done") is True or today_checkin.get("workout_done") is True or has_lift_today)
    else:
        train_done = bool(today_checkin.get("workout_done") is True or has_lift_today or (w_kind == "rest" and today_checkin.get("zone2_done") is True))

    steps_val = today_checkin.get("steps")
    steps_done = bool(steps_val is not None and steps_val >= steps_goal)

    sleep_val = today_checkin.get("sleep_hours")
    creatine_val = bool(today_checkin.get("creatine") is True)
    sleep_ok = bool(sleep_val is not None and float(sleep_lo) <= float(sleep_val) <= float(sleep_hi))
    sleep_creatine_done = sleep_ok and (creatine_val or not creatine_g)

    pillars = [
        {
            "key": "calories",
            "label": "Calorie Target",
            "target": f"{kcal_target} kcal",
            "actual": f"{round(logged_kcal)} kcal" if logged_kcal is not None else ("On target" if cal_done else None),
            "value": f"{round(logged_kcal)} kcal" if logged_kcal is not None else ("On target" if cal_done else "—"),
            "done": cal_done,
        },
        {
            "key": "protein",
            "label": "Protein Target",
            "target": f"{protein_target}g",
            "actual": f"{round(logged_prot)}g" if logged_prot is not None else ("On target" if prot_done else None),
            "value": f"{round(logged_prot)}g" if logged_prot is not None else ("On target" if prot_done else "—"),
            "done": prot_done,
        },
        {
            "key": "training",
            "label": "Training / Zone 2",
            "target": today_workout.get("name", "Rest"),
            "actual": "Logged" if train_done else None,
            "value": "Done" if train_done else "—",
            "done": train_done,
            "optional": bool(today_workout.get("optional") or w_kind == "rest"),
        },
        {
            "key": "steps",
            "label": "Daily Steps",
            "target": f"{steps_goal:,}-{steps_stretch:,}",
            "actual": steps_val,
            "value": f"{steps_val:,}" if steps_val is not None else "—",
            "done": steps_done,
        },
        {
            "key": "sleep_creatine",
            "label": "Sleep & Creatine",
            "target": f"{sleep_lo}-{sleep_hi}h + {creatine_g}g creatine",
            "sleep_hours": sleep_val,
            "creatine": creatine_val,
            "value": (
                f"{sleep_val:g}h" + (" + 5g" if creatine_val else "")
                if sleep_val is not None
                else ("5g creatine" if creatine_val else "—")
            ),
            "done": sleep_creatine_done,
        },
    ]
    score = sum(1 for p in pillars if p["done"])
    return {
        "score": score,
        "completed": score,
        "total": len(pillars),
        "pct": round(score / len(pillars) * 100),
        "pillars": pillars,
        "by_key": {p["key"]: p for p in pillars},
    }


def _exercise_display_name(exercise_id: str) -> str:
    return " ".join(w.capitalize() for w in exercise_id.split("-"))


def _workout_for_weekday(
    program: dict[str, Any],
    prog_summary: dict[str, Any],
    weekday: str,
    profile_id: str | None = None,
) -> dict[str, Any]:
    slot = program.get("schedule", {}).get(weekday, "rest")
    if slot == "rest" or slot not in program.get("days", {}):
        return {
            "day_id": "rest",
            "name": "Rest & Recovery",
            "title": "Rest & Recovery",
            "weekday": weekday,
            "kind": "rest",
            "optional": True,
            "minutes": 0,
            "player_url": None,
            "peloton_url": None,
            "exercises": [],
        }
    day_info = prog_summary["days"][slot]
    exercises = [
        prog_summary["progression"][eid]
        for eid in day_info.get("exercises", [])
        if eid in prog_summary["progression"]
    ]
    prog_id = program["id"]
    if profile_id:
        player_url = f"/player/{slot}.html?profile={profile_id}&program={prog_id}"
        peloton_url = f"/player/{slot}.html?profile={profile_id}&program={prog_id}&mode=peloton"
    else:
        player_url = f"/player/{slot}.html"
        peloton_url = f"/player/{slot}.html?mode=peloton"
    return {
        "day_id": slot,
        "name": day_info["name"],
        "weekday": weekday,
        "kind": day_info["kind"],
        "optional": bool(day_info.get("optional", False)),
        "minutes": day_info["minutes"],
        "title": day_info["name"],
        "full_title": day_info["title"],
        "player_url": player_url,
        "peloton_url": peloton_url,
        "exercises": exercises,
    }


def program_for_profile(
    data_dir: Path | str | None = None,
    profile_id: str | None = None,
) -> dict[str, Any]:
    """Return the GET /api/program payload for a specific household profile."""
    ddir = default_data_dir(data_dir)
    prof = resolve_profile(ddir, profile_id)
    pid = prof["id"]
    program_id = prof.get("fitness", {}).get("program_id") or fitness_program.DEFAULT_PROGRAM_ID
    prog = fitness_program.load_program(program_id)
    state_dir = profile_fitness_state_dir(ddir, pid)
    lifts = fitness_program.read_lifts(state_dir)
    summary = fitness_program.program_status(prog, lifts)

    days_array: list[dict[str, Any]] = []
    for wd in WEEKDAYS:
        slot = prog.get("schedule", {}).get(wd, "rest")
        if slot == "rest" or slot not in prog.get("days", {}):
            days_array.append(
                {
                    "weekday": wd,
                    "day_id": None,
                    "title": "Rest & Recovery",
                    "name": "Rest & Recovery",
                    "kind": "rest",
                    "minutes": 0,
                    "optional": True,
                    "player_url": None,
                    "peloton_url": None,
                    "exercises": [],
                }
            )
            continue
        dinfo = summary["days"][slot]
        exercises_out = []
        for eid in dinfo.get("exercises", []):
            p = summary["progression"].get(eid, {})
            rep_range = p.get("rep_range") or [8, 12]
            exercises_out.append(
                {
                    "id": eid,
                    "name": _exercise_display_name(eid),
                    "sets": p.get("target_sets", 3),
                    "rep_min": rep_range[0],
                    "rep_max": rep_range[1],
                    "progression": p,
                }
            )
        days_array.append(
            {
                "weekday": wd,
                "day_id": slot,
                "title": dinfo["name"],
                "name": dinfo["name"],
                "full_title": dinfo["title"],
                "kind": dinfo["kind"],
                "minutes": dinfo["minutes"],
                "optional": bool(dinfo.get("optional", False)),
                "player_url": f"/player/{slot}.html?profile={pid}&program={summary['program_id']}",
                "peloton_url": f"/player/{slot}.html?profile={pid}&program={summary['program_id']}&mode=peloton",
                "exercises": exercises_out,
            }
        )

    return {
        "profile_id": pid,
        "program_id": summary["program_id"],
        "available_programs": fitness_program.list_programs(),
        "name": summary["name"],
        "description": summary["description"],
        "schedule": summary["schedule"],
        "training_days": summary["training_days"],
        "zone2_days": summary["zone2_days"],
        "days": days_array,
        "days_by_id": summary["days"],
        "progression": summary["progression"],
        "ready_to_increase": summary["ready_to_increase"],
        "cut_safety_alerts": summary["cut_safety_alerts"],
        "total_logged_entries": summary["total_logged_entries"],
        "recent_lifts": lifts[-20:],
    }


def program_payload(
    data_dir: Path | str | None = None,
    profile_id: str | None = None,
) -> dict[str, Any]:
    """Backwards-compatible alias for program_for_profile()."""
    return program_for_profile(data_dir=data_dir, profile_id=profile_id)


def blueprint_summary(
    data_dir: Path | str | None = None,
    today: date | str | None = None,
    profile_id: str | None = None,
) -> dict[str, Any]:
    """Build the complete per-profile GET /api/blueprint dashboard payload."""
    ddir = default_data_dir(data_dir)
    base_config = load_config(ddir)
    profiles = load_profiles(ddir)
    active_profile = resolve_profile(ddir, profile_id)
    pid = active_profile["id"]
    is_owner = _is_owner_profile(active_profile, profiles)

    prof_bp = active_profile.get("blueprint", {})
    prof_fit = active_profile.get("fitness", {})
    config = copy.deepcopy(base_config)
    config["phase"] = prof_bp.get("phase", config.get("phase", "cut"))
    config["start_date"] = prof_bp.get("start_date", config.get("start_date", "2026-12-14"))
    config["duration_days"] = int(prof_bp.get("duration_days", config.get("duration_days", 90)))
    config["program_id"] = prof_fit.get("program_id", config.get("program_id", fitness_program.DEFAULT_PROGRAM_ID))
    config["goals"].update(
        {
            "steps_daily": int(prof_bp.get("steps_daily", config["goals"]["steps_daily"])),
            "steps_stretch": int(prof_bp.get("steps_stretch", config["goals"]["steps_stretch"])),
            "sleep_hours_range": list(prof_bp.get("sleep_hours_range", config["goals"]["sleep_hours_range"])),
            "creatine_g": int(prof_bp.get("creatine_g", config["goals"]["creatine_g"])),
            "lifts_per_week": int(prof_bp.get("lifts_per_week", config["goals"]["lifts_per_week"])),
            "zone2_per_week": int(prof_bp.get("zone2_per_week", config["goals"]["zone2_per_week"])),
        }
    )

    today_d = _parse_date(today)
    today_str = today_d.isoformat()
    weekday = WEEKDAYS[today_d.weekday()]

    start_d = _parse_date(config.get("start_date", today_str))
    duration = int(config.get("duration_days", 90))
    raw_day_num = (today_d - start_d).days + 1
    day_number = max(1, raw_day_num)
    days_remaining = max(0, duration - day_number)
    progress_pct = round(min(100.0, max(0.0, (day_number / max(duration, 1)) * 100.0)), 1)

    checkins = read_checkins(ddir, profile_id=pid)
    by_date = {c["date"]: c for c in checkins}
    today_checkin = by_date.get(today_str, {"date": today_str})
    trend = weight_trend(checkins, config, today=today_d)

    prog = fitness_program.load_program(config["program_id"])
    state_dir = profile_fitness_state_dir(ddir, pid)
    lifts = fitness_program.read_lifts(state_dir)
    prog_summary = fitness_program.program_status(prog, lifts)
    today_workout = _workout_for_weekday(prog, prog_summary, weekday, profile_id=pid)
    logged_today = [e for e in lifts if e.get("date") == today_str]
    today_workout["logged_today"] = logged_today

    today_targets = {p["id"]: _profile_day_targets(p, today_d) for p in profiles}
    active_target = today_targets[pid]

    today_score = _compute_today_score(
        today_checkin=today_checkin,
        owner_target=active_target,
        today_workout=today_workout,
        config=config,
        has_lift_today=bool(logged_today),
    )

    # Rolling 7-day compliance snapshot
    week_ago = today_d - timedelta(days=6)
    recent_7 = [c for c in checkins if week_ago <= _parse_date(c["date"]) <= today_d]
    lift_dates_7d = {e["date"] for e in lifts if week_ago <= _parse_date(e["date"]) <= today_d}
    workout_dates_7d = lift_dates_7d | {c["date"] for c in recent_7 if c.get("workout_done")}
    zone2_count_7d = sum(1 for c in recent_7 if c.get("zone2_done"))
    step_vals = [c["steps"] for c in recent_7 if c.get("steps") is not None]
    sleep_vals = [c["sleep_hours"] for c in recent_7 if c.get("sleep_hours") is not None]
    creatine_days = sum(1 for c in recent_7 if c.get("creatine") is True)

    # Active ballot & today's meals (if a ballot exists)
    active_ballot_meta = None
    today_meals: list[dict[str, Any]] = []
    ballot = find_active_ballot(ddir, today=today_d)
    if ballot is not None:
        enriched = enrich_ballot(ballot, data_dir=ddir)
        active_ballot_meta = {
            "start": enriched["start"],
            "end": enriched["end"],
            "shop": enriched["shop"],
            "status": enriched["status"],
            "vote_summary": enriched["vote_summary"],
            "flex_used": enriched["weekly"].get("flex_used", 0),
            "flex_allowed": enriched["weekly"].get("flex_allowed"),
            "grocery_count": len(enriched["grocery_preview"]),
            "warnings_count": len(enriched["warnings"]),
        }
        for day_obj in enriched.get("days", []):
            if day_obj["date"] == today_str:
                today_meals = day_obj["meals"]
                break

    day_type = "training" if today_workout["kind"] not in ("rest", "zone2") else today_workout["kind"]
    member_meta = _profile_member_meta(profiles)
    cal_url = "/calendar.ics" if is_owner else f"/calendar.ics?profile={pid}"

    return {
        "config": config,
        "profile": active_profile,
        "profile_id": pid,
        "profiles": profiles,
        "members": member_meta,
        "today": today_str,
        "weekday": weekday,
        "day_number": day_number,
        "duration_days": duration,
        "days_remaining": days_remaining,
        "progress_pct": progress_pct,
        "day_type": day_type,
        "today_checkin": today_checkin,
        "recent_checkins": checkins[-14:],
        "weight_trend": trend,
        "today_score": today_score,
        "today_workout": today_workout,
        "cut_safety_alerts": prog_summary["cut_safety_alerts"],
        "today_targets": today_targets,
        "targets": {
            "active": active_target,
            "owner": active_target,
            "members": today_targets,
        },
        "week_compliance": {
            "lifts_completed": len(workout_dates_7d),
            "lifts_target": config["goals"]["lifts_per_week"],
            "zone2_completed": zone2_count_7d,
            "zone2_target": config["goals"]["zone2_per_week"],
            "avg_steps": round(sum(step_vals) / len(step_vals)) if step_vals else None,
            "avg_sleep_hours": round(sum(sleep_vals) / len(sleep_vals), 2) if sleep_vals else None,
            "creatine_days": creatine_days,
            "cut_safety_alerts": len(prog_summary["cut_safety_alerts"]),
            "ready_to_increase": len(prog_summary["ready_to_increase"]),
        },
        "active_ballot": active_ballot_meta,
        "today_meals": today_meals,
        "calendar_url": cal_url,
    }


# ---------------------------------------------------------------- weekly meal ballot engine


def ballots_dir(data_dir: Path | str | None = None) -> Path:
    return default_data_dir(data_dir) / "ballots"


def ballot_path(start: str, data_dir: Path | str | None = None) -> Path:
    start_str = _parse_date(start).isoformat()
    return ballots_dir(data_dir) / f"{start_str}.json"


def next_week_start(today: date | str | None = None, data_dir: Path | str | None = None) -> str:
    """Return next Monday (or today's Monday if today is Monday and no ballot exists yet)."""
    d = _parse_date(today)
    wd = d.weekday()
    if wd == 0:
        if data_dir is not None:
            p = ballot_path(d.isoformat(), data_dir)
            if p.is_file():
                try:
                    existing = json.loads(p.read_text(encoding="utf-8"))
                    if existing.get("status") == "finalized":
                        return (d + timedelta(days=7)).isoformat()
                except json.JSONDecodeError:
                    pass
        return d.isoformat()
    days_until_monday = 7 - wd
    return (d + timedelta(days=days_until_monday)).isoformat()


def list_ballots(data_dir: Path | str | None = None) -> list[str]:
    bdir = ballots_dir(data_dir)
    if not bdir.is_dir():
        return []
    return sorted(p.stem for p in bdir.glob("*.json"))


def load_ballot(start: str, data_dir: Path | str | None = None) -> dict[str, Any]:
    path = ballot_path(start, data_dir)
    if not path.is_file():
        raise FileNotFoundError(f"No ballot found for week starting {start}")
    return json.loads(path.read_text(encoding="utf-8"))


def save_ballot(ballot: dict[str, Any], data_dir: Path | str | None = None) -> Path:
    path = ballot_path(ballot["start"], data_dir)
    ballot["updated_at"] = _utc_now()
    write_json_atomic(path, _to_jsonable(ballot))
    return path


def find_active_ballot(data_dir: Path | str | None = None, today: date | str | None = None) -> dict[str, Any] | None:
    """Find the ballot covering today, else the upcoming/most recent ballot."""
    today_d = _parse_date(today)
    starts = list_ballots(data_dir)
    if not starts:
        return None
    # Prefer ballot whose [start, end] covers today
    for s in reversed(starts):
        b = load_ballot(s, data_dir)
        sd = _parse_date(b["start"])
        ed = _parse_date(b["end"])
        if sd <= today_d <= ed:
            return b
    # Otherwise prefer next upcoming ballot, else latest
    upcoming = [s for s in starts if _parse_date(s) >= today_d]
    target_start = upcoming[0] if upcoming else starts[-1]
    return load_ballot(target_start, data_dir)


def _member_defaults(
    profile: dict[str, Any],
    profiles: list[dict[str, Any]] | None = None,
) -> tuple[list[dict[str, Any]], dict[str, float] | None, float, float, str | None]:
    if profiles:
        owner = _owner_profile(profiles)
        owner_id = owner["id"]
        member_meta = _profile_member_meta(profiles)
        portions = {m["id"]: round(float(m["portion"]), 2) for m in member_meta}
        servings = round(sum(portions.values()), 2)
        owner_portion = portions.get(owner_id, 1.0)
        return member_meta, portions, servings, owner_portion, owner_id
    members = week.profile_members(profile)
    owner = week.owner_member(profile)
    owner_id = owner["id"] if owner else None
    if members:
        portions = {m["id"]: round(float(m.get("portion", 1.0)), 2) for m in members}
        servings = round(sum(portions.values()), 2)
        owner_portion = portions.get(owner_id, 1.0)
        member_meta = [
            {
                "id": m["id"],
                "name": m.get("name", m["id"]),
                "initials": _compute_initials(m.get("name", m["id"])),
                "avatar_color": AVATAR_PALETTE[idx % len(AVATAR_PALETTE)],
                "role": m.get("role", "member"),
                "portion": portions[m["id"]],
            }
            for idx, m in enumerate(members)
        ]
        return member_meta, portions, servings, owner_portion, owner_id
    people = float(profile.get("people", 1))
    return [], None, people, 1.0, None


def _ensure_nutrition_synced(profiles: list[dict[str, Any]], nstate: dict[str, Any]) -> dict[str, Any]:
    """Ensure kitchen profile.json members match profiles.json so week.check uses all active members."""
    kprof = nstate["profile"]
    k_ids = [m["id"] for m in week.profile_members(kprof)]
    p_ids = [p["id"] for p in profiles]
    if k_ids != p_ids:
        updated = sync_profiles_to_nutrition(profiles, kitchen_dir=nstate["kitchen_dir"])
        nstate["profile"] = updated
    return nstate["profile"]


def _reconcile_ballot_members(ballot: dict[str, Any], profiles: list[dict[str, Any]]) -> None:
    """Reconcile ballot members, slot portions, servings, cook, and votes against active profiles.

    Cleanly migrates legacy 'wife' votes/portions to 'partner' when 'partner' is active,
    adds newly created household profiles with their default portions, and strips removed
    member IDs so week.check never fails on stale ballots.
    """
    member_meta = _profile_member_meta(profiles)
    ballot["members"] = member_meta
    member_ids = [m["id"] for m in member_meta]
    member_id_set = set(member_ids)
    portion_defaults = {m["id"]: round(float(m["portion"]), 2) for m in member_meta}
    owner_id = _owner_profile(profiles)["id"]
    owner_default = portion_defaults.get(owner_id, 1.0) or 1.0
    migrate_wife = ("partner" in member_id_set) and ("wife" not in member_id_set)

    for day in ballot.get("days", []):
        for slot in day.get("meals", []):
            # Votes reconciliation
            raw_votes = slot.get("votes") if isinstance(slot.get("votes"), dict) else {}
            if migrate_wife and "wife" in raw_votes and raw_votes.get("partner") is None:
                raw_votes["partner"] = raw_votes["wife"]
            slot["votes"] = {mid: raw_votes.get(mid) for mid in member_ids}

            # Portions reconciliation
            raw_portions = slot.get("portions")
            if isinstance(raw_portions, dict) and raw_portions:
                if migrate_wife and "wife" in raw_portions and "partner" not in raw_portions:
                    raw_portions["partner"] = raw_portions["wife"]
                owner_cur = float(raw_portions.get(owner_id, slot.get("portion", owner_default)))
                ratio = owner_cur / owner_default if owner_default > 0 else 1.0
                clean_portions: dict[str, float] = {}
                for mid in member_ids:
                    val = raw_portions.get(mid)
                    if val is not None and float(val) > 0:
                        clean_portions[mid] = round(float(val), 2)
                    else:
                        if slot.get("meal") == "snack":
                            clean_portions[mid] = round(max(0.5, portion_defaults[mid] * ratio), 2)
                        else:
                            clean_portions[mid] = portion_defaults[mid]
                slot["portions"] = clean_portions
                _recompute_slot_servings(slot, owner_id)

    for day in ballot.get("days", []):
        for slot in day.get("meals", []):
            if slot.get("kind") == "leftovers" and slot.get("leftovers"):
                _sync_source_cook(ballot, slot["leftovers"])


def _score_recipes(
    cat: dict[str, Any],
    profile: dict[str, Any],
    pantry_data: dict[str, Any],
    log: list[dict[str, Any]],
    equipment: dict[str, Any] | None,
    start: date,
    days: int = 7,
) -> dict[str, dict[str, Any]]:
    """Compute pantry/rating/recency/craving scores for every allowed recipe."""
    end = start + timedelta(days=days - 1)
    urgent = {lot["id"] for lot in week.priority_lots(cat, pantry_data, start, end)}
    owned = pt.owned_equipment(cat, equipment)
    liked_cuisines = set(profile.get("cuisines") or [])

    last_cooked: dict[str, date] = {}
    ratings: dict[str, list[float]] = defaultdict(list)
    for ev in log:
        if ev.get("event") == "cooked" and ev.get("recipe"):
            d = pt.parse_date(ev["date"])
            if d < start and (ev["recipe"] not in last_cooked or d > last_cooked[ev["recipe"]]):
                last_cooked[ev["recipe"]] = d
        elif ev.get("event") == "rated" and ev.get("recipe"):
            ratings[ev["recipe"]].append(float(ev["score"]))

    scored: dict[str, dict[str, Any]] = {}
    for rid, recipe in cat["recipes"].items():
        if catalog.recipe_problems(cat, recipe, profile, rid):
            continue
        lines = week.coverage(cat, pantry_data, recipe, start)
        share = sum(1 for line in lines if not line["short"]) / len(lines) if lines else 1.0
        uses = sorted({lot_id for line in lines for lot_id, _ in line["lots"] if lot_id in urgent})
        rating = sum(ratings[rid]) / len(ratings[rid]) if ratings.get(rid) else None
        cooked_on = last_cooked.get(rid)
        miss_eq = catalog.missing_equipment(cat, recipe, owned) if owned is not None else []
        srv = catalog.recipe_serving(cat, recipe)

        pantry_score = (
            2.0 * len(uses)
            + 1.5 * share
            + (0.3 * (rating - 3.0) if rating is not None else 0.0)
            - (1.0 if cooked_on and (start - cooked_on).days <= 7 else 0.0)
            + (0.2 if not cooked_on else 0.0)
            - (2.0 if miss_eq else 0.0)
        )
        craving_boost = (
            (0.45 if srv["protein"] >= 45 else 0.2 if srv["protein"] >= 35 else 0.0)
            + (0.2 if recipe["cuisine"] in liked_cuisines else 0.0)
        )
        scored[rid] = {
            "id": rid,
            "recipe": recipe,
            "serving": srv,
            "pantry_score": round(pantry_score, 2),
            "total_score": round(pantry_score + craving_boost, 2),
            "pantry_share": round(share, 2),
            "priority_lots": len(uses),
            "missing_equipment": miss_eq,
            "rating": round(rating, 2) if rating is not None else None,
            "last_cooked": cooked_on.isoformat() if cooked_on else None,
        }
    return scored


def _recipe_summary_card(info: dict[str, Any], autopilot_ids: set[str] | None = None) -> dict[str, Any]:
    r = info["recipe"]
    s = info["serving"]
    spent = _recipe_spent_minutes(r)
    prot_g = round(s["protein"], 1)
    return {
        "id": r["id"],
        "name": r["name"],
        "cuisine": r["cuisine"],
        "protein_type": r["protein"],
        "protein": prot_g,
        "protein_g": prot_g,
        "meals": list(r["meals"]),
        "minutes": spent,
        "minutes_total": r["minutes"]["total"],
        "minutes_active": r["minutes"]["active"],
        "ahead": bool(r["minutes"].get("ahead", False)),
        "keeps_days": r["keeps_days"],
        "kcal": round(s["kcal"]),
        "carbs": round(s["carbs"], 1),
        "carbs_g": round(s["carbs"], 1),
        "fat": round(s["fat"], 1),
        "fat_g": round(s["fat"], 1),
        "fiber": round(s["fiber"], 1),
        "fiber_g": round(s["fiber"], 1),
        "is_autopilot": bool(autopilot_ids and r["id"] in autopilot_ids),
        "rating": info.get("rating"),
        "pantry_score": info["pantry_score"],
        "pantry_share": info["pantry_share"],
        "priority_lots": info["priority_lots"],
    }


def _ranked_alternatives(
    scored: dict[str, dict[str, Any]],
    meal: str,
    exclude_id: str | None = None,
    limit: int = 6,
    autopilot_ids: set[str] | None = None,
) -> list[dict[str, Any]]:
    candidates = [
        info
        for rid, info in scored.items()
        if rid != exclude_id and meal in info["recipe"]["meals"]
    ]
    candidates.sort(key=lambda x: (-x["total_score"], -x["serving"]["protein"], x["id"]))
    return [_recipe_summary_card(info, autopilot_ids=autopilot_ids) for info in candidates[:limit]]


def _recipe_spent_minutes(recipe: dict[str, Any]) -> int:
    m = recipe["minutes"]
    return int(m["active"] if m.get("ahead") else m["total"])


def _min_fresh_shelf_days(cat: dict[str, Any], recipe: dict[str, Any]) -> int:
    """Estimate shortest non-freezable fresh shelf life among required ingredients."""
    shortest = 30
    for ing in recipe["ingredients"]:
        if ing.get("optional"):
            continue
        food = cat["foods"][ing["item"]]
        if food.get("staple"):
            continue
        cls = cat["shelf"]["classes"][food["shelf"]]
        days = pt.place_days(cls, food["storage"])
        freezer_days = pt.place_days(cls, "freezer")
        if days is not None and freezer_days is None:
            shortest = min(shortest, int(days))
    return shortest


def _pick_autopilot_lunch(scored: dict[str, dict[str, Any]], profile: dict[str, Any]) -> str:
    ap = profile.get("autopilot") or {}
    ap_lunches = ap.get("lunch") if isinstance(ap, dict) else []
    allowed = [rid for rid in (ap_lunches or []) if rid in scored]
    if allowed:
        # Prefer highest-protein autopilot lunch first (e.g. lean-beef-wholemeal-wraps)
        allowed.sort(key=lambda r: (-scored[r]["serving"]["protein"], r))
        return allowed[0]
    fallbacks = [info for info in scored.values() if "lunch" in info["recipe"]["meals"]]
    fallbacks.sort(key=lambda x: (-x["serving"]["protein"], x["recipe"]["minutes"]["total"], x["id"]))
    if not fallbacks:
        raise ValueError("No allowed lunch recipes available in catalog")
    return fallbacks[0]["id"]


def _make_votes(member_meta: list[dict[str, Any]]) -> dict[str, str | None]:
    if member_meta:
        return {m["id"]: None for m in member_meta}
    return {"owner": None}


def _recompute_slot_servings(slot: dict[str, Any], owner_id: str | None) -> None:
    portions = slot.get("portions")
    if isinstance(portions, dict) and portions:
        slot["servings"] = round(sum(float(v) for v in portions.values()), 2)
        if owner_id and owner_id in portions:
            slot["portion"] = round(float(portions[owner_id]), 2)
        else:
            slot["portion"] = round(next(iter(portions.values())), 2)
    if slot.get("kind") == "recipe":
        slot["cook"] = round(max(float(slot.get("cook", slot["servings"])), float(slot["servings"])), 2)


def _sync_source_cook(ballot: dict[str, Any], source_ref: str) -> None:
    """Ensure a source dinner cooks at least its own servings + all dependent leftover servings."""
    src_slot = _find_slot_by_ref(ballot, source_ref)
    if src_slot is None or src_slot.get("kind") != "recipe":
        return
    dep_servings = 0.0
    for day in ballot.get("days", []):
        for s in day.get("meals", []):
            if s.get("kind") == "leftovers" and s.get("leftovers") == source_ref:
                dep_servings += float(s["servings"])
    needed = round(float(src_slot["servings"]) + dep_servings, 2)
    src_slot["cook"] = needed


def _find_slot_by_ref(ballot: dict[str, Any], ref: str) -> dict[str, Any] | None:
    parts = ref.strip().split(" ", 1)
    if len(parts) != 2:
        return None
    d_str, meal_name = parts
    for day in ballot.get("days", []):
        if day["date"] == d_str:
            for slot in day.get("meals", []):
                if slot["meal"] == meal_name:
                    return slot
    return None


def _ballot_to_plan(ballot: dict[str, Any], profile: dict[str, Any]) -> dict[str, Any]:
    order = {m: week.clock(week.meal_time(profile, m)) for m in catalog.MEALS}
    meals: list[dict[str, Any]] = []
    for day in ballot.get("days", []):
        day_slots = sorted(day.get("meals", []), key=lambda s: order.get(s["meal"], 9999))
        for slot in day_slots:
            kind = slot["kind"]
            raw: dict[str, Any] = {
                "date": slot["date"],
                "meal": slot["meal"],
                "servings": slot["servings"],
                "portion": slot["portion"],
            }
            if slot.get("portions"):
                raw["portions"] = dict(slot["portions"])
            if slot.get("why"):
                raw["why"] = slot["why"]
            if slot.get("autopilot"):
                raw["autopilot"] = True
            if slot.get("flex"):
                raw["flex"] = True
            if kind == "recipe":
                raw["recipe"] = slot["recipe"]
                raw["cook"] = slot.get("cook", slot["servings"])
            elif kind == "leftovers":
                raw["leftovers"] = slot["leftovers"]
            elif kind == "out":
                raw["out"] = slot.get("out") or "Eat what we want / Flex meal"
            elif kind == "items":
                raw["items"] = slot["items"]
                if slot.get("name"):
                    raw["name"] = slot["name"]
            meals.append(raw)
    return {
        "start": ballot["start"],
        "days": int(ballot.get("days_count", len(ballot.get("days", [])))),
        "shop": ballot["shop"],
        "notes": f"Fond Blueprint week {ballot['start']} to {ballot['end']}",
        "meals": meals,
    }


def _tune_day_macros(
    day_slots: list[dict[str, Any]],
    d: date,
    scored: dict[str, dict[str, Any]],
    profile: dict[str, Any],
    member_meta: list[dict[str, Any]],
    base_portions: dict[str, float] | None,
    owner_id: str | None,
    ballot_lookup: dict[str, dict[str, Any]],
) -> None:
    """Add a quick high-protein snack and/or nudge portions so non-flex days hit kcal & protein cleanly."""
    if any(s.get("kind") == "out" or s.get("flex") for s in day_slots):
        return

    owner_target = week.day_targets(profile, d)
    target_kcal = float(owner_target["kcal"])
    target_prot = float(owner_target["protein"])

    def _slot_per_serving(slot: dict[str, Any]) -> dict[str, float]:
        if slot["kind"] == "recipe":
            return scored[slot["recipe"]]["serving"]
        if slot["kind"] == "leftovers":
            src = ballot_lookup.get(slot["leftovers"])
            if src and src.get("recipe") in scored:
                return scored[src["recipe"]]["serving"]
        return catalog.zero()

    def _day_owner_totals() -> tuple[float, float]:
        k = 0.0
        p = 0.0
        for s in day_slots:
            srv = _slot_per_serving(s)
            mult = float(s["portion"])
            k += srv["kcal"] * mult
            p += srv["protein"] * mult
        return k, p

    cur_kcal, cur_prot = _day_owner_totals()

    # Step 1: Add a high-protein snack when calorie/protein gap justifies it
    snack_candidates = [
        rid
        for rid in (
            "chocolate-peanut-butter-protein-bowl",
            "banana-peanut-butter-protein-shake",
            "greek-yogurt-berry-bowl",
            "cottage-cheese-tomato-toast",
            "hard-boiled-eggs",
        )
        if rid in scored
    ]
    if snack_candidates and (cur_kcal < target_kcal - 220 or cur_prot < target_prot * 0.94):
        best_choice = None
        best_err = float("inf")
        for rid in snack_candidates:
            srv = scored[rid]["serving"]
            for mult in (0.5, 0.75, 1.0, 1.25):
                new_k = cur_kcal + srv["kcal"] * mult
                new_p = cur_prot + srv["protein"] * mult
                kcal_err = abs(new_k - target_kcal)
                prot_pen = max(0.0, target_prot - new_p) * 12.0
                err = kcal_err + prot_pen
                if err < best_err:
                    best_err = err
                    best_choice = (rid, mult)
        if best_choice is not None:
            rid, mult = best_choice
            snack_portions = None
            if base_portions and owner_id:
                owner_base = float(base_portions.get(owner_id, 1.0)) or 1.0
                snack_portions = {
                    mid: (
                        mult
                        if mid == owner_id
                        else round(max(0.5, mult * (float(base_portions[mid]) / owner_base)), 2)
                    )
                    for mid in base_portions
                }
                servings = round(sum(snack_portions.values()), 2)
            else:
                servings = float(mult)
            snack_slot: dict[str, Any] = {
                "date": d.isoformat(),
                "meal": "snack",
                "time": week.meal_time(profile, "snack"),
                "kind": "recipe",
                "recipe": rid,
                "servings": servings,
                "cook": servings,
                "portion": mult,
                "portions": snack_portions,
                "autopilot": True,
                "flex": False,
                "why": "Quick high-protein snack to hit daily protein & calorie targets",
                "votes": _make_votes(member_meta),
            }
            day_slots.append(snack_slot)
            cur_kcal, cur_prot = _day_owner_totals()

    # Step 2: Gently nudge owner's portion on dinner (or breakfast) if still outside ±8% kcal
    if abs(cur_kcal - target_kcal) > 0.08 * target_kcal or cur_prot < 0.92 * target_prot:
        adjustable = [
            s for s in day_slots if s["meal"] in ("dinner", "breakfast", "snack") and s["kind"] == "recipe"
        ]
        for slot in adjustable:
            srv = _slot_per_serving(slot)
            if srv["kcal"] <= 0:
                continue
            diff_kcal = target_kcal - cur_kcal
            delta = round(diff_kcal / srv["kcal"] * 20) / 20  # 0.05 increments
            new_owner_p = round(min(1.65, max(0.75, float(slot["portion"]) + delta)), 2)
            if abs(new_owner_p - float(slot["portion"])) >= 0.05:
                if slot.get("portions") and owner_id:
                    slot["portions"][owner_id] = new_owner_p
                else:
                    slot["portion"] = new_owner_p
                    if slot["servings"] < new_owner_p:
                        slot["servings"] = new_owner_p
                _recompute_slot_servings(slot, owner_id)
                cur_kcal, cur_prot = _day_owner_totals()
                if abs(cur_kcal - target_kcal) <= 0.08 * target_kcal and cur_prot >= 0.92 * target_prot:
                    break


def draft_ballot(
    start_date: date | str | None = None,
    data_dir: Path | str | None = None,
    force: bool = False,
) -> dict[str, Any]:
    """Auto-generate a balanced 7-day meal ballot and save it to blueprint/data/ballots/<start>.json."""
    ddir = default_data_dir(data_dir)
    start_str = _parse_date(start_date).isoformat() if start_date else next_week_start(data_dir=ddir)
    start_d = _parse_date(start_str)

    if not force and ballot_path(start_str, ddir).is_file():
        return enrich_ballot(load_ballot(start_str, ddir), data_dir=ddir)

    config = load_config(ddir)
    profiles = load_profiles(ddir)
    nstate = load_nutrition_state()
    cat = nstate["cat"]
    profile = _ensure_nutrition_synced(profiles, nstate)
    pantry_data = nstate["pantry"]
    log = nstate["log"]
    equipment = nstate["equipment"]

    owner_prof = _owner_profile(profiles)
    prog = fitness_program.load_program(
        owner_prof.get("fitness", {}).get("program_id") or config.get("program_id", fitness_program.DEFAULT_PROGRAM_ID)
    )
    scored = _score_recipes(cat, profile, pantry_data, log, equipment, start_d, days=7)
    member_meta, base_portions, base_servings, owner_portion, owner_id = _member_defaults(profile, profiles=profiles)

    ap_cfg = profile.get("autopilot") or {}
    ap_breakfasts = [r for r in (ap_cfg.get("breakfast") if isinstance(ap_cfg, dict) else []) if r in scored]
    if not ap_breakfasts:
        ap_breakfasts = [
            info["id"]
            for info in sorted(
                (i for i in scored.values() if "breakfast" in i["recipe"]["meals"]),
                key=lambda x: (-x["serving"]["protein"], x["id"]),
            )[:3]
        ]

    # Split fast weekday breakfasts vs weekend treat (e.g. cottage-cheese-protein-pancakes)
    weekday_bf = [
        r for r in ap_breakfasts
        if _recipe_spent_minutes(scored[r]["recipe"]) <= (week.meal_minutes(profile, "breakfast", start_d) or 999)
    ] or ap_breakfasts
    weekend_bf = [r for r in ap_breakfasts if r not in weekday_bf] or weekday_bf

    ap_lunch_primary = _pick_autopilot_lunch(scored, profile)
    ap_lunches = [r for r in (ap_cfg.get("lunch") if isinstance(ap_cfg, dict) else []) if r in scored] or [ap_lunch_primary]

    # Pick 6 varied dinners (Mon, Tue, Wed, Thu, Fri, Sun) + 1 flex dinner on Saturday (index 5)
    flex_idx = 5  # Saturday evening date night
    leftover_source_indices = {0, 2, 3}  # Mon->Tue lunch, Wed->Thu lunch, Thu->Fri lunch
    ap_all = week.autopilot_recipes(profile)
    dinner_pool = [
        info
        for rid, info in scored.items()
        if "dinner" in info["recipe"]["meals"] and rid not in ap_all
    ]
    if len(dinner_pool) < 6:
        dinner_pool = [info for info in scored.values() if "dinner" in info["recipe"]["meals"]]

    chosen_dinners: dict[int, str] = {}
    used_dinners: set[str] = set()
    cuisine_hist: list[str] = []
    protein_hist: list[str] = []

    for idx in range(7):
        if idx == flex_idx:
            continue
        d = start_d + timedelta(days=idx)
        limit = week.meal_minutes(profile, "dinner", d) or 999
        needs_leftovers = idx in leftover_source_indices

        def _eligible(info: dict[str, Any], strict: bool = True) -> bool:
            r = info["recipe"]
            if r["id"] in used_dinners:
                return False
            if needs_leftovers and r["keeps_days"] < 1:
                return False
            if strict:
                if _recipe_spent_minutes(r) > limit:
                    return False
                if len(cuisine_hist) >= 2 and cuisine_hist[-1] == r["cuisine"] and cuisine_hist[-2] == r["cuisine"]:
                    return False
                if (
                    r["protein"] != "none"
                    and len(protein_hist) >= 2
                    and protein_hist[-1] == r["protein"]
                    and protein_hist[-2] == r["protein"]
                ):
                    return False
                # Avoid fresh non-freezable items spoiling late in the week
                if idx >= 3 and _min_fresh_shelf_days(cat, r) <= idx:
                    return False
            return True

        pool = [i for i in dinner_pool if _eligible(i, strict=True)]
        if not pool:
            pool = [i for i in dinner_pool if _eligible(i, strict=False)]
        if not pool:
            pool = list(dinner_pool)

        def _dinner_rank(info: dict[str, Any]) -> tuple[float, float, str]:
            r = info["recipe"]
            bonus = 0.0
            # Put short-shelf-life seafood earlier in the week
            if idx <= 1 and r["protein"] in ("fish", "shrimp"):
                bonus += 0.35
            # Encourage variety from immediately preceding dinner
            if cuisine_hist and r["cuisine"] != cuisine_hist[-1]:
                bonus += 0.25
            if protein_hist and r["protein"] != protein_hist[-1]:
                bonus += 0.25
            return (-(info["total_score"] + bonus), -info["serving"]["protein"], r["id"])

        pool.sort(key=_dinner_rank)
        pick = pool[0]["recipe"]
        chosen_dinners[idx] = pick["id"]
        used_dinners.add(pick["id"])
        cuisine_hist.append(pick["cuisine"])
        protein_hist.append(pick["protein"])

    # Assemble 7 days
    days_list: list[dict[str, Any]] = []
    slot_lookup: dict[str, dict[str, Any]] = {}
    shop_d = start_d - timedelta(days=1)

    for idx in range(7):
        d = start_d + timedelta(days=idx)
        d_str = d.isoformat()
        wd = WEEKDAYS[d.weekday()]
        day_slots: list[dict[str, Any]] = []

        # Breakfast (autopilot)
        if idx == 6 and weekend_bf:
            bf_id = weekend_bf[0]
        else:
            bf_id = weekday_bf[idx % len(weekday_bf)]
        bf_portions = dict(base_portions) if base_portions else None
        bf_slot: dict[str, Any] = {
            "date": d_str,
            "meal": "breakfast",
            "time": week.meal_time(profile, "breakfast"),
            "kind": "recipe",
            "recipe": bf_id,
            "servings": base_servings,
            "cook": base_servings,
            "portion": owner_portion,
            "portions": bf_portions,
            "autopilot": True,
            "flex": False,
            "why": "Autopilot high-protein breakfast",
            "votes": _make_votes(member_meta),
        }
        day_slots.append(bf_slot)
        slot_lookup[f"{d_str} breakfast"] = bf_slot

        # Lunch (leftovers from previous night's dinner when eligible, else autopilot lunch)
        prev_idx = idx - 1
        prev_d_str = (d - timedelta(days=1)).isoformat()
        prev_ref = f"{prev_d_str} dinner"
        prev_dinner = slot_lookup.get(prev_ref)
        use_leftovers = (
            prev_idx in leftover_source_indices
            and prev_dinner is not None
            and prev_dinner.get("kind") == "recipe"
            and scored[prev_dinner["recipe"]]["recipe"]["keeps_days"] >= 1
        )
        lunch_portions = dict(base_portions) if base_portions else None
        if use_leftovers:
            lunch_slot: dict[str, Any] = {
                "date": d_str,
                "meal": "lunch",
                "time": week.meal_time(profile, "lunch"),
                "kind": "leftovers",
                "leftovers": prev_ref,
                "servings": base_servings,
                "portion": owner_portion,
                "portions": lunch_portions,
                "autopilot": False,
                "flex": False,
                "why": f"Zero-effort leftovers from {prev_d_str} dinner",
                "votes": _make_votes(member_meta),
            }
            prev_dinner["cook"] = round(float(prev_dinner["cook"]) + base_servings, 2)
        else:
            lunch_id = ap_lunch_primary if idx != 5 else ap_lunches[-1]
            # Prefer high-protein wraps on training days
            if wd in set(profile.get("training_days") or []):
                lunch_id = ap_lunch_primary
            lunch_slot = {
                "date": d_str,
                "meal": "lunch",
                "time": week.meal_time(profile, "lunch"),
                "kind": "recipe",
                "recipe": lunch_id,
                "servings": base_servings,
                "cook": base_servings,
                "portion": owner_portion,
                "portions": lunch_portions,
                "autopilot": True,
                "flex": False,
                "why": "Fast autopilot high-protein lunch",
                "votes": _make_votes(member_meta),
            }
        day_slots.append(lunch_slot)
        slot_lookup[f"{d_str} lunch"] = lunch_slot

        # Dinner (cooked recipe or Saturday flex date night)
        dinner_portions = dict(base_portions) if base_portions else None
        if idx == flex_idx:
            dinner_slot: dict[str, Any] = {
                "date": d_str,
                "meal": "dinner",
                "time": week.meal_time(profile, "dinner"),
                "kind": "out",
                "out": "Date night / eat what we want",
                "servings": base_servings,
                "portion": owner_portion,
                "portions": dinner_portions,
                "autopilot": False,
                "flex": True,
                "why": "Weekly 80/20 flex dinner — eat what we want",
                "votes": _make_votes(member_meta),
            }
        else:
            din_id = chosen_dinners[idx]
            info = scored[din_id]
            why_parts = []
            if info["priority_lots"]:
                why_parts.append(f"uses {info['priority_lots']} priority pantry lot(s)")
            elif info["pantry_share"] >= 0.4:
                why_parts.append(f"{round(info['pantry_share'] * 100)}% pantry match")
            why_parts.append(f"{round(info['serving']['protein'])}g P/serving")
            dinner_slot = {
                "date": d_str,
                "meal": "dinner",
                "time": week.meal_time(profile, "dinner"),
                "kind": "recipe",
                "recipe": din_id,
                "servings": base_servings,
                "cook": base_servings,
                "portion": owner_portion,
                "portions": dinner_portions,
                "autopilot": False,
                "flex": False,
                "why": " · ".join(why_parts),
                "votes": _make_votes(member_meta),
            }
        day_slots.append(dinner_slot)
        slot_lookup[f"{d_str} dinner"] = dinner_slot

        # Balance macros on non-flex days (snack + subtle portion tuning)
        _tune_day_macros(
            day_slots=day_slots,
            d=d,
            scored=scored,
            profile=profile,
            member_meta=member_meta,
            base_portions=base_portions,
            owner_id=owner_id,
            ballot_lookup=slot_lookup,
        )

        # Keep day_slots sorted by meal time
        order = {m: week.clock(week.meal_time(profile, m)) for m in catalog.MEALS}
        day_slots.sort(key=lambda s: order.get(s["meal"], 9999))

        days_list.append(
            {
                "date": d_str,
                "weekday": wd,
                "day_type": week.day_targets(profile, d)["day_type"],
                "meals": day_slots,
            }
        )

    now = _utc_now()
    ballot: dict[str, Any] = {
        "version": 1,
        "start": start_str,
        "end": (start_d + timedelta(days=6)).isoformat(),
        "shop": shop_d.isoformat(),
        "days_count": 7,
        "status": "draft",
        "created_at": now,
        "updated_at": now,
        "finalized_at": None,
        "members": member_meta,
        "cravings": [],
        "grocery_checked": {},
        "days": days_list,
    }

    # Ensure every source dinner cook covers any adjusted leftover servings
    for day in ballot["days"]:
        for slot in day["meals"]:
            if slot.get("kind") == "leftovers":
                _sync_source_cook(ballot, slot["leftovers"])

    enriched = enrich_ballot(ballot, data_dir=ddir)
    save_ballot(enriched, data_dir=ddir)
    return enriched


def enrich_ballot(ballot: dict[str, Any], data_dir: Path | str | None = None) -> dict[str, Any]:
    """Recompute live per-member daily/weekly macros, grocery preview, warnings, and workout badges."""
    ddir = default_data_dir(data_dir)
    config = load_config(ddir)
    profiles = load_profiles(ddir)
    nstate = load_nutrition_state()
    cat = nstate["cat"]
    profile = _ensure_nutrition_synced(profiles, nstate)
    pantry_data = nstate["pantry"]
    log = nstate["log"]
    equipment = nstate["equipment"]

    _reconcile_ballot_members(ballot, profiles)

    start_d = _parse_date(ballot["start"])
    scored = _score_recipes(cat, profile, pantry_data, log, equipment, start_d, days=int(ballot.get("days_count", 7)))
    ap_ids = week.autopilot_recipes(profile)
    owner_prof = _owner_profile(profiles)
    prog = fitness_program.load_program(
        owner_prof.get("fitness", {}).get("program_id") or config.get("program_id", fitness_program.DEFAULT_PROGRAM_ID)
    )
    lifts = fitness_program.read_lifts(profile_fitness_state_dir(ddir, owner_prof["id"]))
    prog_summary = fitness_program.program_status(prog, lifts)

    plan = _ballot_to_plan(ballot, profile)
    res = week.check(cat, profile, pantry_data, plan, log=log, equipment=equipment)

    rec_by_key = {(r["date"].isoformat(), r["meal"]): r for r in res["records"]}
    day_totals_by_date = {d["date"].isoformat(): d for d in res["days"]}
    member_days_by_date: dict[str, dict[str, dict[str, Any]]] = defaultdict(dict)
    for mid, rows in res.get("member_days", {}).items():
        for row in rows:
            member_days_by_date[row["date"].isoformat()][mid] = row

    member_ids = [m["id"] for m in ballot.get("members", [])] or ["owner"]
    total_slots = 0
    voted_by = {mid: 0 for mid in member_ids}
    unanimous = 0

    for day in ballot.get("days", []):
        d_str = day["date"]
        d_obj = _parse_date(d_str)
        wd = WEEKDAYS[d_obj.weekday()]
        day["weekday"] = wd
        day["day_type"] = week.day_targets(profile, d_obj)["day_type"]

        # Workout badge
        w = _workout_for_weekday(prog, prog_summary, wd)
        day["workout"] = {
            "day_id": w["day_id"],
            "name": w["name"],
            "title": w["name"],
            "kind": w["kind"],
            "optional": w["optional"],
            "minutes": w["minutes"],
            "player_url": w["player_url"],
            "peloton_url": w["peloton_url"],
        }

        # Day macro totals (per-member map for UI + owner_totals convenience)
        owner_day = day_totals_by_date.get(d_str)
        if owner_day:
            day["owner_totals"] = {
                "kcal": round(owner_day["kcal"]),
                "target_kcal": round(owner_day["target"]["kcal"]),
                "protein": round(owner_day["protein"], 1),
                "target_protein": round(owner_day["target"]["protein"], 1),
                "carbs": round(owner_day["carbs"], 1),
                "fat": round(owner_day["fat"], 1),
                "fiber": round(owner_day["fiber"], 1),
                "out": bool(owner_day["out"]),
                "flex": bool(owner_day.get("flex", False)),
                "target": owner_day["target"],
            }
        per_member_totals = {
            mid: {
                "kcal": round(row["kcal"]),
                "target_kcal": round(row["target"]["kcal"]),
                "protein": round(row["protein"], 1),
                "target_protein": round(row["target"]["protein"], 1),
                "carbs": round(row["carbs"], 1),
                "fat": round(row["fat"], 1),
                "fiber": round(row["fiber"], 1),
                "out": bool(row["out"]),
                "flex": bool(row.get("flex", False)),
                "target": row["target"],
            }
            for mid, row in member_days_by_date.get(d_str, {}).items()
        }
        day["member_totals"] = per_member_totals
        day["totals"] = per_member_totals if per_member_totals else (day.get("owner_totals") or {})

        for slot in day.get("meals", []):
            total_slots += 1
            rec = rec_by_key.get((d_str, slot["meal"]))
            rid = None
            if slot["kind"] == "recipe":
                rid = slot.get("recipe")
            elif slot["kind"] == "leftovers" and rec:
                rid = rec.get("recipe")

            if rid and rid in cat["recipes"]:
                r = cat["recipes"][rid]
                slot["title"] = r["name"] if slot["kind"] == "recipe" else f"Leftovers: {r['name']}"
                slot["recipe_name"] = r["name"]
                slot["cuisine"] = r["cuisine"]
                slot["protein_source"] = r["protein"]
                slot["minutes"] = 0 if slot["kind"] == "leftovers" else _recipe_spent_minutes(r)
                slot["minutes_total"] = 0 if slot["kind"] == "leftovers" else r["minutes"]["total"]
                slot["minutes_active"] = 0 if slot["kind"] == "leftovers" else r["minutes"]["active"]
                slot["keeps_days"] = r["keeps_days"]
            elif slot["kind"] == "out":
                slot["title"] = slot.get("out") or "Eat what we want / Flex meal"
                slot["cuisine"] = "flex"
                slot["protein_source"] = "flex"
                slot["minutes"] = 0
                slot["minutes_total"] = 0
                slot["minutes_active"] = 0
            else:
                slot["title"] = slot.get("name") or slot["kind"]

            if rec:
                slot["nutrition"] = {
                    k: round(v, 1) if k != "kcal" else round(v)
                    for k, v in rec["nutrition"].items()
                }
                slot["member_nutrition"] = {
                    mid: {k: round(v, 1) if k != "kcal" else round(v) for k, v in mn.items()}
                    for mid, mn in (rec.get("member_nutrition") or {}).items()
                }
            else:
                slot["nutrition"] = {k: 0 for k in catalog.NUTRIENTS}
                slot["member_nutrition"] = {}

            slot["alternatives"] = _ranked_alternatives(
                scored,
                slot["meal"],
                exclude_id=rid,
                limit=6,
                autopilot_ids=ap_ids,
            )

            votes = slot.setdefault("votes", {mid: None for mid in member_ids})
            for mid in member_ids:
                votes.setdefault(mid, None)
                if votes.get(mid) is not None:
                    voted_by[mid] += 1
            if all(votes.get(mid) is not None for mid in member_ids):
                unanimous += 1

    checked_map = ballot.setdefault("grocery_checked", {})
    grocery_preview = []
    for line in res["grocery"]:
        key = f"{line['item']}:{'late' if line['late'] else 'shop'}"
        is_checked = bool(checked_map.get(key, checked_map.get(line["item"], False)))
        grocery_preview.append(
            {
                "key": key,
                "item": line["item"],
                "name": line["name"],
                "section": line["section"],
                "section_title": week.SECTION_TITLES.get(line["section"], line["section"]),
                "label": line["label"],
                "packs": line["packs"],
                "amount": line["amount"],
                "unit": line["unit"],
                "freeze_packs": line["freeze_packs"],
                "first": line["first"].isoformat() if line["first"] else None,
                "late": [[a.isoformat(), b.isoformat()] for a, b in line["late"]],
                "staple": bool(line["staple"]),
                "text": week.grocery_text(line),
                "checked": is_checked,
            }
        )

    weekly_out = _to_jsonable(res.get("weekly", {}))
    if isinstance(weekly_out.get("owner"), dict):
        ow = weekly_out["owner"]
        if "target_avg_kcal" in ow:
            ow.setdefault("target_kcal", ow["target_avg_kcal"])
        if "target_avg_protein" in ow:
            ow.setdefault("target_protein", ow["target_avg_protein"])
    for mid, mrow in (weekly_out.get("members") or {}).items():
        if isinstance(mrow, dict):
            if "target_avg_kcal" in mrow:
                mrow.setdefault("target_kcal", mrow["target_avg_kcal"])
            if "target_avg_protein" in mrow:
                mrow.setdefault("target_protein", mrow["target_avg_protein"])

    ballot["weekly"] = weekly_out
    ballot["errors"] = _to_jsonable(res.get("errors", []))
    ballot["warnings"] = _to_jsonable(res.get("warnings", []))
    ballot["grocery_preview"] = grocery_preview
    ballot["vote_summary"] = {
        "total_slots": total_slots,
        "voted_by": voted_by,
        "unanimously_approved": unanimous,
        "pending": total_slots - unanimous,
    }
    return ballot


def _handle_dependent_leftovers_after_change(
    ballot: dict[str, Any],
    source_slot: dict[str, Any],
    cat: dict[str, Any],
    profile: dict[str, Any],
    scored: dict[str, dict[str, Any]],
) -> None:
    """Keep dependent next-day leftover lunches valid after a dinner swap or flex change."""
    source_ref = f"{source_slot['date']} {source_slot['meal']}"
    src_date = _parse_date(source_slot["date"])
    new_recipe = cat["recipes"].get(source_slot.get("recipe") or "") if source_slot.get("kind") == "recipe" else None
    src_cook_day = (
        src_date - timedelta(days=1)
        if new_recipe and new_recipe["minutes"].get("ahead")
        else src_date
    )

    fallback_lunch = _pick_autopilot_lunch(scored, profile)
    still_dependent = False

    for day in ballot.get("days", []):
        for slot in day.get("meals", []):
            if slot.get("kind") != "leftovers" or slot.get("leftovers") != source_ref:
                continue
            dep_date = _parse_date(slot["date"])
            can_keep = (
                source_slot.get("kind") == "recipe"
                and new_recipe is not None
                and (src_cook_day + timedelta(days=int(new_recipe["keeps_days"]))) >= dep_date
            )
            if can_keep:
                still_dependent = True
            else:
                slot["kind"] = "recipe"
                slot["recipe"] = fallback_lunch
                slot.pop("leftovers", None)
                slot["cook"] = slot["servings"]
                slot["autopilot"] = True
                slot["flex"] = False
                slot["why"] = "Auto-switched to autopilot lunch after dinner change"

    if source_slot.get("kind") == "recipe":
        if still_dependent:
            _sync_source_cook(ballot, source_ref)
        else:
            source_slot["cook"] = source_slot["servings"]


def vote_ballot(
    start: str,
    date_str: str,
    meal: str,
    member: str,
    action: str,
    recipe_id: str | None = None,
    out_text: str | None = None,
    leftovers_ref: str | None = None,
    portions: dict[str, float] | None = None,
    data_dir: Path | str | None = None,
) -> dict[str, Any]:
    """Apply a household member vote or edit to a meal ballot slot and return the live enriched ballot."""
    ddir = default_data_dir(data_dir)
    ballot = load_ballot(start, ddir)
    profiles = load_profiles(ddir)
    nstate = load_nutrition_state()
    cat = nstate["cat"]
    profile = _ensure_nutrition_synced(profiles, nstate)
    _reconcile_ballot_members(ballot, profiles)
    start_d = _parse_date(ballot["start"])
    scored = _score_recipes(cat, profile, nstate["pantry"], nstate["log"], nstate["equipment"], start_d)
    owner = _owner_profile(profiles)
    owner_id = owner["id"]
    ap_all = week.autopilot_recipes(profile)

    member_ids = [m["id"] for m in ballot.get("members", [])] or [member]
    if member == "wife" and "partner" in member_ids and "wife" not in member_ids:
        member = "partner"

    slot = _find_slot_by_ref(ballot, f"{date_str} {meal}")
    if slot is None:
        raise ValueError(f"No {meal} slot found on {date_str} in ballot {start}")

    act = (action or "").strip().lower()
    if act == "approve":
        act = "keep"
    elif act == "out":
        act = "flex"

    votes = slot.setdefault("votes", {mid: None for mid in member_ids})

    old_leftovers_ref = slot.get("leftovers") if slot.get("kind") == "leftovers" else None

    if act == "keep":
        votes[member] = "keep"

    elif act == "swap":
        if not recipe_id or recipe_id not in cat["recipes"]:
            raise ValueError(f"Unknown recipe_id {recipe_id!r}")
        problems = catalog.recipe_problems(cat, cat["recipes"][recipe_id], profile, recipe_id)
        if problems:
            raise ValueError(f"Recipe {recipe_id} is not allowed: {problems[0][1]}")
        slot["kind"] = "recipe"
        slot["recipe"] = recipe_id
        slot.pop("out", None)
        slot.pop("leftovers", None)
        slot["flex"] = False
        slot["autopilot"] = recipe_id in ap_all
        slot["cook"] = slot["servings"]
        slot["why"] = f"Swapped by {member}"
        for mid in list(votes):
            votes[mid] = "keep" if mid == member else None
        _handle_dependent_leftovers_after_change(ballot, slot, cat, profile, scored)
        if old_leftovers_ref:
            _sync_source_cook(ballot, old_leftovers_ref)

    elif act == "flex":
        slot["kind"] = "out"
        slot["out"] = (out_text or "Eat what we want / Flex meal").strip()
        slot["flex"] = True
        slot["autopilot"] = False
        slot.pop("recipe", None)
        slot.pop("cook", None)
        slot.pop("leftovers", None)
        slot["why"] = f"Marked flex by {member}"
        for mid in list(votes):
            votes[mid] = "flex" if mid == member else None
        _handle_dependent_leftovers_after_change(ballot, slot, cat, profile, scored)
        if old_leftovers_ref:
            _sync_source_cook(ballot, old_leftovers_ref)

    elif act == "leftovers":
        order = {m: week.clock(week.meal_time(profile, m)) for m in catalog.MEALS}
        slot_d = _parse_date(slot["date"])
        if not leftovers_ref or isinstance(leftovers_ref, bool):
            # Auto-select most recent earlier cooked dinner (fallback: any earlier cooked meal)
            # whose recipe keeps until slot_d
            best_dinner = None
            best_other = None
            for day in reversed(ballot.get("days", [])):
                for cand in sorted(day.get("meals", []), key=lambda s: -order.get(s["meal"], 0)):
                    if cand.get("kind") != "recipe":
                        continue
                    cd = _parse_date(cand["date"])
                    if (cd, order.get(cand["meal"], 0)) >= (slot_d, order.get(slot["meal"], 0)):
                        continue
                    cand_r = cat["recipes"].get(cand["recipe"])
                    if not cand_r:
                        continue
                    c_cook_d = cd - (timedelta(days=1) if cand_r["minutes"].get("ahead") else timedelta(days=0))
                    if c_cook_d + timedelta(days=int(cand_r["keeps_days"])) >= slot_d:
                        cand_ref = f"{cand['date']} {cand['meal']}"
                        if cand["meal"] == "dinner" and best_dinner is None:
                            best_dinner = cand_ref
                        elif best_other is None:
                            best_other = cand_ref
                if best_dinner:
                    break
            best_ref = best_dinner or best_other
            if not best_ref:
                raise ValueError(f"No earlier cooked meal in this ballot keeps until {date_str}")
            ref = best_ref
        else:
            if not isinstance(leftovers_ref, str) or not week.LEFTOVER_REF.match(leftovers_ref.strip()):
                raise ValueError('leftovers_ref must be "YYYY-MM-DD meal" or "lot N"')
            ref = leftovers_ref.strip()
        if not ref.startswith("lot "):
            src = _find_slot_by_ref(ballot, ref)
            if src is None or src.get("kind") != "recipe":
                raise ValueError(f"Cannot take leftovers from {ref!r}: no cooked recipe slot found")
            if (_parse_date(src["date"]), order[src["meal"]]) >= (slot_d, order[slot["meal"]]):
                raise ValueError(f"Source meal {ref} is not before {date_str} {meal}")
            src_recipe = cat["recipes"][src["recipe"]]
            src_cook_d = _parse_date(src["date"]) - (timedelta(days=1) if src_recipe["minutes"].get("ahead") else timedelta(days=0))
            if src_cook_d + timedelta(days=int(src_recipe["keeps_days"])) < slot_d:
                raise ValueError(f"Leftovers from {src['recipe']} spoil before {slot['date']}")
        slot["kind"] = "leftovers"
        slot["leftovers"] = ref
        slot.pop("recipe", None)
        slot.pop("cook", None)
        slot.pop("out", None)
        slot["flex"] = False
        slot["autopilot"] = False
        slot["why"] = f"Leftovers set by {member}"
        for mid in list(votes):
            votes[mid] = "keep" if mid == member else None
        if not ref.startswith("lot "):
            _sync_source_cook(ballot, ref)
        if old_leftovers_ref and old_leftovers_ref != ref:
            _sync_source_cook(ballot, old_leftovers_ref)

    elif act == "portion":
        if not isinstance(portions, dict) or not portions:
            raise ValueError("portion action requires a non-empty portions mapping")
        parsed: dict[str, float] = {}
        for mid, val in portions.items():
            clean_mid = "partner" if (mid == "wife" and "partner" in member_ids and "wife" not in member_ids) else mid
            fval = round(float(val), 2)
            if fval <= 0:
                raise ValueError(f"portion for {clean_mid} must be > 0")
            parsed[clean_mid] = fval
        slot["portions"] = parsed
        _recompute_slot_servings(slot, owner_id)
        if slot["kind"] == "recipe":
            _sync_source_cook(ballot, f"{slot['date']} {slot['meal']}")
        elif slot["kind"] == "leftovers" and not slot["leftovers"].startswith("lot "):
            _sync_source_cook(ballot, slot["leftovers"])
        votes[member] = "keep"

    else:
        raise ValueError(f"Unknown vote action {action!r}; expected keep, swap, flex, leftovers, or portion")

    enriched = enrich_ballot(ballot, data_dir=ddir)
    save_ballot(enriched, data_dir=ddir)
    return enriched


def toggle_grocery_check(
    start: str,
    item_key: str,
    checked: bool,
    data_dir: Path | str | None = None,
) -> dict[str, Any]:
    """Persist a checked/unchecked grocery item flag on the ballot."""
    ddir = default_data_dir(data_dir)
    ballot = load_ballot(start, ddir)
    if not item_key:
        raise ValueError("item or key is required")
    gmap = ballot.setdefault("grocery_checked", {})
    gmap[item_key] = bool(checked)
    enriched = enrich_ballot(ballot, data_dir=ddir)
    save_ballot(enriched, data_dir=ddir)
    return enriched


# ---------------------------------------------------------------- cravings & recipe search


def search_cravings(
    query: str = "",
    meal: str | None = None,
    protein: str | None = None,
    max_minutes: int | None = None,
    data_dir: Path | str | None = None,
) -> list[dict[str, Any]]:
    """Search allowed recipes by craving keywords, meal, protein, and max cooking time."""
    nstate = load_nutrition_state()
    cat = nstate["cat"]
    profile = nstate["profile"]
    today_d = date.today()
    scored = _score_recipes(cat, profile, nstate["pantry"], nstate["log"], nstate["equipment"], today_d)
    ap_ids = week.autopilot_recipes(profile)

    q_clean = " ".join((query or "").lower().split())
    raw_tokens = [t for t in re.findall(r"[a-z0-9]+", q_clean) if t]
    expanded_tokens: set[str] = set()
    for tok in raw_tokens:
        expanded_tokens.add(tok)
        expanded_tokens.add(catalog.singular(tok))
        for syn in CRAVING_SYNONYMS.get(tok, ()):
            expanded_tokens.add(syn)
            expanded_tokens.add(catalog.singular(syn))

    results: list[dict[str, Any]] = []
    for rid, info in scored.items():
        r = info["recipe"]
        if meal and meal not in r["meals"]:
            continue
        if protein and r["protein"].lower() != protein.lower():
            continue
        if max_minutes is not None and _recipe_spent_minutes(r) > int(max_minutes):
            continue

        match_score = 0.0
        why_match: list[str] = []

        if q_clean:
            rid_text = rid.replace("-", " ").lower()
            name_text = r["name"].lower()
            notes_text = (r.get("notes") or "").lower()
            cuisine_text = r["cuisine"].lower()
            protein_text = r["protein"].lower()

            ing_texts: list[str] = []
            for ing in r["ingredients"]:
                fid = ing["item"]
                food = cat["foods"].get(fid, {})
                ing_texts.append(fid.replace("-", " ").lower())
                ing_texts.append(food.get("name", "").lower())
                for alias in food.get("aliases", []):
                    ing_texts.append(alias.lower())
            ing_blob = " ".join(ing_texts)

            if q_clean in name_text or q_clean in rid_text:
                match_score += 8.0
                why_match.append("title match")

            for tok in raw_tokens:
                sing = catalog.singular(tok)
                if tok in name_text or sing in name_text or tok in rid_text or sing in rid_text:
                    match_score += 4.0
                    why_match.append(f"name:{tok}")
                elif tok == cuisine_text or sing == cuisine_text:
                    match_score += 3.0
                    why_match.append(f"cuisine:{tok}")
                elif tok == protein_text or sing == protein_text:
                    match_score += 3.0
                    why_match.append(f"protein:{tok}")
                elif tok in notes_text or sing in notes_text:
                    match_score += 2.0
                    why_match.append(f"notes:{tok}")
                elif tok in ing_blob or sing in ing_blob:
                    match_score += 2.0
                    why_match.append(f"ingredient:{tok}")

            # Synonym matches (lower weight than direct token matches)
            for syn in expanded_tokens - set(raw_tokens):
                if syn in name_text or syn in rid_text:
                    match_score += 2.2
                    why_match.append(f"craving:{syn}")
                elif syn == cuisine_text or syn == protein_text:
                    match_score += 1.6
                    why_match.append(f"craving:{syn}")
                elif syn in ing_blob or syn in notes_text:
                    match_score += 1.0
                    why_match.append(f"craving:{syn}")

            if match_score <= 0:
                continue

        card = _recipe_summary_card(info, autopilot_ids=ap_ids)
        card.update(
            {
                "servings": r["servings"],
                "notes": r.get("notes", ""),
                "source": r.get("source", ""),
                "match_score": round(match_score, 2),
                "why_match": list(dict.fromkeys(why_match))[:4],
                "ingredients": [
                    {
                        "item": ing["item"],
                        "name": cat["foods"][ing["item"]]["name"],
                        "amount": ing["amount"],
                        "unit": ing["unit"],
                        "amount_text": catalog.friendly(ing["amount"], ing["unit"]),
                        "optional": bool(ing.get("optional", False)),
                    }
                    for ing in r["ingredients"]
                ],
                "steps": list(r["steps"]),
            }
        )
        results.append(card)

    if q_clean:
        results.sort(key=lambda x: (-x["match_score"], -x["pantry_score"], x["id"]))
    else:
        results.sort(key=lambda x: (-x["pantry_score"], -x["protein_g"], x["id"]))
    return results


def add_craving(
    start: str,
    member: str,
    text: str,
    date_str: str | None = None,
    meal: str | None = None,
    apply_recipe_id: str | None = None,
    data_dir: Path | str | None = None,
) -> dict[str, Any]:
    """Record a household craving on the ballot, return recipe matches, and optionally swap a slot."""
    ddir = default_data_dir(data_dir)
    if not text or not text.strip():
        raise ValueError("Craving text cannot be empty")
    ballot = load_ballot(start, ddir)
    matches = search_cravings(text.strip(), meal=meal, data_dir=ddir)

    craving_entry: dict[str, Any] = {
        "id": f"crv-{len(ballot.get('cravings', [])) + 1}",
        "member": member or "owner",
        "text": text.strip(),
        "meal": meal,
        "created_at": _utc_now(),
        "matches": [m["id"] for m in matches[:6]],
        "applied_to": None,
    }
    ballot.setdefault("cravings", []).append(craving_entry)
    save_ballot(ballot, data_dir=ddir)

    if date_str and meal and apply_recipe_id:
        ballot = vote_ballot(
            start=start,
            date_str=date_str,
            meal=meal,
            member=member or "owner",
            action="swap",
            recipe_id=apply_recipe_id,
            data_dir=ddir,
        )
        for c in ballot.get("cravings", []):
            if c["id"] == craving_entry["id"]:
                c["applied_to"] = {"date": date_str, "meal": meal, "recipe": apply_recipe_id}
                craving_entry["applied_to"] = c["applied_to"]
                break
        save_ballot(ballot, data_dir=ddir)
    else:
        ballot = enrich_ballot(ballot, data_dir=ddir)

    return {
        "craving": craving_entry,
        "matches": matches[:8],
        "ballot": ballot,
    }


# ---------------------------------------------------------------- finalization & combined ICS


def _extract_vevents(ics_text: str) -> list[str]:
    """Extract raw BEGIN:VEVENT ... END:VEVENT blocks from an ICS string."""
    blocks: list[str] = []
    cur: list[str] = []
    inside = False
    for line in ics_text.replace("\r\n", "\n").splitlines():
        if line == "BEGIN:VEVENT":
            inside = True
            cur = [line]
        elif line == "END:VEVENT" and inside:
            cur.append(line)
            blocks.append("\r\n".join(cur))
            cur = []
            inside = False
        elif inside:
            cur.append(line)
    return blocks


def _build_workout_vevents(
    start_d: date,
    days_count: int,
    config: dict[str, Any],
    data_dir: Path | str | None = None,
    profile_id: str | None = None,
) -> list[str]:
    """Generate RFC 5545 VEVENT blocks for lifting sessions and optional Zone 2 rides."""
    if profile_id:
        prof = resolve_profile(data_dir, profile_id)
        prog_id = prof.get("fitness", {}).get("program_id") or config.get("program_id", fitness_program.DEFAULT_PROGRAM_ID)
        state_dir = profile_fitness_state_dir(data_dir, prof["id"])
    else:
        prog_id = config.get("program_id", fitness_program.DEFAULT_PROGRAM_ID)
        state_dir = None
    prog = fitness_program.load_program(prog_id)
    lifts = fitness_program.read_lifts(state_dir)
    prog_summary = fitness_program.program_status(prog, lifts)

    sched = config.get("schedule", {})
    workout_at = week.clock(sched.get("workout_time", "07:00"))
    zone2_at = week.clock(sched.get("zone2_time", "07:30"))
    srv = config.get("server", {})
    tailnet_host = srv.get("tailnet_host", "dev-hub.taild8ff28.ts.net")
    port = int(srv.get("port", 8765))
    base_url = str(srv.get("tailnet_url") or f"http://{tailnet_host}:{port}").rstrip("/")

    stamp = f"{start_d:%Y%m%d}T000000Z"
    blocks: list[str] = []

    for offset in range(days_count):
        d = start_d + timedelta(days=offset)
        wd = WEEKDAYS[d.weekday()]
        day_id = prog.get("schedule", {}).get(wd, "rest")
        if day_id == "rest" or day_id not in prog.get("days", {}):
            continue
        day_info = prog_summary["days"][day_id]
        mins = int(day_info["minutes"])
        is_zone2 = day_info["kind"] == "zone2"
        begin = zone2_at if is_zone2 else workout_at
        end = begin + mins

        if profile_id:
            player_url = f"{base_url}/player/{day_id}.html?profile={profile_id}&program={prog['id']}"
            peloton_url = f"{player_url}&mode=peloton"
        else:
            player_url = f"{base_url}/player/{day_id}.html"
            peloton_url = f"{player_url}?mode=peloton"

        if is_zone2:
            summary = f"Optional Zone 2: {day_info['name']} ({mins} min)"
            desc_lines = [
                day_info["title"],
                f"Peloton Saddle View: {peloton_url}",
                f"Standard Player: {player_url}",
            ]
        else:
            summary = f"Lift: {day_info['name']} ({mins} min)"
            desc_lines = [
                day_info["title"],
                f"Follow-Along Player: {player_url}",
                f"Peloton / TV Mode: {peloton_url}",
                "",
                "Live target loads:",
            ]
            for eid in day_info.get("exercises", []):
                p = prog_summary["progression"].get(eid)
                if p:
                    desc_lines.append(f"- {eid}: {p['cue']}")

        lines = [
            "BEGIN:VEVENT",
            f"UID:{start_d.isoformat()}-{d.isoformat()}-{day_id}@fond-blueprint",
            f"DTSTAMP:{stamp}",
            f"DTSTART:{week.ics_time(d, begin)}",
            f"DTEND:{week.ics_time(d, end)}",
            f"SUMMARY:{week.ics_escape(summary)}",
            f"URL:{peloton_url if is_zone2 else player_url}",
            f"DESCRIPTION:{week.ics_escape(chr(10).join(desc_lines))}",
            "END:VEVENT",
        ]
        blocks.append("\r\n".join(week.ics_fold(ln) for ln in lines))
    return blocks


def build_combined_ics(
    start_str: str,
    meals_ics_text: str,
    days_count: int,
    config: dict[str, Any],
    data_dir: Path | str | None = None,
    profile_id: str | None = None,
) -> str:
    """Combine meal/prep/thaw/shop VEVENTs with lifting + Zone 2 VEVENTs into one RFC 5545 calendar."""
    start_d = _parse_date(start_str)
    meal_events = _extract_vevents(meals_ics_text)
    workout_events = _build_workout_vevents(start_d, days_count, config, data_dir=data_dir, profile_id=profile_id)

    header = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Fond//Blueprint//EN",
        "CALSCALE:GREGORIAN",
        f"X-WR-CALNAME:{week.ics_escape(f'Fond Blueprint {start_str}')}",
    ]
    parts = [week.ics_fold(ln) for ln in header]
    parts.extend(meal_events)
    parts.extend(workout_events)
    parts.append("END:VCALENDAR")
    return "\r\n".join(parts) + "\r\n"


def generate_calendar_ics(
    data_dir: Path | str | None = None,
    start: str | None = None,
    profile_id: str | None = None,
) -> str:
    """Return finalized calendar.ics if present, else auto-generate from the active (or drafted) ballot."""
    ddir = default_data_dir(data_dir)
    cal_path = ddir / CALENDAR_FILENAME
    if start is None and profile_id is None and cal_path.is_file():
        return cal_path.read_bytes().decode("utf-8")

    config = load_config(ddir)
    if start:
        ballot = load_ballot(start, ddir) if ballot_path(start, ddir).is_file() else draft_ballot(start, data_dir=ddir)
    else:
        ballot = find_active_ballot(ddir)
        if ballot is None:
            ballot = draft_ballot(data_dir=ddir)

    profiles = load_profiles(ddir)
    nstate = load_nutrition_state()
    profile = _ensure_nutrition_synced(profiles, nstate)
    _reconcile_ballot_members(ballot, profiles)
    plan = _ballot_to_plan(ballot, profile)
    res = week.check(
        nstate["cat"],
        profile,
        nstate["pantry"],
        plan,
        log=nstate["log"],
        equipment=nstate["equipment"],
    )
    meals_ics = week.ics(nstate["cat"], profile, res)
    return build_combined_ics(
        ballot["start"],
        meals_ics,
        int(ballot.get("days_count", 7)),
        config,
        data_dir=ddir,
        profile_id=profile_id,
    )


def finalize_ballot(
    start: str | None = None,
    data_dir: Path | str | None = None,
    plans_dir: Path | str | None = None,
) -> dict[str, Any]:
    """Finalize a ballot into nutrition/plans/<start>/ (via week.build) and combined calendar.ics."""
    ddir = default_data_dir(data_dir)
    if start is None:
        active = find_active_ballot(ddir)
        if active is None:
            raise FileNotFoundError("No ballot found to finalize; run `draft` first.")
        start = active["start"]
    ballot = load_ballot(start, ddir)
    config = load_config(ddir)
    profiles = load_profiles(ddir)
    nstate = load_nutrition_state()
    profile = _ensure_nutrition_synced(profiles, nstate)
    _reconcile_ballot_members(ballot, profiles)

    plan = _ballot_to_plan(ballot, profile)
    plans_root = resolve_plans_dir(ddir, plans_dir)
    plan_folder = plans_root / ballot["start"]
    plan_folder.mkdir(parents=True, exist_ok=True)
    plan_file = plan_folder / "plan.json"
    write_json_atomic(plan_file, plan)

    res = week.build(
        nstate["cat"],
        nstate["profile"],
        nstate["pantry"],
        plan_file,
        log=nstate["log"],
        equipment=nstate["equipment"],
    )

    week_ics_path = plan_folder / "week.ics"
    combined_ics = build_combined_ics(
        ballot["start"],
        week_ics_path.read_text(encoding="utf-8"),
        int(ballot.get("days_count", 7)),
        config,
    )
    cal_path = ddir / CALENDAR_FILENAME
    write_atomic(cal_path, combined_ics)

    ballot["status"] = "finalized"
    ballot["finalized_at"] = _utc_now()
    ballot["plan_dir"] = str(plan_folder)
    enriched = enrich_ballot(ballot, data_dir=ddir)
    save_ballot(enriched, data_dir=ddir)

    return {
        "status": "finalized",
        "start": enriched["start"],
        "end": enriched["end"],
        "shop": enriched["shop"],
        "finalized_at": enriched["finalized_at"],
        "plan_dir": str(plan_folder),
        "files": {
            "plan": str(plan_file),
            "check": str(plan_folder / "check.txt"),
            "grocery": str(plan_folder / "grocery.md"),
            "menu": str(plan_folder / "menu.md"),
            "week_ics": str(week_ics_path),
            "calendar_ics": str(cal_path),
        },
        "grocery_count": len(res["grocery"]),
        "warnings": _to_jsonable(res["warnings"]),
        "ballot": enriched,
    }


# ---------------------------------------------------------------- pantry helpers for API


def pantry_snapshot(today: date | str | None = None) -> dict[str, Any]:
    """Return structured pantry inventory with live freshness statuses."""
    nstate = load_nutrition_state()
    cat = nstate["cat"]
    pantry_data = nstate["pantry"]
    d = _parse_date(today)
    end = d + timedelta(days=6)
    urgent_ids = {lot["id"] for lot in week.priority_lots(cat, pantry_data, d, end)}

    lots_out = []
    status_counts: dict[str, int] = defaultdict(int)
    for lot in pt.priority(cat, pantry_data["lots"]):
        st = pt.status(cat, lot, d)
        status_counts[st] += 1
        ub = pt.use_by(cat, lot)
        is_lo = pt.is_leftover(lot)
        lots_out.append(
            {
                "id": lot["id"],
                "item": lot.get("recipe") if is_lo else lot["item"],
                "name": pt.lot_name(cat, lot),
                "amount": lot["servings"] if is_lo else lot["amount"],
                "amount_text": pt.lot_amount(cat, lot),
                "unit": "servings" if is_lo else cat["foods"][lot["item"]]["unit"],
                "storage": lot["storage"],
                "status": st,
                "use_by": ub.isoformat(),
                "perishable": pt.perishable(cat, lot),
                "priority": lot["id"] in urgent_ids,
                "is_leftover": is_lo,
                "opened": lot.get("opened"),
            }
        )
    expiring_soon = status_counts.get("use-soon", 0) + status_counts.get("expired", 0)
    summary_counts = {
        "total": len(lots_out),
        "expiring_soon": expiring_soon,
        "priority": len(urgent_ids),
        "by_status": dict(status_counts),
    }
    return {
        "as_of": d.isoformat(),
        "lots": lots_out,
        "out": list(pantry_data.get("out", [])),
        "summary": summary_counts,
        "counts": summary_counts,
    }


def apply_pantry_intake(
    raw_lines: list[str],
    apply: bool = True,
    default_storage: str | None = None,
    day: date | str | None = None,
) -> dict[str, Any]:
    """Resolve messy pantry/grocery text via L1 intake and optionally persist to pantry.json."""
    nstate = load_nutrition_state()
    cat = nstate["cat"]
    kdir = nstate["kitchen_dir"]
    pantry_data = nstate["pantry"]
    defaults = nstate["defaults"]
    d = _parse_date(day)

    entries = intake.parse_entries(cat, raw_lines, defaults=defaults, default_storage=default_storage)
    for e in entries:
        if e.get("status") == "resolved" and not e.get("staple") and e.get("amount") is not None:
            e["amount_text"] = catalog.fmt(cat, e["item"], e["amount"])
    applied_lines: list[str] = []
    suggestions: list[str] = []

    if apply:
        applied_lines, events, suggestions, defaults_changed = intake.apply_entries(
            cat, pantry_data, defaults, entries, d
        )
        pt.save_pantry(kdir, pantry_data)
        if defaults_changed:
            pt.save_defaults(kdir, defaults)
        for ev in events:
            pt.append_log(kdir, ev)

    resolved = [e for e in entries if e["status"] == "resolved"]
    unresolved = [e for e in entries if e["status"] == "unresolved"]
    return {
        "applied": bool(apply),
        "resolved_count": len(resolved),
        "unresolved_count": len(unresolved),
        "entries": entries,
        "lines": applied_lines,
        "suggestions": suggestions,
        "unresolved": unresolved,
        "pantry": pantry_snapshot(today=d),
    }


# ---------------------------------------------------------------- launchd schedule installer


PLIST_LABELS = (
    "com.clyde.fond-blueprint-server",
    "com.clyde.fond-weekly-draft",
)


def render_plists(port: int = 8765, log_dir: Path | None = None) -> dict[str, str]:
    python_real = os.path.realpath(sys.executable)
    logs = log_dir or (Path.home() / "Library" / "Logs" / "fond-blueprint")
    values = {
        "__PYTHON__": python_real,
        "__SERVER_SCRIPT__": str(_SCRIPTS_DIR / "server.py"),
        "__BLUEPRINT_SCRIPT__": str(_SCRIPTS_DIR / "blueprint.py"),
        "__PROJECT__": str(REPO_ROOT),
        "__PORT__": str(int(port)),
        "__PATH__": LAUNCHD_PATH,
        "__LOG_DIR__": str(logs),
    }
    rendered: dict[str, str] = {}
    for label in PLIST_LABELS:
        tpl = (_SCRIPTS_DIR / f"{label}.plist").read_text(encoding="utf-8")
        for key, val in values.items():
            tpl = tpl.replace(key, xml_escape(val))
        rendered[label] = tpl
    return rendered


def install_schedule(
    port: int = 8765,
    load: bool = False,
    print_only: bool = False,
    out_dir: Path | str | None = None,
) -> dict[str, str]:
    log_dir = Path.home() / "Library" / "Logs" / "fond-blueprint"
    rendered = render_plists(port=port, log_dir=log_dir)
    if print_only:
        return rendered

    target_dir = Path(out_dir) if out_dir is not None else (Path.home() / "Library" / "LaunchAgents")
    target_dir.mkdir(parents=True, exist_ok=True)
    log_dir.mkdir(parents=True, exist_ok=True)

    written: dict[str, str] = {}
    domain = f"gui/{os.getuid()}"
    for label, text in rendered.items():
        target = target_dir / f"{label}.plist"
        if load:
            subprocess.run(["/bin/launchctl", "bootout", f"{domain}/{label}"], capture_output=True)
        write_atomic(target, text)
        written[label] = str(target)
        if load:
            result = subprocess.run(
                ["/bin/launchctl", "bootstrap", domain, str(target)],
                capture_output=True,
                text=True,
            )
            if result.returncode != 0:
                raise RuntimeError(f"launchctl bootstrap {label} failed: {result.stderr.strip()}")
    return written


# ---------------------------------------------------------------- CLI formatting & main


def format_status_text(summary: dict[str, Any]) -> str:
    cfg = summary["config"]
    sc = summary["today_score"]
    tr = summary["weight_trend"]
    w = summary["today_workout"]
    lines = [
        f"{cfg['name']} — Day {summary['day_number']}/{summary['duration_days']} ({summary['progress_pct']}%)",
        f"Date: {summary['today']} ({summary['weekday'].capitalize()}, {summary['day_type']} day)",
        f"Today's 5-Pillar Score: {sc['score']}/{sc['total']} ({sc['pct']}%)",
    ]
    for p in sc["pillars"]:
        mark = "[x]" if p["done"] else "[ ]"
        actual = f" ({p['actual']})" if p.get("actual") is not None else ""
        lines.append(f"  {mark} {p['label']:<20} target: {p['target']}{actual}")
    lines.append("")
    if tr["latest_lb"] is not None:
        delta = (
            f" | 7d delta: {tr['weekly_delta_lb']:+.2f} lb ({tr['weekly_delta_pct']:+.2f}%/wk)"
            if tr["weekly_delta_lb"] is not None
            else ""
        )
        lines.append(f"Weight: {tr['latest_lb']} lb (7d avg: {tr['avg_7d_lb']} lb{delta}) [{tr['status']}]")
        lines.append(f"  {tr['advice']}")
    else:
        lines.append(f"Weight: {tr['advice']}")
    lines.append("")
    lines.append(f"Today's Session: {w['name']} ({w['minutes']} min)")
    if w.get("player_url"):
        lines.append(f"  Player: {w['player_url']}")
    return "\n".join(lines)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Fond Blueprint 90-day Shred & Meal Ballot CLI.")
    sub = parser.add_subparsers(dest="command", required=True)

    p_status = sub.add_parser("status", help="Show today's 5-pillar cockpit and 90-day progress.")
    p_status.add_argument("--date", dest="today", help="Override today's date (YYYY-MM-DD).")
    p_status.add_argument("--profile", dest="profile_id", help="Profile ID (default owner).")
    p_status.add_argument("--json", action="store_true", help="Output JSON.")

    p_ci = sub.add_parser("checkin", help="Log or update today's daily check-in.")
    p_ci.add_argument("--profile", dest="profile_id", help="Profile ID (default owner).")
    p_ci.add_argument("--weight", dest="weight_lb", type=float, help="Morning weight in lb.")
    p_ci.add_argument("--steps", type=int, help="Daily steps.")
    p_ci.add_argument("--sleep", dest="sleep_hours", type=float, help="Sleep hours.")
    p_ci.add_argument("--creatine", action=argparse.BooleanOptionalAction, default=None, help="Took 5g creatine.")
    p_ci.add_argument("--workout", dest="workout_done", action=argparse.BooleanOptionalAction, default=None, help="Completed lift.")
    p_ci.add_argument("--zone2", dest="zone2_done", action=argparse.BooleanOptionalAction, default=None, help="Completed Zone 2.")
    p_ci.add_argument("--calories", dest="calories_on_target", action=argparse.BooleanOptionalAction, default=None, help="Hit calorie target.")
    p_ci.add_argument("--protein", dest="protein_on_target", action=argparse.BooleanOptionalAction, default=None, help="Hit protein target.")
    p_ci.add_argument("--date", dest="day", help="Check-in date YYYY-MM-DD (default today).")
    p_ci.add_argument("--note", help="Optional note.")
    p_ci.add_argument("--json", action="store_true", help="Output JSON.")

    p_draft = sub.add_parser("draft", help="Auto-generate next week's meal ballot.")
    p_draft.add_argument("--start", help="Week start Monday YYYY-MM-DD (default next Monday).")
    p_draft.add_argument("--force", action="store_true", help="Overwrite an existing ballot for that week.")
    p_draft.add_argument("--json", action="store_true", help="Output JSON.")

    p_fin = sub.add_parser("finalize", help="Finalize a ballot into nutrition/plans/<start>/ and calendar.ics.")
    p_fin.add_argument("start", nargs="?", help="Week start YYYY-MM-DD (default active ballot).")
    p_fin.add_argument("--json", action="store_true", help="Output JSON.")

    p_inst = sub.add_parser("install-schedule", help="Write (and optionally load) launchd plists.")
    p_inst.add_argument("--port", type=int, default=8765, help="Server port (default 8765).")
    p_inst.add_argument("--load", action="store_true", help="Also load into launchd via launchctl bootstrap.")
    p_inst.add_argument("--print", dest="print_only", action="store_true", help="Print rendered plists without writing.")
    p_inst.add_argument("--out-dir", help="Output directory (default ~/Library/LaunchAgents).")

    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        if args.command == "status":
            summary = blueprint_summary(today=args.today, profile_id=args.profile_id)
            if args.json:
                print(json.dumps(summary, indent=2, ensure_ascii=False))
            else:
                print(format_status_text(summary))
            return 0

        if args.command == "checkin":
            entry = log_checkin(
                day=args.day,
                profile_id=args.profile_id,
                weight_lb=args.weight_lb,
                steps=args.steps,
                sleep_hours=args.sleep_hours,
                creatine=args.creatine,
                workout_done=args.workout_done,
                zone2_done=args.zone2_done,
                calories_on_target=args.calories_on_target,
                protein_on_target=args.protein_on_target,
                note=args.note,
            )
            if args.json:
                print(json.dumps(entry, indent=2, ensure_ascii=False))
            else:
                print(f"Saved check-in for {entry['date']}: {json.dumps(entry, ensure_ascii=False)}")
            return 0

        if args.command == "draft":
            ballot = draft_ballot(start_date=args.start, force=args.force)
            if args.json:
                print(json.dumps(ballot, indent=2, ensure_ascii=False))
            else:
                print(
                    f"Drafted ballot {ballot['start']} to {ballot['end']} "
                    f"(shop {ballot['shop']}, {len(ballot['grocery_preview'])} grocery items, "
                    f"{len(ballot['errors'])} errors, {len(ballot['warnings'])} warnings)"
                )
            return 0

        if args.command == "finalize":
            result = finalize_ballot(start=args.start)
            if args.json:
                print(json.dumps(result, indent=2, ensure_ascii=False))
            else:
                print(
                    f"Finalized {result['start']} -> {result['plan_dir']} "
                    f"({result['grocery_count']} grocery items, calendar: {result['files']['calendar_ics']})"
                )
            return 0

        if args.command == "install-schedule":
            out = install_schedule(
                port=args.port,
                load=args.load,
                print_only=args.print_only,
                out_dir=args.out_dir,
            )
            if args.print_only:
                for label, text in out.items():
                    print(f"<!-- {label} -->\n{text}")
            else:
                for label, path in out.items():
                    state = "loaded" if args.load else "written"
                    print(f"{state} {label} -> {path}")
            return 0
    except (FileNotFoundError, KeyError, ValueError, RuntimeError, catalog.InputError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
