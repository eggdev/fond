"""Check a session plan written by the planning program (the coach).

    python3 -I scripts/validate_session.py PLAN.json [--profile PATH] [--json]

The plan format is schema/session_plan.schema.json. The checker reads data/silver/exercises.json,
data/silver/block_kinds.json (the rules of each kind of block), data/silver/position_transitions.json and the
owner's equipment profile (default profile/equipment.json, else the example profile with a warning).

It prints errors (the plan is rejected), warnings (the coach should look) and a summary: the length of each block
and of the session, the working time per body area and region, the equipment used, the counts by intensity and the
exercises without an animation. Every message names the block, the item and the rule, and says what would fix it
where it can. --json prints the same as one JSON object.

Exit code: 0 when the plan has no errors, 1 when it has errors, 2 when a file is missing or the profile is not
valid. Standard library only; the same input gives the same output. The rules are in data/silver/SILVER.md, part
"Blocks, plans and the checker".
"""
import argparse
import difflib
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from session_rules import (AMOUNT_KEY, SIDES_FOR, Data, InputError, block_items, block_timing,  # noqa: E402
                           counts_as_rule, describe_option, first_allowed_option, load_profile, missing_items,
                           option_items, profile_path, read_json, ride_exercise_id, ride_segments, schema_errors,
                           sides_of, where_text)


class Report:
    def __init__(self):
        self.errors = []
        self.warnings = []

    def add(self, level, rule, message, fix=None, block=None, item=None, exercise_id=None):
        entry = {"rule": rule, "block": block, "item": item, "exercise_id": exercise_id, "message": message}
        if fix:
            entry["fix"] = fix
        (self.errors if level == "error" else self.warnings).append(entry)


def block_name(plan: dict, b: int) -> str:
    try:
        block = plan["blocks"][b]
        kind, title = block.get("kind", "no kind"), block.get("title")
    except (KeyError, IndexError, TypeError, AttributeError):
        return f"block {b + 1}"
    title = f" \"{title}\"" if title else ""
    return f"block {b + 1} ({kind}{title})"


def place(plan, b, i=None, exercise_id=None) -> str:
    text = block_name(plan, b)
    if i is not None:
        text += f", item {i + 1}" + (f" ({exercise_id})" if exercise_id else "")
    return text


def format_entry(entry: dict, plan: dict) -> str:
    where = "session"
    if entry["block"] is not None:
        where = place(plan, entry["block"] - 1, None if entry["item"] is None else entry["item"] - 1,
                      entry["exercise_id"])
    text = f"{where}: [{entry['rule']}] {entry['message']}"
    if entry.get("fix"):
        text += f" Fix: {entry['fix']}"
    return text


SEGMENT_NAMES = {
    ("warm_up", "seated"): "Warm up spin", ("warm_up", "standing"): "Warm up, standing",
    ("flat", "seated"): "Flat road", ("flat", "standing"): "Standing run",
    ("climb", "seated"): "Seated climb", ("climb", "standing"): "Standing climb",
    ("sprint", "seated"): "Sprint", ("sprint", "standing"): "Standing sprint",
    ("recovery", "seated"): "Recovery", ("recovery", "standing"): "Recovery, standing",
    ("cool_down", "seated"): "Cool down spin", ("cool_down", "standing"): "Cool down, standing",
}


def default_segment_name(seg: dict) -> str:
    """The name a ride segment shows when the plan gives none, from its type and position."""
    return SEGMENT_NAMES[(seg["type"], seg["position"])]


def in_range(value, bounds) -> bool:
    return bounds[0] <= value <= bounds[1]


def minutes(seconds) -> str:
    return f"{seconds // 60}:{seconds % 60:02d}"


class Checker:
    def __init__(self, data: Data, counts: dict):
        self.data = data
        self.counts = counts
        self.rules = data.rules
        self.kinds = data.rules["kinds"]
        self.counts_as = counts_as_rule(data.rules)
        self.r = Report()

    # ------------------------------------------------------------ helpers

    def available(self, exercise) -> bool:
        return first_allowed_option(exercise, self.counts, self.counts_as)[0]

    def alternatives(self, exercise: dict, kind: str) -> list:
        """The exercise's substitutes that fit the block kind and that the profile allows."""
        out = []
        for sid in exercise["substitutes"]:
            sub = self.data.exercises.get(sid)
            if sub and kind in sub["fits"] and self.available(sub):
                out.append(sid)
        return out

    def same_pattern(self, exercise: dict, kind: str, limit=3) -> list:
        """Other available exercises with the same main pattern that fit the block kind, most used first."""
        def uses(e):
            u = e["usage"]
            return (u.get("sugarwod-catalyst", {}).get("use_count", 0) + u.get("mobility-bundle", {}).get("uses", 0)
                    + u.get("playlist", {}).get("segments", 0))
        pattern = exercise["patterns"][0] if exercise["patterns"] else None
        found = [e for e in self.data.exercises.values()
                 if e["id"] != exercise["id"] and kind in e["fits"] and pattern in e["patterns"][:1]
                 and self.available(e)]
        found.sort(key=lambda e: (-uses(e), e["id"]))
        return [e["id"] for e in found[:limit]]

    def names(self) -> dict:
        """{slug of a display name or alias: [ids]}, to find the id the coach meant."""
        if not hasattr(self, "_names"):
            self._names = defaultdict(list)
            for e in self.data.exercises.values():
                for name in [e["name"]] + e["aliases"]:
                    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
                    if e["id"] not in self._names[slug]:
                        self._names[slug].append(e["id"])
        return self._names

    def suggest(self, exercise: dict, kind: str) -> str:
        options = self.alternatives(exercise, kind)
        if options:
            return "use one of its substitutes that fit " + kind + " and are available: " + ", ".join(options) + "."
        options = self.same_pattern(exercise, kind)
        if options:
            return (f"none of its substitutes fits {kind} and is available; exercises with the same main pattern "
                    f"({exercise['patterns'][0]}) that do: " + ", ".join(options) + ".")
        return "choose another exercise whose fits lists " + kind + "."

    # ------------------------------------------------------------ the plan

    def check(self, plan: dict) -> dict:
        problems = schema_errors(plan, self.data.plan_schema)
        if problems:
            for path, message in problems:
                b = path[1] + 1 if len(path) > 1 and path[0] == "blocks" else None
                i = path[3] + 1 if len(path) > 3 and path[2] == "items" else None
                self.r.add("error", "schema", f"{where_text(path)}: {message}.", block=b, item=i,
                           fix="follow schema/session_plan.schema.json.")
            return self.result(plan, None)

        self.check_session_shape(plan)
        self.check_rest_after(plan)
        known = True
        for b, block in enumerate(plan["blocks"]):
            known &= self.check_block_items(plan, b, block)
        timings = None
        if known:
            timings = []
            for b, block in enumerate(plan["blocks"]):
                t = block_timing(block, self.data.exercises, self.counts, self.rules, self.data.transitions)
                t["rest_after_s"] = block.get("rest_after_s", 0) if b < len(plan["blocks"]) - 1 else 0
                timings.append(t)
                self.check_block_rules(plan, b, block, t)
            self.check_session_time(plan, timings)
            self.check_balance(plan, timings)
            self.check_exercise_notes(plan)
        return self.result(plan, timings)

    def check_session_shape(self, plan):
        s = self.rules["session"]
        blocks = plan["blocks"]
        if blocks[0]["kind"] not in s["first"]:
            stands_in = self.ride_stands_in(blocks[0], s["ride_opens"], opens=True)
            if stands_in is not True:
                self.r.add("error", "session order", f"the first block is a {blocks[0]['kind']}; it must be a "
                           f"{' or '.join(s['first'])}" + (f", or a ride that opens with warm up ({stands_in})."
                                                          if blocks[0]["kind"] == "ride" else "."),
                           fix="start the session with a warm_up block" + (
                               f", or start the ride with {s['ride_opens']['type']} segments of at least "
                               f"{s['ride_opens']['min_s']} s in all at effort {s['ride_opens']['effort']}."
                               if blocks[0]["kind"] == "ride" else "."), block=1)
        if blocks[-1]["kind"] not in s["last"]:
            stands_in = self.ride_stands_in(blocks[-1], s["ride_closes"], opens=False)
            if stands_in is not True:
                self.r.add("error", "session order", f"the last block is a {blocks[-1]['kind']}; it must be a "
                           f"{' or '.join(s['last'])}" + (f", or a ride that closes with a cool down ({stands_in})."
                                                         if blocks[-1]["kind"] == "ride" else "."),
                           fix="end the session with a cool_down block" + (
                               f", or end the ride with {s['ride_closes']['type']} segments of at least "
                               f"{s['ride_closes']['min_s']} s in all at effort {s['ride_closes']['effort']}."
                               if blocks[-1]["kind"] == "ride" else "."), block=len(blocks))
        for n, block in enumerate(blocks[1:-1], start=2):
            if block["kind"] not in s["main"]:
                self.r.add("error", "session order", f"a {block['kind']} block may only stand "
                           f"{'first' if block['kind'] in s['first'] else 'last'}; between the warm up and the "
                           f"cool down only {', '.join(s['main'])} are allowed.",
                           fix=f"remove this block or change its kind to one of {', '.join(s['main'])}.", block=n)
        low, high = s["main_blocks"]
        main = [block for block in blocks if block["kind"] in s["main"]]
        if not low <= len(main) <= high:
            self.r.add("error", "session order", f"the session has {len(main)} main blocks; it needs "
                       f"{low} to {high}.", fix="add or merge main blocks.")

    @staticmethod
    def ride_stands_in(block, rule, opens):
        """True when a ride block may stand first (opens) or last in place of a warm_up or cool_down: its first (or
        last) segments are segments of rule type, together at least rule min_s seconds, at rule effort. Else the
        reason in words, or None for a block that is not a ride."""
        if block["kind"] != "ride":
            return None
        flat = [seg for seg, _, _ in ride_segments(block)]
        run = []
        for seg in (flat if opens else reversed(flat)):
            if seg["type"] != rule["type"]:
                break
            run.append(seg)
        seconds = sum(seg["seconds"] for seg in run)
        if seconds < rule["min_s"]:
            where = "first" if opens else "last"
            return f"its {where} {rule['type']} segments last {seconds} s in all; at least {rule['min_s']} s are needed"
        if any(seg["effort"] != rule["effort"] for seg in run):
            return f"its {rule['type']} segments must all be at effort {rule['effort']}"
        return True

    def check_block_items(self, plan, b, block) -> bool:
        """Checks of each item that do not need the time model. False when an exercise id is unknown."""
        kind = block["kind"]
        rule = self.kinds[kind]
        if kind == "ride":
            return self.check_ride_exercise(block, b)
        fmt = rule.get("formats", {}).get(block.get("format"), {})
        modes = fmt.get("modes", rule.get("modes", []))
        all_known = True
        for i, item in enumerate(block["items"]):
            eid = item["exercise_id"]
            exercise = self.data.exercises.get(eid)
            at = {"block": b + 1, "item": i + 1, "exercise_id": eid}
            if exercise is None:
                close = self.names().get(eid, [])
                close += [c for c in difflib.get_close_matches(eid, list(self.data.exercises), n=3, cutoff=0.6)
                          if c not in close]
                close = close[:3]
                self.r.add("error", "unknown exercise", f"there is no exercise with the id {eid!r} in "
                           "data/silver/exercises.json.",
                           fix=("did you mean " + ", ".join(close) + "?") if close else "use an id from "
                           "data/silver/exercises.json.", **at)
                all_known = False
                continue
            if kind not in exercise["fits"]:
                self.r.add("error", "fits", f"{exercise['name']} does not fit a {kind} block (its fits: "
                           f"{', '.join(exercise['fits']) or 'none'}).", fix=self.suggest(exercise, kind), **at)
            self.check_equipment(item, exercise, kind, at)
            mode = item["mode"]
            if mode not in modes:
                self.r.add("error", "mode", f"mode {mode} is not allowed in a {kind}"
                           f"{' ' + block['format'] if fmt else ''} block (allowed: {', '.join(modes)}).",
                           fix=self.mode_fix(exercise, modes), **at)
            elif mode not in exercise["dose_modes"]:
                self.r.add("error", "mode", f"{exercise['name']} cannot be done with mode {mode} (its modes: "
                           f"{', '.join(exercise['dose_modes'])}).", fix=self.mode_fix(exercise, modes), **at)
            sides = item.get("sides")
            if sides and sides not in SIDES_FOR[exercise["side_mode"]]:
                self.r.add("error", "sides", f"sides {sides} does not suit an exercise with side_mode "
                           f"{exercise['side_mode']}.", fix=f"use sides {' or '.join(SIDES_FOR[exercise['side_mode']])}"
                           " or leave sides out.", **at)
            self.check_amount(item, exercise, block, rule, at)
            if "ride" in item:
                self.check_item_ride(item, block, at)
        return all_known

    def mode_fix(self, exercise, modes) -> str:
        both = [m for m in exercise["dose_modes"] if m in modes]
        if both:
            return f"use mode {' or '.join(both)}, with its amount field ({', '.join(AMOUNT_KEY[m] for m in both)})."
        return "this exercise has no mode this block allows; choose another exercise."

    def check_equipment(self, item, exercise, kind, at):
        options = exercise["equipment"]
        index = item.get("equipment_option")
        if index is not None and index >= len(options):
            self.r.add("error", "equipment option", f"equipment_option {index} does not exist; "
                       f"{exercise['name']} has {len(options)} equipment option(s).",
                       fix="leave equipment_option out, or use an index from 0 to "
                       f"{len(options) - 1}." if options else "leave equipment_option out.", **at)
            return
        if not options:
            return
        if index is not None:
            missing = missing_items(options[index], self.counts, self.counts_as)
            if missing:
                ok, other = first_allowed_option(exercise, self.counts, self.counts_as)
                fix = f"use equipment_option {other} ({describe_option(options[other])})." if ok else \
                    self.suggest(exercise, kind)
                self.r.add("error", "equipment", f"equipment option {index} ({describe_option(options[index])}) "
                           f"is not in the profile ({self.missing_text(missing)}).", fix=fix, **at)
            return
        if not self.available(exercise):
            needs = "; or ".join(f"{describe_option(o)} ({self.missing_text(missing_items(o, self.counts, self.counts_as))})"
                                 for o in options)
            self.r.add("error", "equipment", f"{exercise['name']} is not available with this profile: it needs "
                       f"{needs}.", fix=self.suggest(exercise, kind), **at)

    @staticmethod
    def missing_text(missing) -> str:
        return "the profile has " + ", ".join(f"{got} of {need} {item}" for item, need, got in missing)

    def check_amount(self, item, exercise, block, rule, at):
        mode = item["mode"]
        key = AMOUNT_KEY[mode]
        if key not in item:
            return  # a bare item: the block gives the amount
        amount = item[key]
        limits = dict(self.rules["amount_limits"])
        limits.update(rule.get("item_amount_limits", {}))
        bounds = limits[key]
        if not in_range(amount, bounds):
            self.r.add("error", "amount", f"{key} {amount} is outside {bounds[0]} to {bounds[1]} for a "
                       f"{block['kind']} block.", fix=f"use a {key} from {bounds[0]} to {bounds[1]}.", **at)
            return
        typical = exercise["typical"].get(key)
        if not typical or mode not in exercise["dose_modes"]:
            return
        compare = amount
        if mode == "work_time" and sides_of(item, exercise) == "each" and exercise["side_mode"] != "one_then_other":
            compare = amount * 2  # typical work_s is shared by both sides for these side modes
        factor = self.rules["warnings"]["typical_factor"]
        if compare > typical[1] * factor or compare < typical[0] / factor:
            self.r.add("warning", "typical amount", f"{key} {amount} is far from the usual {typical[0]} to "
                       f"{typical[1]} for {exercise['name']}.", fix="check the amount, or say why in the plan's notes.",
                       **at)

    # ------------------------------------------------------------ rules of each block

    def check_block_rules(self, plan, b, block, timing):
        kind = block["kind"]
        rule = self.kinds[kind]
        at = {"block": b + 1}
        if kind == "ride":
            self.check_ride(plan, b, block)
            self.check_block_time(kind, rule, timing, at)
            return
        items = block["items"]
        exs = [self.data.exercises[i["exercise_id"]] for i in items]
        fmt_rule = rule.get("formats", {}).get(block.get("format"))
        low, high = rule["items"]
        if not low <= len(items) <= high:
            self.r.add("error", "structure", f"a {kind} block has {low} to {high} items; this one has {len(items)}.",
                       fix=f"use {low} to {high} items.", **at)
        for name, field in (fmt_rule or rule).get("fields", {}).items():
            if name in block and "range" in field:
                values = block[name] if isinstance(block[name], list) else [block[name]]
                for v in values:
                    if not in_range(v, field["range"]):
                        self.r.add("error", "structure", f"{name} {v} is outside {field['range'][0]} to "
                                   f"{field['range'][1]}.", fix=f"use {name} from {field['range'][0]} to "
                                   f"{field['range'][1]}.", **at)
                if "length" in field and not in_range(len(block[name]), field["length"]):
                    self.r.add("error", "structure", f"{name} has {len(block[name])} numbers; it needs "
                               f"{field['length'][0]} to {field['length'][1]}.", **at)

        self.check_repeats(block, rule, exs, b)
        if rule.get("no_equipment"):
            for i, (item, e) in enumerate(zip(items, exs)):
                _, option = option_items(item, e, self.counts, self.counts_as)
                if option:
                    self.r.add("error", "flow equipment", f"a flow uses no equipment; {e['name']} uses "
                               f"{describe_option(option)}.", fix=self.suggest(e, kind), block=b + 1, item=i + 1,
                               exercise_id=e["id"])
        if rule.get("position_chain"):
            self.check_positions(block, exs, b)
        if "max_equipment_items" in rule:
            self.check_circuit_equipment(block, exs, rule, b)
        if kind == "circuit":
            self.check_intense_run(exs, b)
            self.check_same_area_in_a_row(exs, b)
        if kind == "conditioning":
            self.check_conditioning(block, timing, at)
        self.check_block_time(kind, rule, timing, at)

    def check_block_time(self, kind, rule, timing, at):
        total_low, total_high = rule["total_s"]
        seconds = timing["seconds"]
        if not total_low <= seconds <= total_high:
            self.r.add("error", "block time", f"the block takes about {minutes(seconds)} (minutes:seconds); a "
                       f"{kind} block takes {minutes(total_low)} to {minutes(total_high)}.",
                       fix="change the number of segments or their seconds." if kind == "ride" else
                       "change the number of items, rounds or the amounts.", **at)

    def check_repeats(self, block, rule, exs, b):
        if rule["repeat"] == "never":
            seen = {}
            for i, e in enumerate(exs):
                if e["id"] in seen:
                    self.r.add("error", "repeat", f"{e['name']} is already item {seen[e['id']] + 1} of this block; "
                               f"a {block['kind']} block uses an exercise once.",
                               fix="use another exercise, or more rounds or a larger amount.", block=b + 1,
                               item=i + 1, exercise_id=e["id"])
                seen.setdefault(e["id"], i)
        else:
            for i in range(1, len(exs)):
                if exs[i]["id"] == exs[i - 1]["id"]:
                    self.r.add("error", "repeat", f"{exs[i]['name']} comes twice in a row.",
                               fix="merge the two items into one with the sum of their amounts, or put another "
                               "exercise between them.", block=b + 1, item=i + 1, exercise_id=exs[i]["id"])

    def check_positions(self, block, exs, b):
        pairs = self.data.transitions
        for i in range(1, len(exs)):
            a, z = exs[i - 1]["end_position"], exs[i]["position"]
            change = pairs[a][z]
            if not change["natural"]:
                via = change.get("via") or []
                fix = (f"put an exercise in between that goes through {' then '.join(via)} "
                       f"({a} -> {' -> '.join(via)} -> {z}), or reorder the items." if via
                       else "reorder the items so that each one starts where the previous one ends.")
                self.r.add("error", "flow position", f"{exs[i - 1]['name']} ends in {a} and {exs[i]['name']} "
                           f"starts in {z}; that change is not natural in a flow.", fix=fix, block=b + 1,
                           item=i + 1, exercise_id=exs[i]["id"])

    def check_circuit_equipment(self, block, exs, rule, b):
        kinds_of = self.data.vocab["equipment"]
        used = []
        for item, e in zip(block["items"], exs):
            _, option = option_items(item, e, self.counts, self.counts_as)
            for need in option:
                if kinds_of[need["item"]] != "space" and need["item"] not in used:
                    used.append(need["item"])
        if len(used) > rule["max_equipment_items"]:
            self.r.add("error", "circuit equipment", f"the circuit uses {len(used)} different equipment items "
                       f"({', '.join(used)}); at most {rule['max_equipment_items']} are allowed.",
                       fix="swap exercises for ones that use the same equipment or none, or split the circuit "
                       "into two blocks.", block=b + 1)
        for i, (item, e) in enumerate(zip(block["items"], exs)):
            if e["setup_s"] > rule["max_setup_s"]:
                self.r.add("error", "circuit setup", f"{e['name']} takes {e['setup_s']} s to set up; a circuit "
                           f"allows at most {rule['max_setup_s']} s.", fix=self.suggest(e, "circuit"),
                           block=b + 1, item=i + 1, exercise_id=e["id"])

    def check_intense_run(self, exs, b):
        run = self.rules["warnings"]["intense_in_a_row"]
        streak = 0
        for i, e in enumerate(exs):
            streak = streak + 1 if e["intensity"] == 3 else 0
            if streak == run:
                self.r.add("warning", "intensity", f"{run} exercises of intensity 3 in a row (items "
                           f"{i - run + 2} to {i + 1}).", fix="put an easier exercise between them.", block=b + 1)

    def check_same_area_in_a_row(self, exs, b):
        """A warning when two items in a row of a circuit round share a primary body area."""
        for i in range(1, len(exs)):
            shared = [a for a in exs[i - 1]["targets"]["primary"] if a in exs[i]["targets"]["primary"]]
            if shared:
                self.r.add("warning", "same area in a row", f"{exs[i - 1]['name']} and {exs[i]['name']} both work "
                           f"{', '.join(shared)} as a primary area, one after the other in each round.",
                           fix="put an exercise for another area between them, or keep the order only when the "
                           "request asks for it and say so in the plan's notes.", block=b + 1, item=i + 1,
                           exercise_id=exs[i]["id"])

    def check_rest_after(self, plan):
        """rest_after_s: within the session's limits, and not on the last block."""
        low, high = self.rules["session"]["rest_after_s"]
        last = len(plan["blocks"]) - 1
        for b, block in enumerate(plan["blocks"]):
            if "rest_after_s" not in block:
                continue
            value = block["rest_after_s"]
            if b == last:
                self.r.add("error", "rest after", "the last block has rest_after_s; nothing follows it.",
                           fix="remove rest_after_s from the last block.", block=b + 1)
            elif not in_range(value, [low, high]):
                self.r.add("error", "rest after", f"rest_after_s {value} is outside {low} to {high}.",
                           fix=f"use rest_after_s from {low} to {high}.", block=b + 1)

    def check_conditioning(self, block, timing, at):
        fmt = block["format"]
        notes = timing["notes"]
        if fmt == "amrap" and notes["round_s"] > block["duration_s"]:
            self.r.add("warning", "amrap round", f"one round takes about {minutes(int(notes['round_s']))}, longer "
                       f"than the AMRAP ({minutes(block['duration_s'])}).", fix="use smaller amounts.", **at)
        if fmt == "for_time":
            if "rounds" in block and "rep_scheme" in block:
                self.r.add("error", "structure", "give rounds or rep_scheme, not both.", **at)
            cap = block.get("time_cap_s")
            if cap and notes["estimate_s"] > cap:
                self.r.add("warning", "time cap", f"the work takes about {minutes(int(notes['estimate_s']))}, "
                           f"longer than the time cap {minutes(cap)}; most people will not finish.",
                           fix="use smaller amounts or a longer cap.", **at)
        if fmt == "emom":
            interval = block["interval_s"]
            if block["duration_s"] % interval:
                self.r.add("error", "structure", f"duration_s {block['duration_s']} is not a whole number of "
                           f"intervals of {interval} s.", fix=f"use a multiple of {interval}.", **at)
            work = notes["interval_work_s"]
            if work > interval:
                self.r.add("error", "emom interval", f"the work of one interval takes about {int(work)} s, more "
                           f"than the interval ({interval} s).", fix="use smaller amounts, fewer items, a longer "
                           "interval or alternate: true.", **at)
            elif work > 0.85 * interval:
                self.r.add("warning", "emom interval", f"the work of one interval takes about {int(work)} s of "
                           f"{interval} s; little rest is left.", fix="use smaller amounts.", **at)


    # ------------------------------------------------------------ ride blocks

    def check_ride_exercise(self, block, b) -> bool:
        """The ride's bike exercise: known, one of the ride exercises, allowed by the profile."""
        rule = self.kinds["ride"]
        eid = ride_exercise_id(block, self.rules)
        at = {"block": b + 1, "exercise_id": eid}
        exercise = self.data.exercises.get(eid)
        if exercise is None or eid not in rule["exercises"]:
            self.r.add("error", "ride exercise", f"a ride block rides {', '.join(rule['exercises'])}; "
                       f"{eid!r} is not one of them.", fix=f"leave exercise_id out (default "
                       f"{ride_exercise_id({}, self.rules)}) or use one of {', '.join(rule['exercises'])}.", **at)
            return False
        self.check_equipment({}, exercise, "ride", at)
        return True

    def check_item_ride(self, item, block, at):
        """A ride object on an item outside a ride block: only for a bike exercise, and the segment rules."""
        exercises = self.kinds["ride"]["exercises"]
        if item["exercise_id"] not in exercises:
            self.r.add("error", "ride exercise", f"only an item of {', '.join(exercises)} may have a ride object.",
                       fix="remove ride from this item.", **at)
            return
        seconds = item.get("work_s") if item["mode"] == "work_time" else None
        if block["kind"] == "conditioning" and block.get("format") == "intervals":
            seconds = block["work_s"]
        name = "the ride object"
        for level, rule, message, fix in self.segment_problems(item["ride"], seconds):
            self.r.add(level, rule, f"{name}: {message}", fix=fix, **at)

    def segment_problems(self, seg, seconds):
        """[(level, rule, message, fix)] for one segment's own targets (or an item's ride with its seconds, when
        known): the errors and warnings of block_kinds.json kinds.ride.segment and kinds.ride.warnings."""
        rule = self.kinds["ride"]
        lim, warn = rule["segment"], rule["warnings"]
        out = []
        kind, position, effort = seg["type"], seg["position"], seg["effort"]
        cad = seg["cadence_rpm"]
        res = seg.get("resistance")
        for field, pair, bounds, spread in (("cadence_rpm", cad, lim["cadence_rpm"], lim["max_cadence_spread"]),
                                            ("resistance", res, lim["resistance"], lim["max_resistance_spread"])):
            if pair is None:
                continue
            low, high = pair
            if low > high:
                out.append(("error", "ride targets", f"{field} [{low}, {high}]: the low end is above the high end.",
                            f"write {field} as [low, high]."))
            elif not (in_range(low, bounds) and in_range(high, bounds)):
                out.append(("error", "ride targets", f"{field} [{low}, {high}] is outside {bounds[0]} to {bounds[1]}.",
                            f"use {field} from {bounds[0]} to {bounds[1]}."))
            elif high - low > spread:
                out.append(("error", "ride targets", f"{field} [{low}, {high}] is {high - low} wide; at most {spread} "
                            "is a target the rider can hold.", f"narrow {field} to at most {spread}."))
        if position == "standing" and cad[1] > lim["standing_max_cadence"]:
            out.append(("error", "ride targets", f"standing at up to {cad[1]} rpm; out of the saddle the cadence "
                        f"stays at most {lim['standing_max_cadence']} rpm.",
                        f"lower the cadence, or ride this part seated."))
        if seconds is not None:
            if not in_range(seconds, lim["seconds"]):
                out.append(("error", "ride segment length", f"{seconds} s is outside {lim['seconds'][0]} to "
                            f"{lim['seconds'][1]} s.", f"use {lim['seconds'][0]} to {lim['seconds'][1]} s, or split "
                            "the segment."))
            longest = [(f"a {kind}", lim["max_seconds_by_type"].get(kind)),
                       (f"effort {effort}", lim["max_seconds_by_effort"].get(effort))]
            for what, top in longest:
                if top is not None and seconds > top:
                    out.append(("error", "ride segment length", f"{what} of {seconds} s; at most {top} s can be "
                                "held at that effort.", f"shorten it to at most {top} s, or use a repeat group of "
                                "shorter efforts with recovery between them."))
        allowed = lim["efforts_by_type"].get(kind)
        if allowed and effort not in allowed:
            out.append(("error", "ride effort", f"a {kind} segment at effort {effort}; a {kind} is "
                        f"{' or '.join(allowed)}.", f"use effort {' or '.join(allowed)}, or change the type."))
        # warnings
        if position == "standing":
            if res is None:
                out.append(("warning", "ride standing", "standing without a resistance target; standing needs "
                            "enough resistance to carry the body weight.",
                            f"add a resistance of at least {warn['standing_min_resistance']}."))
            elif res[0] < warn["standing_min_resistance"]:
                out.append(("warning", "ride standing", f"standing with resistance from {res[0]}; under "
                            f"{warn['standing_min_resistance']} the pedals are too light to stand safely.",
                            f"raise the resistance to at least {warn['standing_min_resistance']}."))
            if cad[1] > warn["standing_max_cadence"] and cad[1] <= lim["standing_max_cadence"]:
                out.append(("warning", "ride standing", f"standing at up to {cad[1]} rpm; out of the saddle above "
                            f"{warn['standing_max_cadence']} rpm is hard to control.",
                            f"keep the cadence at most {warn['standing_max_cadence']} rpm."))
        elif cad[0] < warn["seated_min_cadence"]:
            out.append(("warning", "ride cadence", f"seated at {cad[0]} rpm; under {warn['seated_min_cadence']} rpm "
                        "strains the knees.", f"raise the cadence to at least {warn['seated_min_cadence']} rpm and "
                        "lower the resistance, or stand."))
        if kind == "climb":
            if cad[1] > warn["climb_max_cadence"]:
                out.append(("warning", "ride climb", f"a climb at up to {cad[1]} rpm; a climb is slow and heavy.",
                            f"keep the cadence at most {warn['climb_max_cadence']} rpm, or call it flat."))
            if res is None or res[1] < warn["climb_min_resistance"]:
                out.append(("warning", "ride climb", "a climb " + ("without a resistance target" if res is None else
                            f"with resistance up to {res[1]}") + "; a climb needs heavy resistance.",
                            f"give a resistance that reaches at least {warn['climb_min_resistance']}."))
        if kind == "sprint" and cad[0] < warn["sprint_min_cadence"]:
            out.append(("warning", "ride sprint", f"a sprint from {cad[0]} rpm; a sprint is fast legs.",
                        f"start the cadence at {warn['sprint_min_cadence']} rpm or more."))
        return out

    def check_ride(self, plan, b, block):
        rule = self.kinds["ride"]
        lim, warn = rule["segment"], rule["warnings"]
        at = {"block": b + 1, "exercise_id": ride_exercise_id(block, self.rules)}
        entries = block["segments"]
        low, high = rule["entries"]
        if not low <= len(entries) <= high:
            self.r.add("error", "structure", f"a ride block has {low} to {high} entries in segments; this one has "
                       f"{len(entries)}.", fix="merge or split segments, or use repeat groups.", **at)
        group = rule["repeat_group"]
        for n, entry in enumerate(entries, start=1):
            if "repeat" not in entry:
                continue
            if not in_range(entry["repeat"], group["repeat"]):
                self.r.add("error", "structure", f"segment {n}: repeat {entry['repeat']} is outside "
                           f"{group['repeat'][0]} to {group['repeat'][1]}.",
                           fix=f"use repeat from {group['repeat'][0]} to {group['repeat'][1]}, or write the "
                           "segments out.", **at)
            if not in_range(len(entry["segments"]), group["segments"]):
                self.r.add("error", "structure", f"segment {n}: a repeat group holds {group['segments'][0]} to "
                           f"{group['segments'][1]} segments; this one has {len(entry['segments'])}.",
                           fix="split the group.", **at)
        flat = ride_segments(block)

        def name(seg, label):
            return f"segment {label} ({seg.get('name') or default_segment_name(seg)})"

        said = set()

        def add(level, rule_word, seg, label, message, fix):
            key = (rule_word, label, message)
            if key not in said:  # a segment of a repeat group is reported once
                said.add(key)
                self.r.add(level, rule_word, f"{name(seg, label)}: {message}", fix=fix, **at)

        for seg, label, _ in flat:
            for level, rule_word, message, fix in self.segment_problems(seg, seg["seconds"]):
                add(level, rule_word, seg, label, message, fix)
        types = [seg["type"] for seg, _, _ in flat]
        others = [i for i, t in enumerate(types) if t not in ("warm_up", "cool_down")]
        if others:
            for i, (seg, label, _) in enumerate(flat):
                if seg["type"] == "warm_up" and i > others[0]:
                    add("error", "ride order", seg, label, "a warm_up segment after the work has started.",
                        "move it to the start of the ride, or change its type (recovery, flat).")
                if seg["type"] == "cool_down" and i < others[-1]:
                    add("error", "ride order", seg, label, "a cool_down segment before the work has ended.",
                        "move it to the end of the ride, or change its type to recovery.")
        follow = warn["recover_after"]
        for i, (seg, label, _) in enumerate(flat):
            if seg["type"] in follow["types"] or seg["effort"] in follow["efforts"]:
                nxt = flat[i + 1][0] if i + 1 < len(flat) else None
                need = follow["share"] * seg["seconds"]
                if nxt is None or nxt["effort"] != follow["effort"] or nxt["seconds"] < need:
                    add("warning", "ride recovery", seg, label, f"not followed by an {follow['effort']} segment of "
                        f"at least {round(need)} s.", f"add a {follow['effort']} recovery of at least "
                        f"{round(need)} s after it.")
            if seg["seconds"] > warn["max_segment_s"]:
                add("warning", "ride long segment", seg, label, f"{seg['seconds']} s in one segment; a class "
                    f"changes something at least every {warn['max_segment_s'] // 60} minutes.",
                    "split it, and change the cadence, the resistance or the position a little in each part.")
        total = sum(seg["seconds"] for seg, _, _ in flat)
        hard = sum(seg["seconds"] for seg, _, _ in flat if seg["effort"] in warn["hard_efforts"])
        if total and hard / total > warn["hard_share"]:
            self.r.add("warning", "ride hard share", f"{minutes(hard)} of the ride's {minutes(total)} "
                       f"({round(100 * hard / total)}%) is at {' or '.join(warn['hard_efforts'])}.",
                       fix=f"keep the hard work to at most {round(100 * warn['hard_share'])}% of the ride: more "
                       "recovery, or moderate segments.", **at)
        different = {json.dumps([seg[k] if k in seg else None for k in ("type", "position", "cadence_rpm",
                                                                        "resistance", "effort")])
                     for seg, _, _ in flat}
        if total > warn["variety_min_ride_s"] and len(different) < warn["variety_min_different"]:
            self.r.add("warning", "ride variety", f"a ride of {minutes(total)} with {len(different)} different "
                       f"segment(s); a class needs at least {warn['variety_min_different']}.",
                       fix="vary the type, position, cadence, resistance or effort.", **at)
        earlier_bike = any(i["exercise_id"] in rule["exercises"]
                           for blk in plan["blocks"][:b] for i in block_items(blk, self.rules))
        if flat and not earlier_bike and flat[0][0]["effort"] != "easy":
            seg, label, _ = flat[0]
            add("warning", "ride start", seg, label, f"the first bike work of the session starts at effort "
                f"{seg['effort']}.", "start with an easy warm up spin of a few minutes.")

    # ------------------------------------------------------------ the session

    def check_session_time(self, plan, timings):
        total = session_seconds(timings)
        asked = plan["request"]["minutes"] * 60
        tolerance = self.rules["session"]["minutes_tolerance"]
        if abs(total - asked) > tolerance * asked:
            direction = "longer" if total > asked else "shorter"
            longest = max(range(len(timings)), key=lambda n: timings[n]["seconds"])
            self.r.add("error", "session time", f"the session takes about {minutes(total)} (minutes:seconds), "
                       f"{direction} than the asked {plan['request']['minutes']} minutes by more than "
                       f"{round(tolerance * 100)}% (allowed {minutes(int(asked * (1 - tolerance)))} to "
                       f"{minutes(int(asked * (1 + tolerance)))}).",
                       fix=f"{'shorten' if total > asked else 'lengthen'} the blocks; the longest is "
                       f"{block_name(plan, longest)} at {minutes(timings[longest]['seconds'])}.")

    def areas(self, plan, timings, main_only=False):
        area_s = defaultdict(float)
        for b, (block, t) in enumerate(zip(plan["blocks"], timings)):
            if main_only and block["kind"] not in self.rules["session"]["main"]:
                continue
            for item, work in zip(block_items(block, self.rules), t["work"]):
                primary = self.data.exercises[item["exercise_id"]]["targets"]["primary"]
                for area in primary:
                    area_s[area] += work / len(primary)
        region_of = {a: r for r, areas in self.data.vocab["regions"].items() for a in areas}
        region_s = defaultdict(float)
        for area, s in area_s.items():
            region_s[region_of[area]] += s
        return area_s, region_s

    def check_balance(self, plan, timings):
        _, region_s = self.areas(plan, timings, main_only=True)
        total = sum(region_s.values())
        if not total:
            return
        focus = set(plan["request"]["focus"])
        if "full" in focus:
            return
        if all(block["kind"] == "ride" for block in plan["blocks"] if block["kind"] in self.rules["session"]["main"]):
            return  # a session of rides only is leg work by request
        share = self.rules["warnings"]["region_share"]
        for region, s in sorted(region_s.items()):
            asked = region in focus or focus & set(self.data.vocab["regions"][region])
            if s / total > share and not asked:
                self.r.add("warning", "balance", f"the {region} region gets {round(100 * s / total)}% of the main "
                           f"part's working time, but focus does not ask for it.",
                           fix=f"add work for other regions, or add {region} to request.focus.")

    def check_exercise_notes(self, plan):
        seen = set()
        for b, block in enumerate(plan["blocks"]):
            for i, item in enumerate(block_items(block, self.rules)):
                e = self.data.exercises[item["exercise_id"]]
                if e["id"] in seen:
                    continue
                seen.add(e["id"])
                at = {"block": b + 1, "item": None if block["kind"] == "ride" else i + 1, "exercise_id": e["id"]}
                if e["confidence"] == "low":
                    self.r.add("warning", "low confidence", f"the data of {e['name']} has confidence low; read its "
                               "record before use.", **at)
                if e["skill"] == 3:
                    self.r.add("warning", "skill", f"{e['name']} is an advanced exercise (skill 3).",
                               fix="use it only if the owner can do it.", **at)
        missing = sorted({item["exercise_id"] for block in plan["blocks"] for item in block_items(block, self.rules)
                          if self.data.exercises[item["exercise_id"]]["animation"]["status"] == "none"})
        if missing:
            self.r.add("warning", "no animation", f"{len(missing)} exercise(s) have no animation; the player shows "
                       f"their description instead: {', '.join(missing)}.")

    # ------------------------------------------------------------ the result

    def result(self, plan, timings) -> dict:
        out = {"ok": not self.r.errors, "errors": self.r.errors, "warnings": self.r.warnings}
        if timings is not None:
            area_s, region_s = self.areas(plan, timings)
            equipment = {}
            intensity = Counter()
            for block in plan["blocks"]:
                for item in block_items(block, self.rules):
                    e = self.data.exercises[item["exercise_id"]]
                    intensity[str(e["intensity"])] += 1
                    for need in option_items(item, e, self.counts, self.counts_as)[1]:
                        equipment[need["item"]] = max(equipment.get(need["item"], 0), need["count"])
            total = session_seconds(timings)
            out["summary"] = {
                "total_s": total,
                "asked_s": round(plan["request"]["minutes"] * 60),
                "blocks": [{"block": n + 1, "kind": block["kind"], "title": block.get("title", ""),
                            "seconds": t["seconds"], "working_s": round(sum(t["work"])), "setup_s": t["setup_s"],
                            "rest_after_s": t["rest_after_s"],
                            **{k: round(v) for k, v in t["notes"].items()}}
                           for n, (block, t) in enumerate(zip(plan["blocks"], timings))],
                "working_s_by_area": {k: round(v) for k, v in sorted(area_s.items(), key=lambda kv: (-kv[1], kv[0]))},
                "working_s_by_region": {k: round(v) for k, v in sorted(region_s.items(), key=lambda kv: (-kv[1], kv[0]))},
                "equipment": dict(sorted(equipment.items())),
                "items_by_intensity": dict(sorted(intensity.items())),
                "without_animation": sorted({item["exercise_id"] for block in plan["blocks"]
                                             for item in block_items(block, self.rules)
                                             if self.data.exercises[item["exercise_id"]]["animation"]["status"] == "none"}),
            }
        return out


def session_seconds(timings: list) -> int:
    """The session's length: every block, plus the rests after blocks (rest_after_s)."""
    return sum(t["seconds"] + t.get("rest_after_s", 0) for t in timings)


def check_plan(plan: dict, data: Data, counts: dict) -> dict:
    return Checker(data, counts).check(plan)


def text_report(result: dict, plan: dict) -> str:
    lines = []
    if result["errors"]:
        lines.append(f"REJECTED: {len(result['errors'])} error(s)")
        lines += ["  error: " + format_entry(e, plan) for e in result["errors"]]
    else:
        lines.append("OK: no errors")
    if result["warnings"]:
        lines.append(f"{len(result['warnings'])} warning(s)")
        lines += ["  warning: " + format_entry(e, plan) for e in result["warnings"]]
    s = result.get("summary")
    if s:
        lines.append(f"length: {minutes(s['total_s'])} (asked {minutes(s['asked_s'])})")
        for b in s["blocks"]:
            title = f" \"{b['title']}\"" if b["title"] else ""
            lines.append(f"  block {b['block']} {b['kind']}{title}: {minutes(b['seconds'])}, working "
                         f"{minutes(b['working_s'])}"
                         + (f", then a rest of {b['rest_after_s']} s" if b["rest_after_s"] else ""))
        lines.append("working time by region: " + ", ".join(f"{k} {minutes(v)}" for k, v in
                                                            s["working_s_by_region"].items()))
        lines.append("working time by area: " + ", ".join(f"{k} {minutes(v)}" for k, v in
                                                          s["working_s_by_area"].items()))
        lines.append("equipment: " + (", ".join(f"{v} {k}" for k, v in s["equipment"].items()) or "none"))
        lines.append("items by intensity: " + ", ".join(f"{k}: {v}" for k, v in s["items_by_intensity"].items()))
        lines.append("without animation: " + (", ".join(s["without_animation"]) or "none"))
    return "\n".join(lines)


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("plan", type=Path, help="the plan file (schema/session_plan.schema.json)")
    parser.add_argument("--profile", help="equipment profile (default profile/equipment.json, else the example)")
    parser.add_argument("--json", action="store_true", help="print one JSON object instead of text")
    args = parser.parse_args(argv)
    path, note = profile_path(args.profile)
    if note:
        print(note, file=sys.stderr)
    try:
        data = Data()
        counts, profile_warnings = load_profile(path, data)
        plan = read_json(args.plan)
    except InputError as error:
        print(f"cannot check the plan: {error}", file=sys.stderr)
        return 2
    for w in profile_warnings:
        print(f"warning: {w}", file=sys.stderr)
    result = check_plan(plan, data, counts)
    if args.json:
        print(json.dumps({"plan": str(args.plan), "profile": str(path), **result}, indent=1))
    else:
        print(text_report(result, plan))
    return 0 if result["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
