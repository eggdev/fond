"""Build the silver tier: data/silver/exercises.json and data/silver/report.txt.

    python3 -I scripts/build_silver.py

The build reads data/silver/vocab.json, data/silver/curation/links.json, every
file in data/silver/curation/attributes/ and the three sources. It never
changes a source. It uses the standard library only, and two runs give
byte-identical files. The rules are in data/silver/SILVER.md.

The build stops with a message that starts with "silver build failed" when a
check fails. Checks that only warn are written to report.txt.

--root chooses another project root (the tests use a small copy), --out
another output directory. Both default to this project.
"""
import argparse
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

SOURCES = ("playlist", "mobility-bundle", "sugarwod-catalyst")
ID_SUFFIX = {"playlist": "playlist", "mobility-bundle": "mobility", "sugarwod-catalyst": "gym"}
SLUG = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")

# A dose mode and the key of its amount in `typical`.
TYPICAL_KEY = {"reps": "reps", "hold": "hold_s", "work_time": "work_s", "distance": "distance_m", "calories": "calories"}

# hold_sequence is for stretches and poses: a strength hold fits circuit or strength_sets instead.
HOLD_SEQUENCE_KINDS = ("stretch", "yoga_pose", "mobility", "balance", "rest", "breath")

# Needs that are a place, not a thing to own: a record that needs only these does not need substitutes.
PLACES = {"run_route", "open_floor"}

# circuit is for exercises done to work hard in rounds, not for mobility drills, stretches, poses or breathing.
CIRCUIT_KINDS = ("strength", "power", "cardio", "skill", "balance")

# A loaded exercise fits warm_up only with evidence (the gym used it in a warm up) or when its usual way is
# loaded by one of these light items alone (a fixture or furniture that holds the band or the body may be listed).
LIGHT_LOADS = {"band", "mini_band", "pvc_pipe"}
HEAVY_TYPES = ("weight", "machine")

# plates (a set of plates) only loads a bar.
BARS = {"barbell", "ez_bar"}

# A hold fits hold_sequence only when its usual hold reaches this many seconds.
HOLD_SEQUENCE_MIN_S = 20

# What a person is likely to have at home. A substitute "works without the main item" when it needs nothing, or
# one of its options avoids the main item and uses only these and the other items the exercise already needs.
HOME_EQUIPMENT = {"dumbbell", "kettlebell", "any_weight", "band", "mini_band", "chair", "couch", "step", "wall",
                  "anchor", "open_floor", "run_route"}

# report.txt lists only this many ids of the records with no animation, the most used first.
NO_ANIMATION_LISTED = 30

# Accepted in an attribute file during the change to side_mode, never required.
TRANSITION_FIELDS = ("unilateral",)

ATTRIBUTE_FIELDS = (
    "kind", "patterns", "targets", "fits", "position", "end_position", "side_mode", "dose_modes", "default_mode",
    "typical", "rep_s", "setup_s", "load", "loadable", "equipment", "substitutes", "related", "intensity", "impact",
    "skill", "description", "cues", "confidence", "notes",
)

# The field order of one record in exercises.json.
RECORD_FIELDS = (
    "id", "name", "aliases", "sources", "usage", "attributes", "kind", "patterns", "targets", "region", "fits",
    "position", "end_position", "side_mode", "unilateral", "dose_modes", "default_mode", "typical", "rep_s",
    "setup_s", "load",
    "loadable", "common_loads", "equipment", "substitutes", "related", "intensity", "impact", "skill",
    "description", "cues", "animation", "confidence", "notes",
)


class BuildError(Exception):
    """A check failed. The message lists every problem found."""


class Paths:
    def __init__(self, root: Path, out: Path | None = None):
        self.root = Path(root)
        self.playlist = self.root / "data" / "exercises.json"
        self.playlist_motions = self.root / "data" / "motions"
        self.silver_motions = self.root / "data" / "silver" / "motions"
        self.mobility = self.root / "data" / "sources" / "mobility-bundle"
        self.gym = self.root / "data" / "sources" / "sugarwod-catalyst" / "exercises.json"
        self.gym_workouts = self.gym.with_name("workouts.json")
        self.silver = self.root / "data" / "silver"
        self.vocab = self.silver / "vocab.json"
        self.links = self.silver / "curation" / "links.json"
        self.alias_fixes = self.silver / "curation" / "alias_fixes.json"
        self.attributes = self.silver / "curation" / "attributes"
        self.out = Path(out) if out else self.silver

    def rel(self, path: Path) -> str:
        return path.relative_to(self.root).as_posix()


def read_json(path: Path):
    try:
        return json.loads(path.read_text())
    except FileNotFoundError:
        raise BuildError(f"silver build failed: missing file {path}")
    except json.JSONDecodeError as error:
        raise BuildError(f"silver build failed: {path} is not valid JSON: {error}")


# ---------------------------------------------------------------- sources

def load_sources(paths: Paths) -> dict:
    """{(source, id): facts} for every source exercise, in a fixed order."""
    exercises = {}
    for e in read_json(paths.playlist):
        exercises[("playlist", e["id"])] = {"name": e["name"], "aliases": list(e.get("aliases", [])), "raw": e}

    mobility_usage = {e["id"]: e for e in read_json(paths.mobility / "exercises.json")}
    for card_path in sorted((paths.mobility / "moves").glob("*.json")):
        card = read_json(card_path)
        used = mobility_usage.get(card["id"], {})
        written = [clean_mobility_name(v) for v in [used.get("name", "")] + used.get("name_variants", [])]
        exercises[("mobility-bundle", card["id"])] = {
            "name": card["name"], "aliases": [w for w in written if w], "raw": card, "usage_raw": used}

    generic = generic_folds(read_json(paths.gym_workouts))
    for e in read_json(paths.gym)["exercises"]:
        written = [a["name"] for a in e.get("aliases", [])]
        exercises[("sugarwod-catalyst", e["id"])] = {
            "name": e["name"], "aliases": [w for w in written if (e["id"], w) not in generic],
            "generic_aliases": [w for w in written if (e["id"], w) in generic], "raw": e}
    return exercises


def generic_folds(workouts: dict) -> set:
    """(gym exercise id, written name) of every workout item the gym marks generic_match: a name it folded into a
    more generic exercise, through generic_names in its exercise_names.json or a heading of the part ("Tempo
    Squat" under a squat heading). Such a name is a variant, not another name of the exercise."""
    return {(one["exercise_id"], one.get("name_source", ""))
            for w in workouts["workouts"] for b in w.get("blocks", []) for it in b.get("items", [])
            for one in [it] + it.get("alternatives", []) if one.get("generic_match")}


def clean_mobility_name(text: str) -> str:
    """A mobility name variant without its list number and side mark: "2. Hip Flexor Lunge (L)"."""
    text = re.sub(r"^\s*\d+\.\s*", "", text)
    return re.sub(r"\s*\((l|r|left|right)\)\s*$", "", text, flags=re.I).strip()


def source_order(key):
    return (SOURCES.index(key[0]), key[1])


# ---------------------------------------------------------------- records

def make_records(links: dict, exercises: dict, vocab: dict) -> tuple[list, list]:
    """The silver records (without attributes) and the id exceptions."""
    errors = []
    owner = {}
    records = []
    for n, entry in enumerate(links.get("records", [])):
        where = f"links.json record {n} ({entry.get('id')})"
        keys = []
        for s in entry.get("sources", []):
            key = (s.get("source"), s.get("id"))
            if key[0] not in vocab["sources"]:
                errors.append(f"{where}: unknown source name {key[0]!r}")
            elif key not in exercises:
                errors.append(f"{where}: unknown source exercise {key[0]}:{key[1]}")
            elif key in owner:
                errors.append(f"source exercise {key[0]}:{key[1]} is in two records: "
                              f"{records[owner[key]]['id']} and {entry.get('id')}")
            else:
                owner[key] = len(records)
            keys.append(key)
        if not keys:
            errors.append(f"{where}: no sources")
        records.append({"id": entry.get("id"), "name": entry.get("name"), "keys": keys,
                        "related": list(entry.get("related", [])), "merge_note": entry.get("merge_note", "")})

    for key in sorted(exercises, key=source_order):
        if key not in owner:
            owner[key] = len(records)
            records.append({"id": key[1], "name": exercises[key]["name"], "keys": [key], "related": [],
                            "merge_note": ""})

    missing = [k for k in exercises if k not in owner]
    if missing:
        errors.append("source exercises in no record: " + ", ".join(f"{s}:{i}" for s, i in missing))

    exceptions = []
    seen = {}
    for r in records:
        valid_keys = [k for k in r["keys"] if k in exercises]
        if not valid_keys:
            continue
        top = min(SOURCES.index(s) for s, _ in valid_keys)
        default = sorted(i for s, i in valid_keys if SOURCES.index(s) == top)[0]
        if not isinstance(r["id"], str) or not SLUG.match(r["id"]):
            errors.append(f"silver id {r['id']!r} is not a slug")
        elif r["id"] != default:
            exceptions.append(r)
        if r["id"] in seen:
            errors.append(f"two records share the id {r['id']}: name another slug for one of them in links.json")
        seen[r["id"]] = r
        if not r["name"] or not isinstance(r["name"], str):
            errors.append(f"record {r['id']} has no name")
    names = defaultdict(list)
    for r in records:
        if isinstance(r["name"], str):
            names[r["name"].casefold()].append(str(r["id"]))
    for ids_ in names.values():
        if len(ids_) > 1:
            errors.append(f"display name {next(r['name'] for r in records if r['id'] == ids_[0])!r} is shared by "
                          f"{', '.join(sorted(ids_))}: give each a telling name in links.json")
    if errors:
        raise BuildError("silver build failed:\n  " + "\n  ".join(errors))
    records.sort(key=lambda r: r["id"])
    for r in records:
        r["keys"].sort(key=source_order)
    return records, exceptions


def apply_alias_fixes(out: list, fixes: dict) -> list:
    """Move or drop the aliases listed in curation/alias_fixes.json. Returns the problems found."""
    by_id = {r["id"]: r for r in out}
    problems = []
    for n, fix in enumerate(fixes.get("move", [])):
        alias, source, target = fix.get("alias"), fix.get("from"), fix.get("to")
        where = f"alias_fixes.json move {n} ({alias!r})"
        if source not in by_id:
            problems.append(f"{where}: from {source!r} is not a silver id")
            continue
        if target is not None and target not in by_id:
            problems.append(f"{where}: to {target!r} is not a silver id")
            continue
        found = [a for a in by_id[source]["aliases"] if a.casefold() == str(alias).casefold()]
        if not found:
            problems.append(f"{where}: {source} has no such alias")
            continue
        by_id[source]["aliases"] = [a for a in by_id[source]["aliases"] if a not in found]
        if target is not None:
            t = by_id[target]
            if alias.casefold() != t["name"].casefold() and all(a.casefold() != alias.casefold() for a in t["aliases"]):
                t["aliases"].append(found[0])
    return problems


def aliases_of(record: dict, exercises: dict) -> list:
    seen = {record["name"].casefold()}
    out = []
    for key in record["keys"]:
        e = exercises[key]
        for written in [e["name"]] + e["aliases"]:
            text = " ".join(written.split())
            if text and text.casefold() not in seen:
                seen.add(text.casefold())
                out.append(text)
    return out


def usage_of(record: dict, exercises: dict) -> dict:
    usage = {}
    for key in record["keys"]:
        raw = exercises[key]["raw"]
        if key[0] == "playlist":
            usage["playlist"] = raw.get("usage", {})
        elif key[0] == "mobility-bundle":
            u = usage.setdefault("mobility-bundle", {"days": set(), "programs": set(), "uses": 0})
            used = exercises[key]["usage_raw"]
            for place in used.get("used_in", []):
                u["days"].add(place["day_id"])
                u["programs"].add(place["program_id"])
            u["uses"] += used.get("use_count", 0)
        else:
            # a record may join several gym exercises: the counts are summed over all of them
            u = usage.setdefault("sugarwod-catalyst", {"use_count": 0, "alternative_use_count": 0,
                                                       "workout_count": 0, "in_kinds": {}, "measures": {}})
            for field in ("use_count", "alternative_use_count", "workout_count"):
                u[field] += raw.get(field, 0)
            for field in ("in_kinds", "measures"):
                for name, count in raw.get(field, {}).items():
                    u[field][name] = u[field].get(name, 0) + count
    if "sugarwod-catalyst" in usage:
        u = usage["sugarwod-catalyst"]
        for field in ("in_kinds", "measures"):
            u[field] = dict(sorted(u[field].items()))
    if "mobility-bundle" in usage:
        u = usage["mobility-bundle"]
        usage["mobility-bundle"] = {"program_days": len(u["days"]), "programs": len(u["programs"]), "uses": u["uses"]}
    return usage


def common_loads_of(record: dict, exercises: dict) -> list:
    for key in record["keys"]:
        if key[0] == "sugarwod-catalyst":
            return exercises[key]["raw"].get("common_loads", [])
    return []


# ---------------------------------------------------------------- animation

STATUS_RANK = {"done": 0, "approximate": 1}


def mobility_motion(card_id: str, exercises: dict, paths: Paths, seen=()) -> Path:
    """The motion file a mobility card uses (scripts/move_library.py follows the same rule)."""
    card = exercises[("mobility-bundle", card_id)]["raw"]
    motion, same_as = card["animation"]["motion"], card["same_as"]
    if motion == "own":
        return paths.mobility / "motions" / f"{card_id}.json"
    if motion == "library":
        return paths.playlist_motions / f"{same_as['library_id']}.json"
    if motion == "mobility":
        target = same_as["mobility_id"]
        if target in seen or target == card_id or ("mobility-bundle", target) not in exercises:
            raise BuildError(f"silver build failed: mobility card {card_id} uses the motion of {target}, "
                             "which cannot be followed")
        return mobility_motion(target, exercises, paths, seen + (card_id,))
    raise BuildError(f"silver build failed: mobility card {card_id} has animation.motion {motion!r}")


def silver_motion(sid: str, paths: Paths) -> tuple | None:
    """(status, path, limits) of data/silver/motions/<sid>.json, or None. The motion is approximate when its note
    starts with "Approximate:"; its limits are then the rest of the note's first sentence."""
    path = paths.silver_motions / f"{sid}.json"
    if not path.exists():
        return None
    note = str(read_json(path).get("note", "")).strip()
    if not note.startswith("Approximate:"):
        return "done", path, ""
    rest = note[len("Approximate:"):].strip()
    first = re.split(r"(?<=\.)\s", rest, maxsplit=1)[0]
    return "approximate", path, first[:1].upper() + first[1:]


def animation_of(record: dict, exercises: dict, paths: Paths) -> dict:
    candidates = []
    for key in record["keys"]:
        if key[0] == "playlist":
            path = paths.playlist_motions / f"{key[1]}.json"
            if path.exists():
                candidates.append(("done", key, path, ""))
        elif key[0] == "mobility-bundle":
            animation = exercises[key]["raw"]["animation"]
            if animation["status"] in STATUS_RANK:
                path = mobility_motion(key[1], exercises, paths)
                if not path.exists():
                    raise BuildError(f"silver build failed: mobility card {key[1]} points to {paths.rel(path)}, "
                                     "which does not exist")
                candidates.append((animation["status"], key, path, animation.get("limits", "")))
    best = min(candidates, key=lambda c: (STATUS_RANK[c[0]], source_order(c[1]))) if candidates else None
    # a silver motion wins only over a source motion that is approximate or missing
    own = silver_motion(record["id"], paths)
    if own and (best is None or best[0] == "approximate"):
        status, path, limits = own
        return {"status": status, "source": "silver", "motion_id": path.stem, "path": paths.rel(path),
                "limits": limits}
    if best is None:
        return {"status": "none"}
    status, key, path, limits = best
    motion_source = "playlist" if path.parent == paths.playlist_motions else "mobility-bundle"
    return {"status": status, "source": motion_source, "motion_id": path.stem, "path": paths.rel(path),
            "limits": limits}


# ---------------------------------------------------------------- attributes

def load_attributes(paths: Paths) -> tuple[dict, list]:
    attributes, errors = {}, []
    if not paths.attributes.is_dir():
        return attributes, errors
    for path in sorted(paths.attributes.glob("*.json")):
        doc = read_json(path)
        if not isinstance(doc, dict):
            errors.append(f"{path.name}: the file must hold one object keyed by silver id")
            continue
        for sid, value in doc.items():
            if sid in attributes:
                errors.append(f"{path.name}: attributes for {sid} are also in {attributes[sid][0]}")
                continue
            attributes[sid] = (path.name, value)
    return attributes, errors


def is_int(v):
    return isinstance(v, int) and not isinstance(v, bool)


def is_number(v):
    return (isinstance(v, (int, float))) and not isinstance(v, bool)


def check_attributes(sid: str, a: dict, vocab: dict, ids: set, used_in_warm_up: bool = False) -> list:
    """Every problem with one attribute record. The schema says the same in JSON Schema terms. used_in_warm_up:
    a source used the exercise in a warm up (the gym's in_kinds.warm_up)."""
    p = []

    def word(field, value, words):
        if value not in words:
            p.append(f"{field}: {value!r} is not in vocab.json")

    if not isinstance(a, dict):
        return ["the attributes must be an object"]
    missing = [f for f in ATTRIBUTE_FIELDS if f not in a and f != "side_mode"]
    extra = [f for f in a if f not in ATTRIBUTE_FIELDS and f not in TRANSITION_FIELDS]
    if "side_mode" not in a:
        p.append("side_mode is missing. Add \"side_mode\": one of " + ", ".join(vocab["side_modes"])
                 + " (see data/silver/SILVER.md). unilateral is now worked out from side_mode; "
                 "you may delete it")
    if missing:
        p.append("missing fields: " + ", ".join(missing))
    if extra:
        p.append("unknown fields: " + ", ".join(extra))
    if missing:
        return p

    word("kind", a["kind"], vocab["kinds"])
    if not (isinstance(a["patterns"], list) and 1 <= len(a["patterns"]) <= 2 and len(set(a["patterns"])) == len(a["patterns"])):
        p.append("patterns: 1 or 2 different words")
    else:
        for w in a["patterns"]:
            word("patterns", w, vocab["patterns"])
    t = a["targets"]
    if not (isinstance(t, dict) and set(t) == {"primary", "secondary"}
            and isinstance(t["primary"], list) and isinstance(t["secondary"], list)):
        p.append("targets: an object with the lists primary and secondary")
    else:
        if not 1 <= len(t["primary"]) <= 3:
            p.append("targets.primary: 1 to 3 areas")
        for w in t["primary"] + t["secondary"]:
            word("targets", w, vocab["body_areas"])
        if set(t["primary"]) & set(t["secondary"]):
            p.append("targets: an area is both primary and secondary")
    if not isinstance(a["fits"], list) or len(set(a["fits"])) != len(a["fits"]):
        p.append("fits: a list of different words")
    else:
        for w in a["fits"]:
            word("fits", w, vocab["block_kinds"])
    word("position", a["position"], vocab["positions"])
    word("end_position", a["end_position"], vocab["positions"])
    if "side_mode" in a:
        word("side_mode", a["side_mode"], vocab["side_modes"])
        if "unilateral" in a and a["unilateral"] != (a["side_mode"] != "both"):
            p.append(f"unilateral {json.dumps(a['unilateral'])} does not agree with side_mode {a['side_mode']}: "
                     "unilateral must be true exactly when side_mode is not both (or delete unilateral)")
    if "unilateral" in a and not isinstance(a["unilateral"], bool):
        p.append("unilateral: true or false")
    modes = a["dose_modes"]
    if not (isinstance(modes, list) and modes and len(set(modes)) == len(modes)):
        p.append("dose_modes: a list of at least one different word")
        modes = []
    for w in modes:
        word("dose_modes", w, vocab["dose_modes"])
    word("default_mode", a["default_mode"], vocab["dose_modes"])
    typical = a["typical"]
    if not isinstance(typical, dict):
        p.append("typical: an object")
        typical = {}
    for key, amount in typical.items():
        if key not in TYPICAL_KEY.values():
            p.append(f"typical: unknown amount {key!r}")
        elif not (isinstance(amount, list) and len(amount) == 2 and all(is_number(x) and x >= 0 for x in amount)
                  and amount[0] <= amount[1]):
            p.append(f"typical.{key}: [low, high] with 0 <= low <= high")
    if a["rep_s"] is not None and not (is_number(a["rep_s"]) and a["rep_s"] > 0):
        p.append("rep_s: a number above 0, or null")
    if a["setup_s"] not in vocab["setup_s"] or not is_int(a["setup_s"]):
        p.append(f"setup_s: {a['setup_s']!r} is not in vocab.json")
    word("load", a["load"], vocab["loads"])
    if not isinstance(a["loadable"], bool):
        p.append("loadable: true or false")
    eq = a["equipment"]
    if not isinstance(eq, list):
        p.append("equipment: a list of options")
        eq = []
    for option in eq:
        if not (isinstance(option, list) and option):
            p.append("equipment: each option is a list of at least one item")
            continue
        for need in option:
            if not (isinstance(need, dict) and set(need) == {"item", "count"} and is_int(need["count"])
                    and need["count"] >= 1):
                p.append("equipment: each item is {item, count} with a count of 1 or more")
                continue
            word("equipment", need["item"], vocab["equipment"])
        names = [need.get("item") for need in option if isinstance(need, dict)]
        if "plates" in names and not BARS & set(names):
            p.append("equipment: plates (a set to load a bar) without barbell or ez_bar; use plate for one plate")
    for field in ("substitutes", "related"):
        value = a[field]
        if not (isinstance(value, list) and all(isinstance(x, str) for x in value) and len(set(value)) == len(value)):
            p.append(f"{field}: a list of different silver ids")
            continue
        if field == "substitutes" and len(value) > 3:
            p.append("substitutes: at most 3")
        for other in value:
            if other == sid:
                p.append(f"{field}: names the exercise itself")
            elif other not in ids:
                p.append(f"{field}: {other} is not a silver id")
    for field in ("intensity", "skill"):
        if a[field] not in (1, 2, 3) or not is_int(a[field]):
            p.append(f"{field}: 1, 2 or 3")
    word("impact", a["impact"], vocab["impacts"])
    if not (isinstance(a["description"], str) and a["description"].strip()):
        p.append("description: a text")
    if not (isinstance(a["cues"], list) and 2 <= len(a["cues"]) <= 4 and all(isinstance(c, str) and c.strip() for c in a["cues"])):
        p.append("cues: 2 to 4 texts")
    word("confidence", a["confidence"], vocab["confidences"])
    if not isinstance(a["notes"], str):
        p.append("notes: a text, may be empty")
    if [x for x in p if not x.startswith("side_mode is missing")]:
        return p

    # The rules the build can test (SILVER.md, "Rules for fits" and the fields table).
    if a["default_mode"] not in modes:
        p.append(f"default_mode {a['default_mode']} is not in dose_modes")
    if TYPICAL_KEY[a["default_mode"]] not in typical:
        p.append(f"typical has no amount for the default mode ({TYPICAL_KEY[a['default_mode']]})")
    for mode, key in TYPICAL_KEY.items():
        if key in typical and mode not in modes:
            p.append(f"typical.{key} is given but {mode} is not in dose_modes")
    if "reps" in modes and a["rep_s"] is None:
        p.append("rep_s is null but reps is a dose mode")
    fits = a["fits"]
    if "flow" in fits and eq:
        p.append("fits flow, but the exercise needs equipment")
    if "flow" in fits and a["setup_s"] > 0:
        p.append("fits flow, but setup_s is above 0")
    if "hold_sequence" in fits and "hold" not in modes:
        p.append("fits hold_sequence, but hold is not a dose mode")
    if "circuit" in fits and a["setup_s"] > 30:
        p.append("fits circuit, but setup_s is above 30")
    if "circuit" in fits and a["skill"] > 2:
        p.append("fits circuit, but skill is 3")
    if "warm_up" in fits and (a["intensity"] > 2 or a["skill"] > 2):
        p.append("fits warm_up, but intensity or skill is above 2")
    if "hold_sequence" in fits and a["kind"] not in HOLD_SEQUENCE_KINDS:
        p.append(f"fits hold_sequence, but kind {a['kind']} is not one of {', '.join(HOLD_SEQUENCE_KINDS)}")
    if "cool_down" in fits and a["intensity"] != 1:
        p.append("fits cool_down, but intensity is above 1")
    if "circuit" in fits and a["kind"] not in CIRCUIT_KINDS:
        p.append(f"fits circuit, but kind {a['kind']} is not one of {', '.join(CIRCUIT_KINDS)}")
    if "hold_sequence" in fits and typical.get("hold_s", [0, 0])[1] < HOLD_SEQUENCE_MIN_S:
        p.append(f"fits hold_sequence, but typical.hold_s does not reach {HOLD_SEQUENCE_MIN_S} seconds")
    if "warm_up" in fits and a["load"] == "external" and not used_in_warm_up and not light_load(eq, vocab):
        p.append("fits warm_up with load external, but no source used it in a warm up and its usual way is not "
                 "loaded by a band, a mini band or a PVC pipe alone")
    return p


def light_load(equipment: list, vocab: dict) -> bool:
    """The usual way (the first option) is loaded only by a band, a mini band or a PVC pipe."""
    if not equipment:
        return False
    names = {need["item"] for need in equipment[0]}
    return bool(names & LIGHT_LOADS) and not any(vocab["equipment"].get(n) in HEAVY_TYPES for n in names)


def region_of(primary: list, vocab: dict) -> str:
    """full when the primary targets hold an upper and a lower area, else the region of the first one."""
    region = {area: r for r, areas in vocab["regions"].items() for area in areas}
    found = {region[area] for area in primary}
    if {"upper", "lower"} <= found:
        return "full"
    return region[primary[0]]


# ---------------------------------------------------------------- build

def check_vocab(vocab: dict) -> None:
    errors = []
    areas = set(vocab["body_areas"])
    in_regions = [a for areas_ in vocab["regions"].values() for a in areas_]
    if sorted(in_regions) != sorted(areas):
        errors.append("vocab.json: every body area must be in exactly one region")
    if list(vocab["sources"]) != list(SOURCES):
        errors.append(f"vocab.json: sources must be {list(SOURCES)}")
    if set(vocab["dose_modes"]) != set(TYPICAL_KEY):
        errors.append(f"vocab.json: dose_modes must be {sorted(TYPICAL_KEY)} (each has an amount in typical)")
    if "both" not in vocab.get("side_modes", {}):
        errors.append("vocab.json: side_modes must hold both (unilateral is side_mode != both)")
    if errors:
        raise BuildError("silver build failed:\n  " + "\n  ".join(errors))


def build(paths: Paths) -> tuple[list, str]:
    vocab = read_json(paths.vocab)
    check_vocab(vocab)
    exercises = load_sources(paths)
    links = read_json(paths.links)
    records, exceptions = make_records(links, exercises, vocab)
    ids = {r["id"] for r in records}

    errors = []
    related = defaultdict(set)
    for r in records:
        for other in r["related"]:
            if other not in ids:
                errors.append(f"links.json: related id {other} of {r['id']} is not a silver id")
            elif other == r["id"]:
                errors.append(f"links.json: {r['id']} lists itself in related")
            else:
                related[r["id"]].add(other)
                related[other].add(r["id"])

    attributes, attribute_errors = load_attributes(paths)
    errors += attribute_errors
    usage = {r["id"]: usage_of(r, exercises) for r in records}
    for sid, (file_name, value) in sorted(attributes.items()):
        if sid not in ids:
            errors.append(f"{file_name}: attributes for {sid}, which is not a silver id")
            continue
        warm = usage[sid].get("sugarwod-catalyst", {}).get("in_kinds", {}).get("warm_up", 0) > 0
        errors += [f"{file_name}: {sid}: {problem}" for problem in check_attributes(sid, value, vocab, ids, warm)]
    if errors:
        raise BuildError("silver build failed:\n  " + "\n  ".join(errors))

    out = []
    for r in records:
        a = attributes.get(r["id"], (None, None))[1]
        rec = dict.fromkeys(RECORD_FIELDS)
        rec.update({
            "id": r["id"],
            "name": r["name"],
            "aliases": aliases_of(r, exercises),
            "sources": [{"source": s, "id": i} for s, i in r["keys"]],
            "usage": usage[r["id"]],
            "attributes": "complete" if a else "missing",
            "common_loads": common_loads_of(r, exercises),
            "animation": animation_of(r, exercises, paths),
        })
        if a:
            for field in ATTRIBUTE_FIELDS:
                rec[field] = a[field]
            rec["unilateral"] = a["side_mode"] != "both"
            rec["region"] = region_of(a["targets"]["primary"], vocab)
        out.append(rec)
    fixes = read_json(paths.alias_fixes) if paths.alias_fixes.exists() else {"move": []}
    problems = apply_alias_fixes(out, fixes)
    if problems:
        raise BuildError("silver build failed:\n  " + "\n  ".join(problems))
    # related needs one direction only, in links.json or in an attribute file: the build mirrors it
    for rec in out:
        for other in (rec["related"] or []):
            related[rec["id"]].add(other)
            related[other].add(rec["id"])
    for rec in out:
        rec["related"] = sorted(related[rec["id"]])
    return out, report(out, records, exceptions, exercises)


def report(out: list, records: list, exceptions: list, exercises: dict) -> str:
    lines = ["Silver tier build report", "========================", ""]
    by_source = Counter(s for s, _ in exercises)
    lines.append(f"Source exercises in: {len(exercises)}")
    for s in SOURCES:
        lines.append(f"  {s}: {by_source[s]}")
    lines.append(f"Silver records out: {len(out)}")
    combos = Counter()
    for r in records:
        if len(r["keys"]) > 1:
            joined = [s for s in SOURCES if any(k[0] == s for k in r["keys"])]
            combos[" + ".join(joined) if len(joined) > 1 else f"{joined[0]} only"] += 1
    lines.append(f"Records made from more than one source exercise: {sum(combos.values())}")
    for combo, n in sorted(combos.items(), key=lambda kv: (-kv[1], kv[0])):
        lines.append(f"  {combo}: {n}")
    lines.append(f"Records that join two sources or more: "
                 f"{sum(n for c, n in combos.items() if not c.endswith(' only'))}")
    lines.append("")
    left_out = sum(len(e.get("generic_aliases", [])) for e in exercises.values())
    lines.append(f"Gym written names left out of aliases (folds into a more generic exercise): {left_out}")
    lines.append("")
    lines.append(f"Ids named in links.json that differ from the default id: {len(exceptions)}")
    for r in exceptions:
        lines.append(f"  {r['id']}")
    lines.append("")
    status = Counter(r["animation"]["status"] for r in out)
    lines.append("Animation: " + ", ".join(f"{k} {status[k]}" for k in ("done", "approximate", "none")))
    lines.append("")
    missing = [r for r in out if r["attributes"] == "missing"]
    lines.append(f"Hand-written attributes: complete {len(out) - len(missing)}, missing {len(missing)}")
    lines.append("")
    lines.append("Warnings")
    lines.append("--------")
    low = [r["id"] for r in out if r["confidence"] == "low"]
    lines.append(f"Low confidence (check before use): {len(low)}")
    lines += [f"  {i}" for i in low]
    no_animation = sorted((r for r in out if r["animation"]["status"] == "none"), key=lambda r: (-use_score(r), r["id"]))
    lines.append(f"No animation: {len(no_animation)} (the {NO_ANIMATION_LISTED} most used are listed)")
    lines += [f"  {r['id']} ({use_score(r)})" for r in no_animation[:NO_ANIMATION_LISTED]]
    # the first option is the usual way; a record whose usual way needs only a place needs no substitute
    no_subs = [r["id"] for r in out if r["attributes"] == "complete" and not r["substitutes"] and r["equipment"]
               and any(need["item"] not in PLACES for need in r["equipment"][0])]
    lines.append(f"Needs equipment but has no substitutes: {len(no_subs)}")
    lines += [f"  {i}" for i in no_subs]
    stuck = no_home_substitute(out)
    lines.append(f"No substitute works without the main item: {len(stuck)} (the first substitute must)")
    lines += [f"  {sid} (main item {item})" for sid, item in stuck]
    extra = substitute_equipment_gaps(out)
    lines.append(f"A substitute needs equipment that the exercise does not: {len(extra)} (the exercise needs none)")
    lines += [f"  {sid} -> {sub}: {', '.join(items)}" for sid, sub, items in extra]
    return "\n".join(lines) + "\n"


def use_score(record: dict) -> int:
    """How much the sources use an exercise: gym uses, mobility uses and playlist segments."""
    u = record["usage"]
    return (u.get("sugarwod-catalyst", {}).get("use_count", 0) + u.get("mobility-bundle", {}).get("uses", 0)
            + u.get("playlist", {}).get("segments", 0))


def works_without(sub: dict, main: str, have: set) -> bool:
    """The substitute needs nothing, or one of its options avoids `main` and needs only items in `have`."""
    if not sub["equipment"]:
        return True
    return any(main not in {n["item"] for n in option} and {n["item"] for n in option} <= have
               for option in sub["equipment"])


def no_home_substitute(out: list) -> list:
    """(id, main item) of records whose first substitute cannot be done without the main item (the first item of
    the first equipment option). A substitute may use home equipment and the other items the exercise needs.
    Records whose main item is a place are left out; so are substitutes without attributes."""
    by_id = {r["id"]: r for r in out}
    stuck = []
    for r in out:
        if r["attributes"] != "complete" or not r["equipment"]:
            continue
        main = r["equipment"][0][0]["item"]
        if main in PLACES:
            continue
        have = HOME_EQUIPMENT | {n["item"] for n in r["equipment"][0]}
        first = by_id[r["substitutes"][0]] if r["substitutes"] else None
        if first is None or first["attributes"] != "complete" or not works_without(first, main, have):
            stuck.append((r["id"], main))
    return stuck


def substitute_equipment_gaps(out: list) -> list:
    """(id, substitute id, items) where the exercise needs no equipment and the substitute needs some. Both
    records need attributes. The items are those of the substitute's first option."""
    by_id = {r["id"]: r for r in out}
    gaps = []
    for r in out:
        if r["attributes"] != "complete" or r["equipment"]:
            continue
        for sub in r["substitutes"]:
            s = by_id[sub]
            if s["attributes"] == "complete" and s["equipment"]:
                gaps.append((r["id"], sub, sorted({need["item"] for need in s["equipment"][0]})))
    return gaps


def write(paths: Paths, out: list, text: str) -> None:
    paths.out.mkdir(parents=True, exist_ok=True)
    doc = {
        "about": "One record per exercise across the three sources. Made by scripts/build_silver.py; "
                 "do not edit. Rules: data/silver/SILVER.md. Format: schema/silver_exercise.schema.json.",
        "exercise_count": len(out),
        "exercises": out,
    }
    (paths.out / "exercises.json").write_text(json.dumps(doc, indent=1, ensure_ascii=False) + "\n")
    (paths.out / "report.txt").write_text(text)


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--root", type=Path, default=ROOT, help="project root with data/ (default: this project)")
    parser.add_argument("--out", type=Path, help="output directory (default: <root>/data/silver)")
    args = parser.parse_args(argv)
    paths = Paths(args.root, args.out)
    try:
        out, text = build(paths)
    except BuildError as error:
        print(error, file=sys.stderr)
        return 1
    write(paths, out, text)
    print(f"wrote {paths.out / 'exercises.json'} ({len(out)} exercises) and {paths.out / 'report.txt'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
