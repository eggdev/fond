"""The coach's menu: the exercises the equipment profile allows, filtered, one line each; full details of
chosen exercises; and the history of past sessions.

    python3 -I scripts/coach_menu.py [filters] [--limit N] [--json]        # the menu
    python3 -I scripts/coach_menu.py --show ID [ID ...] [--json]           # full details
    python3 -I scripts/coach_menu.py --history [N] [--json]                # the last N sessions (default 5)
    python3 -I scripts/coach_menu.py --words                               # the words each filter takes
    python3 -I scripts/coach_menu.py --transitions                         # natural position changes

The coach (prompts/coach.md) uses this tool because data/silver/exercises.json is too large to read whole.

Filters (all optional; a comma list means "any of these"):

  --fits KIND            the exercise lists this block kind in fits (warm_up, flow, circuit, strength_sets,
                         conditioning, hold_sequence, cool_down)
  --region R             region: upper, lower, core, full
  --area A               a primary target; with --secondary also a secondary target
  --pattern P            one of its movement patterns (--main-pattern: only the first one)
  --kind K               kind: strength, power, cardio, mobility, stretch, yoga_pose, ...
  --position P           start position; --end-position P: end position
  --side-mode S          both, alternating, one_then_other, either
  --max-intensity N      1 to 3          --max-skill N   1 to 3
  --max-impact I         none, low or high (none < low < high)
  --min-confidence C     high, medium or low (default low: all)
  --animated             animation status done or approximate
  --no-equipment         needs no equipment at all
  --uses ITEM            an option the profile allows uses this item (dumbbell also matches any_weight)
  --without ITEM         treat ITEM as not owned today (for "no bike today"); may be repeated
  --search TEXT          TEXT in the id, the name or an alias (case does not matter)
  --not-used-in-last N   leave out exercises used in the last N finished sessions, and their close relatives
                         (the `related` list of each used exercise, for example russian-kettlebell-swing after
                         kettlebell-swing)

Menu line: id | name | main pattern | primary areas | fits (block kinds, short: wu warm_up, fl flow, ci circuit,
ss strength_sets, co conditioning, hs hold_sequence, cd cool_down) | position>end position | side mode | default
mode and its typical range | i(ntensity) imp(act) s(kill) | the equipment options the profile allows, each with
the value for the plan's equipment_option ("-" for none; with --uses only the options that use those items; when
an option other than 0 is shown, the first option, which the description is written for) | animation status |
confidence.

Sort order (best first): animation done, then approximate, then none; then confidence high, medium, low; then how
often the sources used the exercise (gym uses + mobility uses + playlist segments), most first; then the id.
An animation comes first because the follow-along page can show it; confidence next because a low record may be
wrong; use count last because a well-used exercise is a proven choice.

History: generated sessions are saved as sessions/<YYYY-MM-DD>-<short-name>/plan.json, with the page beside it.
A session is finished, and counts, when its folder also holds session.json (the converter writes it only for a
plan without errors). --history prints, newest first, each finished session's date, title, length, block kinds,
exercise ids (a ride block counts as its bike exercise and also shows its length, its style and its time at a hard
effort) and working time per region, then the totals over the sessions shown: working time per region and per
main pattern. Folders that are not finished are listed at the end and never count.

--transitions prints, for each body position, the positions a person can move to directly (a natural change, from
data/silver/position_transitions.json) with its seconds. In a flow every change must be one of these.

Fields whose name ends in "_source" are never printed. The profile defaults to profile/equipment.json, else the
example profile with a warning. Standard library only; the same input gives the same output.
"""
import argparse
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from session_rules import (AMOUNT_KEY, ROOT, SIDES_FOR, Data, InputError, amount_seconds,  # noqa: E402
                           block_items, counts_as_rule, describe_option, load_profile, missing_items, profile_path,
                           read_json, ride_style)
import validate_session  # noqa: E402

SESSIONS = ROOT / "sessions"
SESSION_DIR = re.compile(r"^(\d{4}-\d{2}-\d{2})-[a-z0-9]+(-[a-z0-9]+)*$")
ANIMATION_RANK = {"done": 0, "approximate": 1, "none": 2}
CONFIDENCE_RANK = {"high": 0, "medium": 1, "low": 2}
IMPACT_RANK = {"none": 0, "low": 1, "high": 2}
DEFAULT_LIMIT = 30

SIDE_RULE = {
    "both": "No sides. reps and hold_s are for the whole set.",
    "alternating": "The sides take turns rep by rep (sides alternating). reps and hold_s are per side: reps 10 "
                   "means 10 each side, 20 in all, and the time doubles. work_s is shared by both sides.",
    "one_then_other": "All the work on one side, then the same on the other (sides each). reps, hold_s and work_s "
                      "are per side, and the time doubles.",
    "either": "May be done one side then the other (sides each, the default) or alternating (sides "
              "alternating). reps and hold_s are per side and the time doubles; work_s is per side only with "
              "each.",
}


# ---------------------------------------------------------------- helpers

def strip_source(value):
    """A copy without any field whose name ends in _source."""
    if isinstance(value, dict):
        return {k: strip_source(v) for k, v in value.items() if not k.endswith("_source")}
    if isinstance(value, list):
        return [strip_source(v) for v in value]
    return value


def use_count(e: dict) -> int:
    u = e["usage"]
    return (u.get("sugarwod-catalyst", {}).get("use_count", 0) + u.get("mobility-bundle", {}).get("uses", 0)
            + u.get("playlist", {}).get("segments", 0))


def sort_key(e: dict):
    return (ANIMATION_RANK[e["animation"]["status"]], CONFIDENCE_RANK[e["confidence"]], -use_count(e), e["id"])


def allowed_options(e: dict, counts: dict, counts_as: dict) -> list:
    """Indexes of the equipment options the profile allows."""
    return [n for n, o in enumerate(e["equipment"]) if not missing_items(o, counts, counts_as)]


def is_available(e: dict, counts: dict, counts_as: dict) -> bool:
    return not e["equipment"] or bool(allowed_options(e, counts, counts_as))


def wanted_items(uses, counts_as: dict) -> set:
    """The items --uses asks for, with the items they count as (a dumbbell is also any_weight)."""
    items = split(uses)
    return items | {k for k, v in counts_as.items() if items & set(v)}


def shown_options(e: dict, counts: dict, counts_as: dict, uses=None) -> list:
    """Indexes of the options the profile allows; with --uses, only those that use one of its items."""
    options = allowed_options(e, counts, counts_as)
    if uses:
        wanted = wanted_items(uses, counts_as)
        options = [n for n in options if {need["item"] for need in e["equipment"][n]} & wanted]
    return options


def equipment_text(e: dict, counts: dict, counts_as: dict, uses=None) -> str:
    """The options the profile satisfies, each with the value for the plan's equipment_option. When an option
    other than the first is shown, it says that the description is written for the first option."""
    if not e["equipment"]:
        return "-"
    options = shown_options(e, counts, counts_as, uses)
    text = " or ".join(f"{describe_option(e['equipment'][n])} [equipment_option {n}]" for n in options)
    if any(n != 0 for n in options):
        text += f" (description written for: {describe_option(e['equipment'][0])})"
    return text


FITS_SHORT = {"warm_up": "wu", "flow": "fl", "circuit": "ci", "strength_sets": "ss", "conditioning": "co",
              "hold_sequence": "hs", "cool_down": "cd"}


def fits_text(e: dict) -> str:
    return "fits:" + ",".join(FITS_SHORT[k] for k in e["fits"])


def typical_text(e: dict, mode: str) -> str:
    key = AMOUNT_KEY[mode]
    rng = e["typical"].get(key)
    unit = {"reps": "", "hold_s": "s", "work_s": "s", "distance_m": "m", "calories": "cal"}[key]
    word = {"reps": "reps", "hold": "hold", "work_time": "work", "distance": "dist", "calories": "cal"}[mode]
    if not rng:
        return word
    if key == "calories":
        return f"{word} {rng[0]}-{rng[1]}"
    return f"{word} {rng[0]}-{rng[1]}{unit}"


def split(values) -> set:
    """A set of words from repeated or comma-separated options."""
    out = set()
    for v in values or []:
        out |= {w.strip() for w in v.split(",") if w.strip()}
    return out


# ---------------------------------------------------------------- sessions

def session_dirs(root: Path, finished: bool = True) -> list:
    """[(date, folder)] of session folders, newest first: a folder named <YYYY-MM-DD>-<name> that holds
    plan.json. A finished session also holds session.json, the workout that the converter writes only for a plan
    without errors. finished=False gives the folders that are not finished (a plan still being written or fixed);
    they never count in the history."""
    if not root.is_dir():
        return []
    found = [(m.group(1), p) for p in root.iterdir()
             if p.is_dir() and (m := SESSION_DIR.match(p.name)) and (p / "plan.json").is_file()
             and (p / "session.json").is_file() == finished]
    return sorted(found, key=lambda dp: (dp[0], dp[1].name), reverse=True)


def block_summary(block: dict, data: Data) -> dict:
    """A block for the history: kind, title, exercise ids; a ride also gives its length (the segments alone), its
    time at a hard effort and its style (session_rules.ride_style: mostly climbs, intervals, steady ...)."""
    out = {"kind": block.get("kind"), "title": block.get("title", ""),
           "exercise_ids": [i.get("exercise_id") for i in block_items(block, data.rules)]}
    if block.get("kind") == "ride":
        out.update(ride_style(block, data.rules))
    return out


def session_summary(folder: Path, date: str, data: Data, counts: dict) -> dict:
    plan = read_json(folder / "plan.json")
    blocks = [block_summary(b, data) for b in plan.get("blocks", [])]
    out = {"date": date, "folder": str(folder.relative_to(ROOT)) if folder.is_relative_to(ROOT) else str(folder),
           "title": plan.get("title", ""), "minutes": plan.get("request", {}).get("minutes"),
           "focus": plan.get("request", {}).get("focus", []), "blocks": blocks, "ok": None,
           "total_s": None, "main_working_s_by_region": {}, "main_working_s_by_pattern": {}}
    result = validate_session.check_plan(plan, data, counts)
    out["ok"] = result["ok"]
    summary = result.get("summary")
    if summary:
        out["total_s"] = summary["total_s"]
        checker = validate_session.Checker(data, counts)
        timings = [validate_session.block_timing(b, data.exercises, counts, data.rules, data.transitions)
                   for b in plan["blocks"]]
        _, region_s = checker.areas(plan, timings, main_only=True)
        out["main_working_s_by_region"] = {k: round(v) for k, v in sorted(region_s.items(),
                                                                          key=lambda kv: (-kv[1], kv[0]))}
        pattern_s = defaultdict(float)
        for block, t in zip(plan["blocks"], timings):
            if block["kind"] not in data.rules["session"]["main"]:
                continue
            for item, work in zip(block_items(block, data.rules), t["work"]):
                pattern_s[data.exercises[item["exercise_id"]]["patterns"][0]] += work
        out["main_working_s_by_pattern"] = {k: round(v) for k, v in sorted(pattern_s.items(),
                                                                           key=lambda kv: (-kv[1], kv[0]))}
    return out


def history(root: Path, n: int, data: Data, counts: dict) -> dict:
    """{sessions: the newest n finished sessions, not_finished: folders that do not count}."""
    out = []
    for date, folder in session_dirs(root)[:n]:
        try:
            out.append(session_summary(folder, date, data, counts))
        except (InputError, KeyError, TypeError, AttributeError) as error:
            out.append({"date": date, "folder": str(folder), "error": f"cannot read the plan: {error}"})
    return {"sessions": out, "not_finished": [str(f) for _, f in session_dirs(root, finished=False)]}


def used_ids(root: Path, n: int, data: Data) -> set:
    """The exercises of the last n finished sessions, and their close relatives (the `related` list of each)."""
    ids = set()
    for _, folder in session_dirs(root)[:n]:
        try:
            plan = read_json(folder / "plan.json")
            ids |= {i.get("exercise_id") for b in plan.get("blocks", []) for i in block_items(b, data.rules)}
        except (InputError, AttributeError, KeyError, TypeError):
            continue
    return ids | {r for i in ids if i in data.exercises for r in data.exercises[i]["related"]}


def mm_ss(seconds) -> str:
    seconds = int(round(seconds or 0))
    return f"{seconds // 60}:{seconds % 60:02d}"


def history_text(result: dict) -> str:
    rows = result["sessions"]
    unfinished = [f"not finished, not counted: {f}" for f in result["not_finished"]]
    if not rows:
        return "\n".join(["no finished sessions yet (sessions/<YYYY-MM-DD>-<name>/ with plan.json and session.json)"]
                         + unfinished)
    lines = []
    region_total = defaultdict(float)
    pattern_total = defaultdict(float)
    for r in rows:
        if "error" in r:
            lines.append(f"{r['date']}  {r['folder']}: {r['error']}")
            continue
        state = "" if r["ok"] else "  (the plan no longer passes the checker)"
        length = f"{mm_ss(r['total_s'])} of {r['minutes']} min asked" if r["total_s"] is not None else \
            f"{r['minutes']} min asked"
        lines.append(f"{r['date']}  {r['title']}  [{length}]  {r['folder']}{state}")
        if r["focus"]:
            lines.append(f"  focus: {', '.join(r['focus'])}")
        for b in r["blocks"]:
            title = f" \"{b['title']}\"" if b["title"] else ""
            ride = (f" | ride {mm_ss(b['seconds'])}, {b['style']}, hard or all out {mm_ss(b['hard_s'])}"
                    if "style" in b else "")
            lines.append(f"  {b['kind']}{title}: {', '.join(map(str, b['exercise_ids']))}{ride}")
        if r["main_working_s_by_region"]:
            lines.append("  main part working time by region: " + ", ".join(
                f"{k} {mm_ss(v)}" for k, v in r["main_working_s_by_region"].items()))
        for k, v in r["main_working_s_by_region"].items():
            region_total[k] += v
        for k, v in r["main_working_s_by_pattern"].items():
            pattern_total[k] += v
    lines.append("")
    lines.append(f"over these {len(rows)} session(s), main part working time:")
    lines.append("  by region: " + (", ".join(f"{k} {mm_ss(v)}" for k, v in
                                              sorted(region_total.items(), key=lambda kv: (-kv[1], kv[0])))
                                    or "none"))
    lines.append("  by main pattern: " + (", ".join(f"{k} {mm_ss(v)}" for k, v in
                                                    sorted(pattern_total.items(), key=lambda kv: (-kv[1], kv[0])))
                                          or "none"))
    return "\n".join(lines + unfinished)


# ---------------------------------------------------------------- the menu

def matches(e: dict, args, counts: dict, counts_as: dict, skip: set) -> bool:
    if e["id"] in skip or not is_available(e, counts, counts_as):
        return False
    if args.fits and args.fits not in e["fits"]:
        return False
    if args.region and e["region"] not in split(args.region):
        return False
    if args.area:
        areas = set(e["targets"]["primary"]) | (set(e["targets"]["secondary"]) if args.secondary else set())
        if not areas & split(args.area):
            return False
    if args.pattern:
        own = e["patterns"][:1] if args.main_pattern else e["patterns"]
        if not set(own) & split(args.pattern):
            return False
    if args.kind and e["kind"] not in split(args.kind):
        return False
    if args.position and e["position"] not in split(args.position):
        return False
    if args.end_position and e["end_position"] not in split(args.end_position):
        return False
    if args.side_mode and e["side_mode"] not in split(args.side_mode):
        return False
    if args.max_intensity is not None and e["intensity"] > args.max_intensity:
        return False
    if args.max_skill is not None and e["skill"] > args.max_skill:
        return False
    if args.max_impact and IMPACT_RANK[e["impact"]] > IMPACT_RANK[args.max_impact]:
        return False
    if CONFIDENCE_RANK[e["confidence"]] > CONFIDENCE_RANK[args.min_confidence]:
        return False
    if args.animated and e["animation"]["status"] == "none":
        return False
    if args.no_equipment and e["equipment"]:
        return False
    if args.uses and not shown_options(e, counts, counts_as, args.uses):
        return False
    if args.search:
        text = args.search.lower()
        if not any(text in s.lower() for s in [e["id"], e["name"]] + e["aliases"]):
            return False
    return True


def menu_row(e: dict, counts: dict, counts_as: dict, uses=None) -> dict:
    options = shown_options(e, counts, counts_as, uses) if e["equipment"] else []
    return {"id": e["id"], "name": e["name"], "pattern": e["patterns"][0], "primary": e["targets"]["primary"],
            "fits": e["fits"], "position": e["position"], "end_position": e["end_position"],
            "side_mode": e["side_mode"], "default_mode": e["default_mode"],
            "typical": e["typical"].get(AMOUNT_KEY[e["default_mode"]]),
            "intensity": e["intensity"], "impact": e["impact"], "skill": e["skill"],
            "equipment_options": [{"equipment_option": n, "items": describe_option(e["equipment"][n])}
                                  for n in options],
            "description_written_for": (describe_option(e["equipment"][0]) if any(n != 0 for n in options)
                                        else None),
            "animation": e["animation"]["status"], "confidence": e["confidence"]}


def menu_line(e: dict, counts: dict, counts_as: dict, uses=None) -> str:
    pos = e["position"] if e["position"] == e["end_position"] else f"{e['position']}>{e['end_position']}"
    return " | ".join([
        e["id"], e["name"], e["patterns"][0], ",".join(e["targets"]["primary"]), fits_text(e), pos, e["side_mode"],
        typical_text(e, e["default_mode"]), f"i{e['intensity']} imp:{e['impact']} s{e['skill']}",
        equipment_text(e, counts, counts_as, uses), e["animation"]["status"], e["confidence"]])


MENU_HEADER = ("id | name | main pattern | primary areas | fits (wu warm_up, fl flow, ci circuit, ss strength_sets, "
               "co conditioning, hs hold_sequence, cd cool_down) | position>end | side mode | default mode typical | "
               "intensity impact skill | equipment the profile allows [value for equipment_option] | animation | "
               "confidence")


# ---------------------------------------------------------------- one exercise in full

def set_seconds(e: dict, mode: str, counts: dict, counts_as: dict, timing: dict) -> list | None:
    """[low, high] seconds of one set at the typical range, with the default sides (the checker's time model)."""
    rng = e["typical"].get(AMOUNT_KEY[mode])
    if not rng or (mode == "reps" and not e["rep_s"]):
        return None
    options = allowed_options(e, counts, counts_as)
    option = e["equipment"][options[0]] if options else []
    sides = SIDES_FOR[e["side_mode"]][0]
    return [round(amount_seconds(mode, a, sides, e, option, timing)) for a in rng]


def details(e: dict, data: Data, counts: dict, counts_as: dict) -> dict:
    allowed = allowed_options(e, counts, counts_as)
    subs = []
    for sid in e["substitutes"]:
        s = data.exercises.get(sid)
        if s and is_available(s, counts, counts_as):
            subs.append({"id": sid, "name": s["name"], "fits": s["fits"], "animation": s["animation"]["status"]})
    modes = []
    for m in e["dose_modes"]:
        modes.append({"mode": m, "amount_field": AMOUNT_KEY[m], "typical": e["typical"].get(AMOUNT_KEY[m]),
                      "set_seconds": set_seconds(e, m, counts, counts_as, data.rules["timing"]), "default": m == e["default_mode"]})
    record = strip_source({
        "id": e["id"], "name": e["name"], "aliases": e["aliases"][:6], "available": is_available(e, counts, counts_as),
        "kind": e["kind"], "patterns": e["patterns"], "targets": e["targets"], "region": e["region"],
        "fits": e["fits"], "position": e["position"], "end_position": e["end_position"],
        "side_mode": e["side_mode"], "allowed_sides": SIDES_FOR[e["side_mode"]], "side_rule": SIDE_RULE[e["side_mode"]],
        "dose_modes": modes, "rep_s": e["rep_s"], "setup_s": e["setup_s"], "load": e["load"],
        "loadable": e["loadable"], "common_loads": e.get("common_loads", []),
        "equipment_options": [{"index": n, "items": describe_option(o), "allowed": n in allowed}
                              for n, o in enumerate(e["equipment"])],
        "equipment_note": equipment_note(e, allowed),
        "intensity": e["intensity"], "impact": e["impact"], "skill": e["skill"],
        "description": e["description"], "cues": e["cues"],
        "substitutes_allowed": subs, "animation": e["animation"]["status"],
        "animation_limits": e["animation"].get("limits"), "confidence": e["confidence"], "notes": e["notes"]})
    return record


def equipment_note(e: dict, allowed: list) -> str | None:
    """Plain words for the coach when the description is written for equipment the plan may not use."""
    options = e["equipment"]
    if len(options) < 2 and (not options or 0 in allowed):
        return None
    first = describe_option(options[0])
    if 0 in allowed:
        return (f"The description is written for option [0] ({first}). If the plan uses another option, write in "
                "the item's load_note how to do the exercise with that equipment.")
    others = ", ".join(f"[{n}] {describe_option(options[n])}" for n in allowed)
    return (f"The description is written for option [0] ({first}), which the profile does not allow. Use "
            f"equipment_option {others}, and write in the item's load_note how to do the exercise with that "
            "equipment.")


def load_text(load) -> str:
    """One of the gym's prescribed loads in words: "men 115 / women 80 lb, 1 implement"."""
    if not isinstance(load, dict):
        return str(load)
    each = " each" if load.get("per_implement") else ""
    return (f"men {load.get('rx_male')} / women {load.get('rx_female')} {load.get('unit', '')}{each}, "
            f"{load.get('count', 1)} implement(s)")


def details_text(d: dict) -> str:
    lines = [f"{d['id']}: {d['name']}" + ("" if d["available"] else "   NOT AVAILABLE with this profile")]
    if d["aliases"]:
        lines.append(f"  also called: {'; '.join(d['aliases'])}")
    lines.append(f"  kind {d['kind']}; patterns {', '.join(d['patterns'])}; region {d['region']}")
    lines.append(f"  primary: {', '.join(d['targets']['primary'])}; secondary: "
                 f"{', '.join(d['targets']['secondary']) or '-'}")
    lines.append(f"  fits: {', '.join(d['fits'])}")
    lines.append(f"  position: {d['position']} -> end position: {d['end_position']}")
    lines.append(f"  side mode: {d['side_mode']} (sides allowed: {', '.join(d['allowed_sides'])}). {d['side_rule']}")
    for m in d["dose_modes"]:
        rng = f"{m['typical'][0]} to {m['typical'][1]}" if m["typical"] else "no typical range"
        secs = f"; one set about {m['set_seconds'][0]} to {m['set_seconds'][1]} s" if m["set_seconds"] else ""
        lines.append(f"  mode {m['mode']}{' (default)' if m['default'] else ''}: {m['amount_field']} {rng}{secs}")
    lines.append(f"  rep_s {d['rep_s']}; setup_s {d['setup_s']}; load {d['load']}; loadable {d['loadable']}"
                 + (f"; the gym's prescribed loads: {', '.join(load_text(x) for x in d['common_loads'][:4])}"
                    if d["common_loads"] else ""))
    if d["equipment_options"]:
        lines.append("  equipment options: " + "; ".join(
            f"[{o['index']}] {o['items']}{'' if o['allowed'] else ' (not owned)'}" for o in d["equipment_options"]))
    else:
        lines.append("  equipment: none")
    if d["equipment_note"]:
        lines.append(f"  NOTE: {d['equipment_note']}")
    lines.append(f"  intensity {d['intensity']}; impact {d['impact']}; skill {d['skill']}; confidence "
                 f"{d['confidence']}; animation {d['animation']}"
                 + (f" ({d['animation_limits']})" if d["animation_limits"] else ""))
    lines.append(f"  description: {d['description']}")
    for c in d["cues"]:
        lines.append(f"  cue: {c}")
    if d["substitutes_allowed"]:
        lines.append("  substitutes the profile allows: " + "; ".join(
            f"{s['id']} (fits {', '.join(s['fits'])}; animation {s['animation']})" for s in d["substitutes_allowed"]))
    else:
        lines.append("  substitutes the profile allows: none")
    if d["notes"]:
        lines.append(f"  notes: {d['notes']}")
    return "\n".join(lines)


# ---------------------------------------------------------------- main

def words_text(data: Data) -> str:
    v = data.vocab
    return "\n".join([
        "block kinds (--fits): " + ", ".join(v["block_kinds"]),
        "regions (--region): upper, lower, core, full",
        "body areas (--area): " + ", ".join(v["body_areas"]),
        "patterns (--pattern): " + ", ".join(v["patterns"]),
        "kinds (--kind): " + ", ".join(v["kinds"]),
        "positions (--position, --end-position): " + ", ".join(v["positions"]),
        "side modes (--side-mode): " + ", ".join(v["side_modes"]),
        "impact (--max-impact): none, low, high",
        "equipment (--uses, --without): " + ", ".join(v["equipment"]),
    ])


def transitions_text(data: Data) -> str:
    lines = ["position -> the positions it changes to naturally (seconds); staying in the same position is 0 s"]
    for a, row in data.transitions.items():
        nexts = [f"{z} {c['seconds']}" for z, c in row.items() if c["natural"] and z != a]
        lines.append(f"{a}: {', '.join(nexts) or 'none'}")
    return "\n".join(lines)


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(description=__doc__.split("\n\n")[0],
                                formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--profile", help="equipment profile (default profile/equipment.json, else the example)")
    p.add_argument("--sessions", type=Path, default=SESSIONS, help="the sessions folder (default sessions/)")
    p.add_argument("--show", nargs="+", metavar="ID", help="print the full details of these exercises")
    p.add_argument("--history", nargs="?", type=int, const=5, metavar="N", help="print the last N sessions (5)")
    p.add_argument("--words", action="store_true", help="print the words each filter takes")
    p.add_argument("--transitions", action="store_true", help="print the natural position changes")
    p.add_argument("--fits")
    p.add_argument("--region", action="append")
    p.add_argument("--area", action="append")
    p.add_argument("--secondary", action="store_true", help="--area also matches secondary targets")
    p.add_argument("--pattern", action="append")
    p.add_argument("--main-pattern", action="store_true", help="--pattern matches the main pattern only")
    p.add_argument("--kind", action="append")
    p.add_argument("--position", action="append")
    p.add_argument("--end-position", action="append")
    p.add_argument("--side-mode", action="append")
    p.add_argument("--max-intensity", type=int, choices=[1, 2, 3])
    p.add_argument("--max-skill", type=int, choices=[1, 2, 3])
    p.add_argument("--max-impact", choices=list(IMPACT_RANK))
    p.add_argument("--min-confidence", choices=list(CONFIDENCE_RANK), default="low")
    p.add_argument("--animated", action="store_true")
    p.add_argument("--no-equipment", action="store_true")
    p.add_argument("--uses", action="append", metavar="ITEM")
    p.add_argument("--without", action="append", metavar="ITEM", help="treat this item as not owned today")
    p.add_argument("--search", metavar="TEXT")
    p.add_argument("--not-used-in-last", type=int, metavar="N")
    p.add_argument("--limit", type=int, default=DEFAULT_LIMIT, help=f"most lines to print (default {DEFAULT_LIMIT})")
    p.add_argument("--json", action="store_true")
    return p


def check_words(args, data: Data) -> list:
    v = data.vocab
    problems = []
    for name, values, allowed in (("--fits", {args.fits} if args.fits else set(), v["block_kinds"]),
                                  ("--region", split(args.region), ["upper", "lower", "core", "full"]),
                                  ("--area", split(args.area), v["body_areas"]),
                                  ("--pattern", split(args.pattern), v["patterns"]),
                                  ("--kind", split(args.kind), v["kinds"]),
                                  ("--position", split(args.position), v["positions"]),
                                  ("--end-position", split(args.end_position), v["positions"]),
                                  ("--side-mode", split(args.side_mode), v["side_modes"]),
                                  ("--uses", split(args.uses), v["equipment"]),
                                  ("--without", split(args.without), v["equipment"])):
        for word in sorted(values - set(allowed)):
            problems.append(f"{name}: {word!r} is not a known word; known: {', '.join(allowed)}")
    return problems


def main(argv=None) -> int:
    args = build_parser().parse_args(argv)
    path, note = profile_path(args.profile)
    if note:
        print(note, file=sys.stderr)
    try:
        data = Data()
        counts, warnings = load_profile(path, data)
    except InputError as error:
        print(f"cannot read the data: {error}", file=sys.stderr)
        return 2
    for w in warnings:
        print(f"warning: {w}", file=sys.stderr)
    counts_as = counts_as_rule(data.rules)

    if args.words:
        print(words_text(data))
        return 0
    if args.transitions:
        print(transitions_text(data))
        return 0
    problems = check_words(args, data)
    if problems:
        print("\n".join(problems), file=sys.stderr)
        return 2

    if args.history is not None:
        rows = history(args.sessions, args.history, data, counts)
        print(json.dumps(rows, indent=1) if args.json else history_text(rows))
        return 0

    for item in split(args.without):
        counts = dict(counts, **{item: 0})

    if args.show:
        out, missing = [], []
        for eid in args.show:
            e = data.exercises.get(eid)
            if e is None:
                missing.append(eid)
                continue
            out.append(details(e, data, counts, counts_as))
        if args.json:
            print(json.dumps(out, indent=1, ensure_ascii=False))
        else:
            print("\n\n".join(details_text(d) for d in out))
        for eid in missing:
            close = [i for i in data.exercises if eid in i][:5]
            print(f"no exercise with the id {eid!r}" + (f"; ids that contain it: {', '.join(close)}" if close else "")
                  + "; use --search to find it.", file=sys.stderr)
        return 1 if missing else 0

    skip = used_ids(args.sessions, args.not_used_in_last, data) if args.not_used_in_last else set()
    found = sorted((e for e in data.exercises.values() if matches(e, args, counts, counts_as, skip)), key=sort_key)
    shown = found[:args.limit]
    if args.json:
        print(json.dumps([menu_row(e, counts, counts_as, args.uses) for e in shown], indent=1, ensure_ascii=False))
        return 0
    print(f"{len(found)} exercise(s) match; showing {len(shown)}. Profile: {path.name}")
    if shown:
        print(MENU_HEADER)
        for e in shown:
            print(menu_line(e, counts, counts_as, args.uses))
    return 0


if __name__ == "__main__":
    sys.exit(main())
