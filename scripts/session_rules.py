"""Shared rules for session plans: loading the silver data, the equipment profile, the availability rule,
a small JSON Schema checker and the time model.

scripts/validate_session.py and scripts/silver_available.py import this module. The rules are written down in
data/silver/SILVER.md, part "Blocks, plans and the checker". Standard library only.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SILVER = ROOT / "data" / "silver"
PROFILE = ROOT / "profile" / "equipment.json"
EXAMPLE_PROFILE = ROOT / "profile" / "equipment.example.json"
PLAN_SCHEMA = ROOT / "schema" / "session_plan.schema.json"
PROFILE_SCHEMA = ROOT / "schema" / "equipment_profile.schema.json"

# A dose mode and the key of its amount, in a plan item and in an exercise's `typical`.
AMOUNT_KEY = {"reps": "reps", "hold": "hold_s", "work_time": "work_s", "distance": "distance_m", "calories": "calories"}

# The sides a plan item may name for each side_mode, the first one being the default.
SIDES_FOR = {"both": ["both"], "alternating": ["alternating"], "one_then_other": ["each"],
             "either": ["each", "alternating"]}


class InputError(Exception):
    """A file is missing or is not valid JSON, or a profile is malformed."""


def read_json(path: Path):
    try:
        return json.loads(Path(path).read_text())
    except FileNotFoundError:
        raise InputError(f"missing file {path}")
    except json.JSONDecodeError as error:
        raise InputError(f"{path} is not valid JSON: {error}")


class Data:
    """The silver data a plan is checked against."""

    def __init__(self, root: Path = ROOT):
        silver = Path(root) / "data" / "silver"
        self.vocab = read_json(silver / "vocab.json")
        self.exercises = {e["id"]: e for e in read_json(silver / "exercises.json")["exercises"]}
        self.rules = read_json(silver / "block_kinds.json")
        self.transitions = read_json(silver / "position_transitions.json")["pairs"]
        self.plan_schema = read_json(Path(root) / "schema" / "session_plan.schema.json")
        self.profile_schema = read_json(Path(root) / "schema" / "equipment_profile.schema.json")


# ---------------------------------------------------------------- profile and availability

def profile_path(option: str | None) -> tuple[Path, str | None]:
    """The profile to use and a warning when the example stands in for the owner's profile."""
    if option:
        return Path(option), None
    if PROFILE.exists():
        return PROFILE, None
    return EXAMPLE_PROFILE, (f"warning: {PROFILE.relative_to(ROOT)} does not exist; using the example profile "
                             f"{EXAMPLE_PROFILE.relative_to(ROOT)}")


def load_profile(path: Path, data: Data) -> tuple[dict, list]:
    """({item: count}, warnings). Raises InputError when the profile breaks its schema."""
    doc = read_json(path)
    problems = schema_errors(doc, data.profile_schema)
    if problems:
        raise InputError(f"the profile {path} is not valid:\n  " + "\n  ".join(f"{where_text(p)}: {m}"
                                                                              for p, m in problems))
    warnings = []
    counts = {}
    for item, entry in doc["items"].items():
        counts[item] = entry["count"]
        weights = entry.get("weights_lb")
        if weights is not None and len(weights) != entry["count"]:
            warnings.append(f"profile item {item}: weights_lb has {len(weights)} numbers but count is "
                            f"{entry['count']}; give one weight per item owned")
    return counts, warnings


def have(item: str, counts: dict, counts_as: dict) -> int:
    """How many of an exercise's item the profile gives, with the items that count as it."""
    return counts.get(item, 0) + sum(counts.get(other, 0) for other in counts_as.get(item, []))


def missing_items(option: list, counts: dict, counts_as: dict) -> list:
    """[(item, needed, have)] of one equipment option; empty when the profile allows the option."""
    return [(need["item"], need["count"], have(need["item"], counts, counts_as)) for need in option
            if have(need["item"], counts, counts_as) < need["count"]]


def counts_as_rule(rules: dict) -> dict:
    return {k: v for k, v in rules["equipment_counts_as"].items() if k != "about"}


def first_allowed_option(exercise: dict, counts: dict, counts_as: dict):
    """(available, option index). The index is None for an exercise that needs no equipment."""
    if not exercise["equipment"]:
        return True, None
    for n, option in enumerate(exercise["equipment"]):
        if not missing_items(option, counts, counts_as):
            return True, n
    return False, None


def describe_option(option: list) -> str:
    return " + ".join(f"{need['count']} {need['item']}" if need["count"] > 1 else need["item"] for need in option)


# ---------------------------------------------------------------- a small JSON Schema checker

def schema_errors(value, schema: dict, root: dict | None = None, path=()) -> list:
    """[(path, message)] for the subset of JSON Schema 2020-12 that the project's plan and profile schemas use:
    type, enum, const, required, properties (also false), additionalProperties, propertyNames, items, minItems,
    maxItems, minimum, exclusiveMinimum, minLength, pattern, uniqueItems, local $ref, allOf and if/then/else."""
    root = root or schema
    if schema is True:
        return []
    if schema is False:
        return [(path, "this field is not allowed here")]
    if "$ref" in schema:
        target = root
        for part in schema["$ref"].lstrip("#/").split("/"):
            target = target[part]
        errors = schema_errors(value, target, root, path)
        if errors:
            return errors
    errors = []
    kind = schema.get("type")
    if kind and not _is_type(value, kind):
        return [(path, f"must be {_type_words(kind)}, not {json.dumps(value)[:40]}")]
    if "const" in schema and value != schema["const"]:
        return [(path, f"must be {json.dumps(schema['const'])}")]
    if "enum" in schema and value not in schema["enum"]:
        return [(path, f"{json.dumps(value)} is not one of: {', '.join(map(str, schema['enum']))}")]
    if isinstance(value, dict):
        for key in schema.get("required", []):
            if key not in value:
                errors.append((path, f"the field {key!r} is missing"))
        props = schema.get("properties", {})
        for key, item in value.items():
            if key in props:
                sub = props[key]
                if sub is False:
                    errors.append((path + (key,), "this field is not allowed here"))
                else:
                    errors += schema_errors(item, sub, root, path + (key,))
            elif schema.get("additionalProperties") is False:
                allowed = ", ".join(props) or "none"
                errors.append((path + (key,), f"unknown field {key!r} (allowed fields: {allowed})"))
            elif isinstance(schema.get("additionalProperties"), dict):
                errors += schema_errors(item, schema["additionalProperties"], root, path + (key,))
            if "propertyNames" in schema:
                errors += [(path + (key,), m) for _, m in schema_errors(key, schema["propertyNames"], root, path)]
    if isinstance(value, list):
        if len(value) < schema.get("minItems", 0):
            errors.append((path, f"needs at least {schema['minItems']} entries"))
        if "maxItems" in schema and len(value) > schema["maxItems"]:
            errors.append((path, f"has at most {schema['maxItems']} entries"))
        if schema.get("uniqueItems") and len({json.dumps(v, sort_keys=True) for v in value}) < len(value):
            errors.append((path, "has the same entry twice"))
        if isinstance(schema.get("items"), dict):
            for n, item in enumerate(value):
                errors += schema_errors(item, schema["items"], root, path + (n,))
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        if "minimum" in schema and value < schema["minimum"]:
            errors.append((path, f"must be at least {schema['minimum']}"))
        if "exclusiveMinimum" in schema and value <= schema["exclusiveMinimum"]:
            errors.append((path, f"must be more than {schema['exclusiveMinimum']}"))
    if isinstance(value, str):
        if len(value) < schema.get("minLength", 0):
            errors.append((path, "must not be empty"))
        if "pattern" in schema and not re.search(schema["pattern"], value):
            errors.append((path, f"{value!r} is not a valid id (lower-case words joined by '-')"))
    for sub in schema.get("allOf", []):
        errors += schema_errors(value, sub, root, path)
    if "if" in schema:
        if not schema_errors(value, schema["if"], root, path):
            if "then" in schema:
                errors += schema_errors(value, schema["then"], root, path)
        elif "else" in schema:
            errors += schema_errors(value, schema["else"], root, path)
    # Report each problem once (a $ref and an allOf may reach the same rule).
    unique = []
    for e in errors:
        if e not in unique:
            unique.append(e)
    return unique


def _is_type(value, kind) -> bool:
    kinds = kind if isinstance(kind, list) else [kind]
    for k in kinds:
        if k == "object" and isinstance(value, dict) or k == "array" and isinstance(value, list) \
                or k == "string" and isinstance(value, str) or k == "boolean" and isinstance(value, bool) \
                or k == "null" and value is None \
                or k == "integer" and isinstance(value, int) and not isinstance(value, bool) \
                or k == "number" and isinstance(value, (int, float)) and not isinstance(value, bool):
            return True
    return False


def _type_words(kind) -> str:
    words = {"object": "an object", "array": "a list", "string": "text", "boolean": "true or false",
             "integer": "a whole number", "number": "a number", "null": "null"}
    kinds = kind if isinstance(kind, list) else [kind]
    return " or ".join(words[k] for k in kinds)


WHERE_WORDS = {"blocks": "block", "items": "item", "rep_scheme": "rep_scheme entry", "segments": "segment",
               "cadence_rpm": "cadence_rpm entry", "resistance": "resistance entry"}


def where_text(path) -> str:
    """A JSON path in plain words: ("blocks", 1, "items", 2, "reps") -> "block 2, item 3, field reps"."""
    words = []
    i = 0
    path = list(path)
    while i < len(path):
        part = path[i]
        nxt = path[i + 1] if i + 1 < len(path) else None
        if part in WHERE_WORDS and isinstance(nxt, int):
            words.append(f"{WHERE_WORDS[part]} {nxt + 1}")
            i += 2
            continue
        words.append(f"field {part}")
        i += 1
    return ", ".join(words) or "the plan"


# ---------------------------------------------------------------- the time model

def sides_of(item: dict, exercise: dict) -> str:
    return item.get("sides") or SIDES_FOR[exercise["side_mode"]][0]


def option_items(item: dict, exercise: dict, counts: dict, counts_as: dict) -> tuple:
    """(option index or None, the equipment option the item uses as a list). The plan's equipment_option wins;
    else the first option the profile allows; else the first option."""
    options = exercise["equipment"]
    if not options:
        return None, []
    index = item.get("equipment_option")
    if index is None or index >= len(options):
        ok, index = first_allowed_option(exercise, counts, counts_as)
        if not ok:
            index = 0
    return index, options[index]


def distance_pace(exercise: dict, option: list, timing: dict) -> float:
    table = timing["distance_s_per_m"]
    if exercise["id"] in table["by_id"]:
        return table["by_id"][exercise["id"]]
    names = [need["item"] for need in option]
    for item, pace in table["by_item"].items():
        if item in names:
            return pace
    if exercise["patterns"] and exercise["patterns"][0] in table["by_pattern"]:
        return table["by_pattern"][exercise["patterns"][0]]
    return table["default"]


def calorie_pace(option: list, timing: dict) -> float:
    names = [need["item"] for need in option]
    for item, pace in timing["calorie_s"]["by_item"].items():
        if item in names:
            return pace
    return timing["calorie_s"]["default"]


def amount_seconds(mode: str, amount, sides: str, exercise: dict, option: list, timing: dict) -> float:
    """Seconds of work for one go of one item.

    reps: reps x rep_s, doubled when the exercise has sides (reps are per side).
    hold: hold_s, doubled when the exercise has sides. work_time: work_s, doubled only when sides is each.
    distance and calories: the amount times the pace of block_kinds.json timing."""
    if mode == "reps":
        return amount * (exercise["rep_s"] or 0) * (1 if sides == "both" else 2)
    if mode == "hold":
        return amount * (1 if sides == "both" else 2)
    if mode == "work_time":
        return amount * (2 if sides == "each" else 1)
    if mode == "distance":
        return amount * distance_pace(exercise, option, timing)
    if mode == "calories":
        return amount * calorie_pace(option, timing)
    raise ValueError(mode)


def item_seconds(item: dict, exercise: dict, option: list, timing: dict, reps=None, work_s=None) -> float:
    """Seconds of one go of a plan item. reps and work_s stand in for the amount of a bare item (a rep scheme,
    intervals)."""
    sides = sides_of(item, exercise)
    mode = item["mode"]
    if reps is not None:
        return amount_seconds("reps", reps, sides, exercise, option, timing)
    if work_s is not None:
        return float(work_s)
    return amount_seconds(mode, item[AMOUNT_KEY[mode]], sides, exercise, option, timing)


def setup_seconds(entries: list) -> int:
    """Each different equipment setup's setup_s, once per block. entries: [(exercise, option list)]. Items with
    the same set of equipment items share one setup: the longest setup_s of them counts."""
    groups = {}
    for exercise, option in entries:
        if not option:
            continue
        key = tuple(sorted((need["item"], need["count"]) for need in option))
        groups[key] = max(groups.get(key, 0), exercise["setup_s"])
    return sum(groups.values())


# ---------------------------------------------------------------- ride blocks

RIDE_KEYS = ("type", "position", "cadence_rpm", "resistance", "effort")


def ride_exercise_id(block: dict, rules: dict) -> str:
    """The bike exercise of a ride block: its exercise_id, or the default of block_kinds.json."""
    return block.get("exercise_id") or rules["kinds"]["ride"]["fields"]["exercise_id"]["default"]


def block_items(block: dict, rules: dict) -> list:
    """The items of a block. A ride block has no items; it counts as one work_time item of its bike exercise, so
    the rules for areas, equipment, history and "same exercise" treat a ride as work on that exercise."""
    if block.get("kind") == "ride":
        return [{"exercise_id": ride_exercise_id(block, rules), "mode": "work_time"}]
    return block.get("items", [])


def ride_object(segment: dict) -> dict:
    """The ride targets of a segment or an item's ride: type, position, cadence_rpm, resistance (when given) and
    effort, in that order."""
    return {k: segment[k] for k in RIDE_KEYS if k in segment}


def ride_segments(block: dict) -> list:
    """The segments of a ride block in the order they are ridden, a repeat group written out repeat times.
    [(segment, label, round)]: label names the written segment ("3", or "4.2" for the second segment of the repeat
    group that is entry 4); round is the round of a repeat group from 1, else None."""
    out = []
    for n, entry in enumerate(block["segments"], start=1):
        if "repeat" in entry:
            for r in range(1, entry["repeat"] + 1):
                for m, seg in enumerate(entry["segments"], start=1):
                    out.append((seg, f"{n}.{m}", r))
        else:
            out.append((entry, str(n), None))
    return out


def ride_style(block: dict, rules: dict) -> dict:
    """What kind of class a ride block is, for the history: {seconds (the segments alone), hard_s (at the efforts of
    warnings.hard_efforts), style}. style: "easy spin" (no work above easy outside the warm up and cool down),
    "mostly climbs" (climbs fill at least half of the rest), "climbs and intervals", "intervals" (4 or more changes
    from a hard effort to an easier one, or sprints), or "steady"."""
    hard = set(rules["kinds"]["ride"]["warnings"]["hard_efforts"])
    flat = [seg for seg, _, _ in ride_segments(block)]
    seconds = sum(seg["seconds"] for seg in flat)
    hard_s = sum(seg["seconds"] for seg in flat if seg["effort"] in hard)
    main = [seg for seg in flat if seg["type"] not in ("warm_up", "cool_down")] or flat
    main_s = sum(seg["seconds"] for seg in main) or 1
    climb = sum(seg["seconds"] for seg in main if seg["type"] == "climb") / main_s
    drops = sum(1 for a, b in zip(main, main[1:]) if a["effort"] in hard and b["effort"] not in hard)
    intervals = drops >= 4 or any(seg["type"] == "sprint" for seg in main)
    if all(seg["effort"] == "easy" for seg in main):
        style = "easy spin"
    elif climb >= 0.5:
        style = "mostly climbs"
    elif intervals and climb >= 0.25:
        style = "climbs and intervals"
    elif intervals:
        style = "intervals"
    else:
        style = "steady"
    return {"seconds": seconds, "hard_s": hard_s, "style": style}


def block_timing(block: dict, exercises: dict, counts: dict, rules: dict, transitions: dict) -> dict:
    """{seconds, work: [working seconds of each item over the whole block], notes: [...]}. Every exercise id of
    the block must exist. The model is described in data/silver/SILVER.md."""
    timing = rules["timing"]
    change = timing["change_s"]
    counts_as = counts_as_rule(rules)
    if block["kind"] == "ride":
        # The segments follow each other with no gap; one setup to get on the bike.
        exercise = exercises[ride_exercise_id(block, rules)]
        setup = setup_seconds([(exercise, option_items({}, exercise, counts, counts_as)[1])])
        ridden = sum(seg["seconds"] for seg, _, _ in ride_segments(block))
        return {"seconds": ridden + setup, "work": [float(ridden)], "setup_s": setup, "notes": {}}
    items = block["items"]
    exs = [exercises[i["exercise_id"]] for i in items]
    options = [option_items(i, e, counts, counts_as)[1] for i, e in zip(items, exs)]
    setup = setup_seconds(list(zip(exs, options)))
    kind = block["kind"]
    notes = {}

    def one(n, **kw):
        return item_seconds(items[n], exs[n], options[n], timing, **kw)

    n_items = len(items)
    if kind == "flow":
        work = [one(n) for n in range(n_items)]
        moves = sum(transitions[exs[n - 1]["end_position"]][exs[n]["position"]]["seconds"]
                    for n in range(1, n_items))
        notes["transitions_s"] = moves
        seconds = sum(work) + moves + setup
    elif kind in ("warm_up", "circuit", "strength_sets", "hold_sequence", "cool_down"):
        rounds = block.get("rounds", block.get("sets", 1))
        rest_items = block.get("rest_between_items_s", 0)
        rest_rounds = block.get("rest_between_rounds_s", block.get("rest_s", 0))
        per_round = [one(n) for n in range(n_items)]
        round_s = sum(per_round) + (n_items - 1) * max(rest_items, change)
        seconds = rounds * round_s + (rounds - 1) * max(rest_rounds, change) + setup
        work = [w * rounds for w in per_round]
    elif kind == "conditioning":
        fmt = block["format"]
        if fmt == "amrap":
            per_round = [one(n) for n in range(n_items)]
            round_s = sum(per_round) + n_items * change
            seconds = block["duration_s"]
            notes["round_s"] = round_s
            usable = max(seconds - setup, 0)
            work = [w * usable / round_s if round_s else 0 for w in per_round]
        elif fmt == "for_time":
            scheme = block.get("rep_scheme")
            rounds = len(scheme) if scheme else block["rounds"]
            work = [0.0] * n_items
            total = setup
            for r in range(rounds):
                round_work = [one(n, reps=scheme[r]) if scheme else one(n) for n in range(n_items)]
                work = [a + b for a, b in zip(work, round_work)]
                total += sum(round_work) + (n_items - 1) * change
            total += (rounds - 1) * change
            notes["estimate_s"] = total
            cap = block.get("time_cap_s")
            seconds = min(total, cap) if cap else total
            if cap and total > cap:
                work = [w * cap / total for w in work]
        elif fmt == "emom":
            per = [one(n) for n in range(n_items)]
            intervals = block["duration_s"] // block["interval_s"]
            if block.get("alternate"):
                work = [per[n] * len(range(n, intervals, n_items)) for n in range(n_items)]
                notes["interval_work_s"] = max(per)
            else:
                work = [w * intervals for w in per]
                notes["interval_work_s"] = sum(per) + (n_items - 1) * change
            seconds = block["duration_s"]
        elif fmt == "intervals":
            work = [float(block["work_s"] * block["rounds"]) for _ in items]
            seconds = block["rounds"] * n_items * (block["work_s"] + block["rest_s"])
        else:
            raise ValueError(fmt)
    else:
        raise ValueError(kind)
    return {"seconds": int(round(seconds)), "work": work, "setup_s": setup, "notes": notes}
