"""A planned week: the plan format, the checker that plays the week day by day against the pantry, the grocery
list, the chef's brief, and the files `build` writes (check.txt, grocery.md, menu.md, week.ics)."""
import copy
import difflib
import json
import math
import re
import sys
from collections import defaultdict
from datetime import date, datetime, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from catalog import (EPS, MEALS, ROOT, SECTIONS, InputError, Refused, add_nutrition, convert, fmt,  # noqa: E402
                     friendly, household_restrictions, ingredient_amount, missing_equipment, nutrition, number,
                     read_json, recipe_problems, recipe_serving, profile_problems, refuse_profile, resolve,
                     restricted, singular, zero)
from pantry import (DRAW_SLACK, add_lot, draw, is_leftover, lot_amount, lot_name, new_lot,  # noqa: E402
                    owned_equipment, parse_date, perishable, place_days, priority, shelf_class, status, use_by)

DEFAULT_TIMES = {"breakfast": "07:30", "lunch": "12:30", "snack": "15:30", "dinner": "18:30"}
ENTRY_FIELDS = {"date", "meal", "recipe", "cook", "servings", "portion", "portions", "why",
                "leftovers", "items", "out", "name", "flex", "autopilot"}
WEEKDAYS = ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday")
KINDS = ("recipe", "leftovers", "items", "out")
SECTION_TITLES = {"produce": "Produce", "meat-seafood": "Meat and seafood", "dairy-eggs": "Dairy and eggs",
                  "bakery": "Bakery", "pantry": "Pantry", "spices": "Spices", "frozen": "Frozen"}
MAX_DAYS = 28


def short_day(d: date) -> str:
    return f"{d:%a} {d:%m-%d}"


def long_day(d: date) -> str:
    return f"{d:%A} {d.isoformat()}"


def is_number(x) -> bool:
    return isinstance(x, (int, float)) and not isinstance(x, bool)


def plan_path(path) -> Path:
    path = Path(path)
    return path / "plan.json" if path.is_dir() or path.suffix != ".json" else path


def plan_key(path) -> str:
    """A plan's identity in the log: its folder relative to the nutrition folder, else its absolute path."""
    folder = plan_path(path).resolve().parent
    try:
        return str(folder.relative_to(ROOT.resolve()))
    except ValueError:
        return str(folder)


def load_plan(path) -> dict:
    return read_json(plan_path(path))


# ---- the profile -------------------------------------------------------------------------------------------

def computed_targets(body: dict) -> dict:
    try:
        kg = body["weight_lb"] * 0.45359237
        rest = 10 * kg + 6.25 * body["height_cm"] - 5 * body["age"] + (5 if body["sex"] == "male" else -161)
        maintenance = rest * body["activity"]
        target = max(rest, maintenance - body.get("loss_lb_per_week", 0) * 3500 / 7)
        protein = body.get("goal_weight_lb", body["weight_lb"])
    except (KeyError, TypeError):
        raise InputError("profile.json body needs sex, age, height_cm, weight_lb and activity") from None
    if body["sex"] not in ("male", "female"):
        raise InputError('profile.json body.sex must be "male" or "female"')
    return {"kcal": round(target), "protein": round(protein), "rest": round(rest),
            "maintenance": round(maintenance)}


def targets(profile: dict) -> dict:
    if isinstance(profile.get("targets"), dict):
        t = profile["targets"]
        if not (is_number(t.get("kcal")) and is_number(t.get("protein"))):
            raise InputError("profile.json targets needs kcal and protein numbers")
        return {"kcal": t["kcal"], "protein": t["protein"], "how": "set in profile.json"}
    if isinstance(profile.get("body"), dict):
        c = computed_targets(profile["body"])
        return {"kcal": c["kcal"], "protein": c["protein"], "how": "computed from profile.json body"}
    raise InputError("profile.json has neither targets nor body")


def profile_members(profile: dict) -> list:
    """Household member dicts from profile['members'], or [] for single-person profiles."""
    members = profile.get("members")
    if not isinstance(members, list):
        return []
    return [m for m in members if isinstance(m, dict) and isinstance(m.get("id"), str) and m["id"].strip()]


def owner_member(profile: dict):
    """The owner member dict (role == 'owner', else first member), or None if no members are configured."""
    members = profile_members(profile)
    if not members:
        return None
    for m in members:
        if m.get("role") == "owner":
            return m
    return members[0]


def autopilot_recipes(profile: dict) -> set:
    """Recipe ids designated as autopilot (may repeat freely without triggering variety warnings)."""
    ap = profile.get("autopilot")
    if isinstance(ap, list):
        return {r for r in ap if isinstance(r, str)}
    if isinstance(ap, dict):
        out = set()
        for value in ap.values():
            if isinstance(value, list):
                out.update(r for r in value if isinstance(r, str))
            elif isinstance(value, str):
                out.add(value)
        return out
    return set()


def flex_budget(profile: dict):
    """Optional 80/20 flex budget settings dict from profile.json, or None."""
    fb = profile.get("flex_budget")
    return fb if isinstance(fb, dict) else None


def _pack_target(raw: dict, day_type: str, how: str) -> dict:
    if not (is_number(raw.get("kcal")) and is_number(raw.get("protein"))):
        raise InputError(f"targets ({how}) needs kcal and protein numbers")
    out = {"kcal": raw["kcal"], "protein": raw["protein"], "day_type": day_type, "how": how}
    for macro in ("carbs", "fat"):
        if is_number(raw.get(macro)):
            out[macro] = raw[macro]
    return out


def day_targets(profile: dict, d: date, member_id=None) -> dict:
    """Macro targets for date `d`, flexing between training_day_targets and rest_day_targets when configured.
    Returns a dict with kcal, protein, day_type ('training' | 'rest' | 'standard'), how, and optional carbs/fat."""
    members = profile_members(profile)
    owner = owner_member(profile)
    if member_id is not None:
        member = next((m for m in members if m["id"] == member_id), None)
        if member is None:
            raise InputError(f'unknown member "{member_id}" in profile.json')
    else:
        member = owner

    raw_days = (member.get("training_days") if member and "training_days" in member
                else profile.get("training_days"))
    tdays = {x.lower() for x in raw_days if isinstance(x, str)} if isinstance(raw_days, list) else set()
    if tdays:
        day_type = "training" if d.strftime("%A").lower() in tdays else "rest"
    else:
        day_type = "standard"

    is_owner_scope = member is None or (owner is not None and member["id"] == owner["id"])
    key = {"training": "training_day_targets", "rest": "rest_day_targets"}.get(day_type)
    if key:
        if member and isinstance(member.get(key), dict):
            return _pack_target(member[key], day_type, f"{member['id']} {day_type} day")
        if is_owner_scope and isinstance(profile.get(key), dict):
            return _pack_target(profile[key], day_type, f"{day_type} day")
    if member and isinstance(member.get("targets"), dict):
        return _pack_target(member["targets"], day_type, f"{member['id']} targets")
    base = targets(profile)
    return {**base, "day_type": day_type}


def entry_member_portions(profile: dict, entry: dict) -> dict:
    """Portion eaten by each household member for a plan entry."""
    members = profile_members(profile)
    if not members:
        return {}
    explicit = entry.get("portions")
    if explicit is not None:
        return {m["id"]: float(explicit.get(m["id"], 0.0)) for m in members}
    owner = owner_member(profile)
    owner_id = owner["id"] if owner else None
    shared = entry["servings"] > entry["portion"] + EPS
    out = {}
    for m in members:
        mid = m["id"]
        if mid == owner_id:
            out[mid] = float(entry["portion"])
        elif shared:
            default_p = m.get("portion", 1.0)
            out[mid] = float(default_p) if is_number(default_p) and default_p > 0 else 1.0
        else:
            out[mid] = 0.0
    return out


def meal_time(profile: dict, meal: str) -> str:
    return (profile.get("meals", {}).get(meal) or {}).get("time", DEFAULT_TIMES.get(meal, "12:00"))


def meal_minutes(profile: dict, meal: str, d: date):
    settings = profile.get("meals", {}).get(meal) or {}
    if d.weekday() >= 5 and "weekend_minutes" in settings:
        return settings["weekend_minutes"]
    return settings.get("minutes")


def plan_meals(profile: dict) -> list:
    return profile.get("plan_meals") or list(profile.get("meals", {})) or ["breakfast", "lunch", "dinner"]


def clock(text: str) -> int:
    hours, minutes = text.split(":")
    return int(hours) * 60 + int(minutes)


# ---- one plan entry ----------------------------------------------------------------------------------------

def issue(rule, where, message) -> dict:
    return {"rule": rule, "where": where, "message": message}


def unknown_hint(name, choices) -> str:
    close = difflib.get_close_matches(str(name), list(choices), n=3, cutoff=0.6)
    return f" Did you mean: {', '.join(close)}?" if close else ""


LEFTOVER_REF = re.compile(r"^(?:lot (\d+)|(\d{4}-\d{2}-\d{2}) (breakfast|lunch|dinner|snack))$")


def validate_entry(cat, profile, raw, n, start, end, problems) -> dict:
    """Check one meal of a plan. Appends errors to problems; returns the entry with defaults filled in, or None
    when it has no usable date and meal. An entry with errors comes back with "bad": True."""
    def bad(rule, message):
        problems.append(issue(rule, where, message))
        entry["bad"] = True

    where = f"meal {n}"
    entry = {"n": n, "bad": False}
    if not isinstance(raw, dict):
        bad("field", "each meal must be a JSON object")
        return None
    try:
        entry["date"] = parse_date(raw.get("date"))
    except InputError:
        bad("field", f'date "{raw.get("date")}" is missing or not YYYY-MM-DD')
        return None
    meal = raw.get("meal")
    if meal not in MEALS:
        bad("field", f'meal "{meal}" is not one of {", ".join(MEALS)}')
        return None
    entry["meal"] = meal
    entry["ref"] = f"{entry['date'].isoformat()} {meal}"
    where = entry["ref"]
    if not start <= entry["date"] <= end:
        bad("date", f"the date is outside the plan ({start} to {end})")
    extra = sorted(set(raw) - ENTRY_FIELDS)
    if extra:
        bad("field", f"unknown field {', '.join(extra)}; a meal takes: {', '.join(sorted(ENTRY_FIELDS))}")
    kinds = [k for k in KINDS if k in raw]
    if len(kinds) != 1:
        bad("field", "a meal needs exactly one of recipe, leftovers, items or out"
                     + (f" (it has {', '.join(kinds)})" if kinds else ""))
        entry["kind"] = None
        return entry
    kind = entry["kind"] = kinds[0]
    people = profile.get("people", 1)
    for key, default in (("servings", people), ("portion", 1)):
        value = raw.get(key, default)
        if not is_number(value) or value <= 0:
            bad("field", f"{key} must be a number more than 0")
            value = default
        entry[key] = value
    for flag in ("flex", "autopilot"):
        if flag in raw and not isinstance(raw[flag], bool):
            bad("field", f"{flag} must be true or false")
            entry[flag] = False
        else:
            entry[flag] = bool(raw.get(flag, False))
    entry["portions"] = None
    if "portions" in raw:
        raw_portions = raw["portions"]
        if not isinstance(raw_portions, dict) or not raw_portions:
            bad("field", "portions must be an object mapping member ids to positive numbers")
        else:
            known_members = {m["id"] for m in profile_members(profile)}
            parsed_portions = {}
            for mid, val in raw_portions.items():
                if not isinstance(mid, str) or not mid.strip():
                    bad("field", "portions member id must be a non-empty string")
                    continue
                if known_members and mid not in known_members:
                    bad("field", f'unknown member "{mid}" in portions')
                    continue
                if not is_number(val) or val <= 0:
                    bad("field", f"portions.{mid} must be a number more than 0")
                    continue
                parsed_portions[mid] = val
            if parsed_portions and sum(parsed_portions.values()) > entry["servings"] + EPS:
                bad("field", f"sum of portions ({number(sum(parsed_portions.values()))}) is more than "
                             f"servings {number(entry['servings'])}")
            entry["portions"] = parsed_portions
            if "portion" not in raw:
                owner = owner_member(profile)
                if owner:
                    entry["portion"] = float(parsed_portions.get(owner["id"], 0.0))
    if entry["portion"] > entry["servings"] + EPS:
        bad("field", f"portion {number(entry['portion'])} is more than servings {number(entry['servings'])}")
    entry["why"] = raw.get("why", "")
    if "cook" in raw and kind != "recipe":
        bad("field", "cook is only for a recipe meal")
    if "name" in raw and (kind != "items" or not isinstance(raw["name"], str) or not raw["name"].strip()):
        bad("field", "name is only for an items meal, and must be a few words")
    entry["name"] = raw.get("name")

    if kind == "recipe":
        rid = raw["recipe"]
        if rid not in cat["recipes"]:
            bad("unknown", f'unknown recipe "{rid}".{unknown_hint(rid, cat["recipes"])}')
            return entry
        entry["recipe"] = rid
        cook = raw.get("cook", entry["servings"])
        if not is_number(cook) or cook < entry["servings"] - EPS:
            bad("field", f"cook must be a number of servings, at least servings ({number(entry['servings'])})")
            cook = entry["servings"]
        entry["cook"] = cook
    elif kind == "leftovers":
        ref = raw["leftovers"]
        if not isinstance(ref, str) or not LEFTOVER_REF.match(ref.strip()):
            bad("field", 'leftovers must be "YYYY-MM-DD meal" (a cooked meal of this plan) or "lot N"')
            return entry
        entry["leftovers"] = ref.strip()
    elif kind == "items":
        items = raw["items"]
        if not isinstance(items, list) or not items:
            bad("field", "items must be a list of {item, amount, unit}")
            return entry
        entry["items"] = []
        for i, it in enumerate(items, 1):
            label = f"item {i}"
            if not isinstance(it, dict):
                bad("field", f"{label} must be an object")
                continue
            extra = sorted(set(it) - {"item", "amount", "unit", "optional"})
            if extra:
                bad("field", f"{label}: unknown field {', '.join(extra)}")
            fid = it.get("item")
            if fid not in cat["foods"]:
                bad("unknown", f'{label}: unknown food "{fid}".{unknown_hint(fid, cat["foods"])}')
                continue
            if not is_number(it.get("amount")) or it["amount"] <= 0:
                bad("field", f"{label} ({fid}): amount must be a number more than 0")
                continue
            try:
                amount = convert(cat, fid, it["amount"], it.get("unit"))
                nutrition(cat, fid, 1)
            except InputError as error:
                bad("amount", f"{label}: {error}")
                continue
            hit = None if it.get("optional") else restricted(profile, cat["foods"][fid])
            if hit:
                bad(hit[0], f"{fid} is in the profile's {'allergies' if hit[0] == 'allergy' else 'avoid'} "
                            f'("{hit[1]}")')
            entry["items"].append({"item": fid, "amount": amount, "recipe_amount": it["amount"],
                                   "unit": it["unit"], "optional": bool(it.get("optional"))})
    else:
        if not isinstance(raw["out"], str) or not raw["out"].strip():
            bad("field", "out must say where the meal is eaten")
        entry["out"] = str(raw["out"])
    return entry


def plan_header(plan, problems):
    """(start, days, end, shop) of a plan, or None after adding errors."""
    if not isinstance(plan, dict):
        problems.append(issue("field", "plan", "the plan must be a JSON object"))
        return None
    found = []
    for key in ("start", "shop"):
        try:
            found.append(parse_date(plan.get(key)))
        except InputError:
            problems.append(issue("field", key, f'"{plan.get(key)}" is missing or not YYYY-MM-DD'))
    days = plan.get("days")
    if not isinstance(days, int) or isinstance(days, bool) or not 1 <= days <= MAX_DAYS:
        problems.append(issue("field", "days", f"days must be a whole number from 1 to {MAX_DAYS}"))
    if not isinstance(plan.get("meals"), list):
        problems.append(issue("field", "meals", "meals must be a list"))
    if problems:
        return None
    start, shop = found
    if shop > start:
        problems.append(issue("date", "shop", f"the shop date {shop} is after the start {start}; shop on or "
                                              "before the first day"))
    return start, days, start + timedelta(days=days - 1), shop


def find_entry(cat, profile, plan, day: date, meal: str) -> dict:
    problems = []
    header = plan_header(plan, problems)
    if header is None:
        raise InputError("the plan is not valid: " + "; ".join(p["message"] for p in problems))
    start, _, end, _ = header
    for n, raw in enumerate(plan["meals"], 1):
        if isinstance(raw, dict) and raw.get("date") == day.isoformat() and raw.get("meal") == meal:
            entry = validate_entry(cat, profile, raw, n, start, end, problems)
            if any(p["rule"] in ("allergy", "avoid") for p in problems):
                raise Refused(f"{day} {meal}: " + "; ".join(p["message"] for p in problems))
            if problems:
                raise InputError(f"{day} {meal} is not valid: " + "; ".join(p["message"] for p in problems))
            return entry
    raise InputError(f"the plan has no {meal} on {day}")


# ---- the checker ---------------------------------------------------------------------------------------------

def done_meals(log, plan_id) -> dict:
    """The meals of this plan already logged as cooked or eaten: {(date, meal): leftover lot id or None}."""
    done = {}
    for event in log:
        if plan_id is not None and event.get("plan") == plan_id and event.get("event") in ("cooked", "ate"):
            key = (parse_date(event["date"]), event.get("meal"))
            done[key] = event.get("leftover_lot") if event["event"] == "cooked" else done.get(key)
    return done


def check(cat, profile, pantry, plan, log=(), plan_id=None, equipment=None) -> dict:
    """Play the plan day by day against the pantry. Meals the log already shows as cooked or eaten for this plan
    (plan_id) took their food out of the pantry already, so they take nothing more. Returns errors, warnings and
    the summary."""
    res = {"errors": [], "warnings": [], "records": [], "days": [], "member_days": {}, "weekly": {},
           "grocery": [], "used": [], "left": []}
    errors = res["errors"]
    header = plan_header(plan, errors)
    if header is None:
        return res
    start, days, end, shop = header
    res.update(start=start, end=end, shop=shop, notes=plan.get("notes", ""))
    try:
        res["targets"] = targets(profile)
    except InputError as error:
        errors.append(issue("profile", "targets", str(error)))
        res["targets"] = None
    for rule, message in profile_problems(cat, profile):
        errors.append(issue(rule, "profile", message))

    entries, seen = [], {}
    for n, raw in enumerate(plan["meals"], 1):
        entry = validate_entry(cat, profile, raw, n, start, end, errors)
        if entry is None:
            continue
        key = (entry["date"], entry["meal"])
        if key in seen:
            errors.append(issue("duplicate", entry["ref"], f"two entries for this meal (meals {seen[key]} and {n})"))
            continue
        seen[key] = n
        entries.append(entry)
    wanted = plan_meals(profile)
    for i in range(days):
        d = start + timedelta(days=i)
        for meal in wanted:
            if (d, meal) not in seen:
                errors.append(issue("missing meal", f"{d} {meal}", f"no {meal} planned on {long_day(d)}"))

    checked_recipes = {}
    for entry in entries:
        rid = entry.get("recipe")
        if rid and rid not in checked_recipes:
            checked_recipes[rid] = recipe_problems(cat, cat["recipes"][rid], profile, rid)
            for rule, message in checked_recipes[rid]:
                errors.append(issue(rule, entry["ref"], f"recipe {rid}: {message}"))
        if rid and checked_recipes[rid]:
            entry["bad"] = True
        elif rid and entry["meal"] not in cat["recipes"][rid]["meals"]:
            suits = ", ".join(cat["recipes"][rid]["meals"])
            res["warnings"].append(issue("meal", entry["ref"], f"{rid} is for {suits}, planned at {entry['meal']}"))
        if rid and not entry.get("bad") and equipment is not None:
            miss = missing_equipment(cat, cat["recipes"][rid], owned_equipment(cat, equipment))
            if miss:
                res["warnings"].append(issue("equipment", entry["ref"],
                                             f"{rid} needs equipment not in kitchen/equipment.json: {', '.join(miss)}"))

    order = {m: clock(meal_time(profile, m)) for m in MEALS}
    entries.sort(key=lambda e: (e["date"], order[e["meal"]]))
    simulate(cat, profile, pantry, res, entries, start, end, shop, order, done_meals(log, plan_id))
    if res["targets"]:
        day_warnings(res, profile)
    variety(cat, profile, res)
    return res


def lot_label(lot) -> str:
    if lot.get("plan_meal"):
        return f"leftovers of {lot['plan_meal']}"
    if lot.get("bought"):
        return f"bought on {lot['added']}"
    return f"lot {lot['id']}"


def cook_day(cat, rec) -> date:
    """The day a meal's food comes out of the pantry: the evening before for a made-ahead recipe."""
    recipe = cat["recipes"].get(rec.get("recipe") or "")
    ahead = rec["kind"] == "recipe" and recipe and recipe["minutes"].get("ahead")
    return rec["date"] - timedelta(days=1) if ahead else rec["date"]


def restriction_errors(cat, profile, recipe_id, where) -> list:
    return [issue(rule, where, f"recipe {recipe_id}: {message}")
            for rule, message in recipe_problems(cat, cat["recipes"][recipe_id], profile, recipe_id)
            if rule in ("allergy", "avoid")]


def simulate(cat, profile, pantry, res, entries, start, end, shop, order, done):
    errors, warnings = res["errors"], res["warnings"]
    sim = copy.deepcopy({"next_id": pantry["next_id"], "lots": pantry["lots"], "out": pantry.get("out", [])})
    initial = {lot["id"]: copy.deepcopy(lot) for lot in pantry["lots"]}
    used = defaultdict(list)
    purchases = []
    made = {}
    cooked = {e["ref"]: e for e in entries if e.get("kind") == "recipe"}
    staples_needed = {}

    def record(rec, lot, part, whole):
        rec["draws"].append({"lot": lot["id"], "item": lot["item"], "amount": part,
                             "frozen": lot["storage"] == "freezer", "bought": bool(lot.get("bought"))})
        if lot["storage"] == "freezer":
            rec["thaw"].append({"lot": lot["id"], "item": lot["item"], "amount": part, "whole": whole,
                                "bought": bool(lot.get("bought"))})
        if lot["id"] in initial:
            used[lot["id"]].append((rec["date"], rec["meal"], part))

    def take_from(rec, item, amount, day):
        before = {lot["id"]: lot["amount"] for lot in sim["lots"] if lot.get("item") == item}
        taken, short = draw(cat, sim, item, amount, day)
        for lot, part in taken:
            record(rec, lot, part, part >= before[lot["id"]] - EPS)
        return short

    def take(rec, item, amount):
        d = rec["cook_day"]
        food = cat["foods"][item]
        if food.get("staple"):
            staples_needed.setdefault(item, d)
            return
        short = take_from(rec, item, amount, d)
        if not short:
            return
        pack = food["buy"]["amount"]
        packs = max(1, math.ceil((short - DRAW_SLACK * amount) / pack - 1e-9))
        lot = add_lot(cat, sim, shop, item, packs * pack, food["storage"], bought=True)
        purchase = {"item": item, "packs": packs, "freeze": False, "late": None, "first": d, "keep": False}
        good_until = use_by(cat, lot)
        if good_until < d:
            cls = shelf_class(cat, lot)
            freezer = place_days(cls, "freezer")
            if freezer is not None and food["storage"] != "freezer" and shop + timedelta(days=freezer) >= d:
                lot["storage"] = "freezer"
                purchase["freeze"] = True
                warnings.append(issue("spoils before use", rec["ref"],
                                      f"{food['name']} bought on {shop} is good until {good_until}, but this meal "
                                      f"needs it on {d}. Freeze it on the shop day (the grocery list says so), "
                                      "or buy it closer to the day."))
            else:
                keep_days = place_days(cls, food["storage"]) or 0
                earliest = max(shop, d - timedelta(days=keep_days))
                purchase["late"] = (earliest, d)
                lot["added"] = lot["since"] = d.isoformat()
                warnings.append(issue("spoils before use", rec["ref"],
                                      f"{food['name']} bought on {shop} is good until {good_until}, but this meal "
                                      f"needs it on {d}, and it cannot be frozen. Buy it closer to the day: "
                                      f"between {earliest} and {d}."))
        purchases.append(purchase)
        take_from(rec, item, short, d)

    for e in entries:
        if e["bad"] or e.get("kind") is None:
            continue
        d = e["date"]
        is_done = (d, e["meal"]) in done
        rec = {"date": d, "meal": e["meal"], "ref": e["ref"], "time": meal_time(profile, e["meal"]),
               "kind": e["kind"], "servings": e["servings"], "portion": e["portion"], "why": e["why"],
               "nutrition": zero(), "draws": [], "thaw": [], "ingredients": [], "done": is_done,
               "recipe": e.get("recipe"), "name": e.get("name"),
               "flex": e.get("flex", False), "autopilot": e.get("autopilot", False),
               "portions": e.get("portions")}
        m_portions = entry_member_portions(profile, e)
        rec["member_nutrition"] = {mid: zero() for mid in m_portions}
        rec["cook_day"] = cook_day(cat, rec)
        if e["kind"] == "recipe":
            recipe = cat["recipes"][e["recipe"]]
            factor = e["cook"] / recipe["servings"]
            rec["cook"] = e["cook"]
            for ing in recipe["ingredients"]:
                food = cat["foods"][ing["item"]]
                amount = ingredient_amount(cat, ing, factor)
                rec["ingredients"].append({"item": ing["item"], "amount": amount, "unit": ing["unit"],
                                           "recipe_amount": ing["amount"] * factor,
                                           "optional": bool(ing.get("optional")),
                                           "staple": bool(food.get("staple"))})
                if not ing.get("optional") and not is_done:
                    take(rec, ing["item"], amount)
            per_srv = recipe_serving(cat, recipe)
            rec["nutrition"] = {k: v * e["portion"] for k, v in per_srv.items()}
            rec["member_nutrition"] = {mid: {k: v * p for k, v in per_srv.items()} for mid, p in m_portions.items()}
            if e["cook"] > e["servings"] + EPS:
                keeps = (rec["cook_day"] + timedelta(days=recipe["keeps_days"])).isoformat()
                real = next((x for x in sim["lots"] if x["id"] == done.get((d, e["meal"]))), None)
                if is_done:
                    made[e["ref"]] = real or {"id": None, "recipe": e["recipe"], "servings": 0, "use_by": keeps,
                                              "storage": "fridge"}
                else:
                    made[e["ref"]] = new_lot(sim, rec["cook_day"], recipe=e["recipe"],
                                             servings=e["cook"] - e["servings"], use_by=keeps, plan_meal=e["ref"])
        elif e["kind"] == "leftovers":
            ref = e["leftovers"]
            rec["leftovers"] = ref
            if ref.startswith("lot "):
                lot_id = int(ref[4:])
                lot = next((x for x in sim["lots"] if x["id"] == lot_id and is_leftover(x)), None)
                if lot is None:
                    if not is_done:
                        errors.append(issue("leftovers", e["ref"], f"there is no leftover lot {lot_id} in the pantry"))
                    continue
                if lot["recipe"] in cat["recipes"]:
                    errors.extend(restriction_errors(cat, profile, lot["recipe"], e["ref"]))
                name = f"lot {lot_id}"
            else:
                lot = made.get(ref)
                name = f"the leftovers of {ref}"
                if lot is None:
                    target = cooked.get(ref)
                    if target is None:
                        errors.append(issue("leftovers", e["ref"], f'there is no cooked meal "{ref}" in this plan'))
                    elif target["bad"]:
                        pass
                    elif (target["date"], order[target["meal"]]) >= (d, order[e["meal"]]):
                        errors.append(issue("leftovers", e["ref"], f"{name} are not there yet: {ref} comes later"))
                    else:
                        errors.append(issue("leftovers", e["ref"],
                                            f"{ref} makes no leftovers: it cooks {number(target['cook'])} servings "
                                            f"and eats {number(target['servings'])}; raise its cook"))
                    continue
            if not is_done:
                if use_by(cat, lot) < d:
                    errors.append(issue("leftovers", e["ref"], f"{name} spoil after {use_by(cat, lot)}; this meal "
                                                               f"is on {d}"))
                if lot["servings"] + EPS < e["servings"]:
                    errors.append(issue("leftovers", e["ref"],
                                        f"eats {number(e['servings'])} servings of {name}, but only "
                                        f"{number(max(lot['servings'], 0))} are left"))
                lot["servings"] = round(lot["servings"] - e["servings"], 4)
            recipe = cat["recipes"][lot["recipe"]]
            rec["recipe"] = lot["recipe"]
            per_srv = recipe_serving(cat, recipe)
            rec["nutrition"] = {k: v * e["portion"] for k, v in per_srv.items()}
            rec["member_nutrition"] = {mid: {k: v * p for k, v in per_srv.items()} for mid, p in m_portions.items()}
        elif e["kind"] == "items":
            whole = zero()
            for it in e["items"]:
                food = cat["foods"][it["item"]]
                rec["ingredients"].append({**it, "staple": bool(food.get("staple"))})
                if not it["optional"]:
                    if not is_done:
                        take(rec, it["item"], it["amount"])
                    add_nutrition(whole, nutrition(cat, it["item"], it["amount"]))
            rec["nutrition"] = {k: v * e["portion"] / e["servings"] for k, v in whole.items()}
            rec["member_nutrition"] = {mid: {k: v * p / e["servings"] for k, v in whole.items()}
                                       for mid, p in m_portions.items()}
        else:
            rec["out"] = e["out"]
        res["records"].append(rec)

    for key, least in (profile.get("keep") or {}).items():
        try:
            item = resolve(cat, key)
        except InputError as error:
            errors.append(issue("profile", f"keep {key}", str(error)))
            continue
        food = cat["foods"][item]
        if food.get("staple"):
            continue
        have = sum(lot["amount"] for lot in sim["lots"] if lot.get("item") == item and use_by(cat, lot) >= end)
        if have + EPS < least:
            packs = math.ceil((least - have) / food["buy"]["amount"] - 1e-9)
            add_lot(cat, sim, shop, item, packs * food["buy"]["amount"], food["storage"], bought=True)
            purchases.append({"item": item, "packs": packs, "freeze": False, "late": None, "first": None,
                              "keep": least})

    for lot in sim["lots"]:
        amount = lot["servings"] if is_leftover(lot) else lot["amount"]
        crumb = 0.25 if is_leftover(lot) else waste_crumb(cat["foods"][lot["item"]])
        if amount < crumb or lot["storage"] == "freezer" or not perishable(cat, lot):
            continue
        ub = use_by(cat, lot)
        if start <= ub < end:
            warnings.append(issue("waste", lot_label(lot),
                                  f"{lot_amount(cat, lot)} of {lot_name(cat, lot)} spoils after {ub} and the plan "
                                  "does not use it"))

    res["grocery"] = grocery_lines(cat, purchases, sim.get("out", []), staples_needed)
    res["staples_out"] = [{"item": s, "name": cat["foods"][s]["name"] if s in cat["foods"] else s,
                           "needed": staples_needed.get(s)} for s in sim.get("out", [])]
    for lot_id, uses in used.items():
        lot = initial[lot_id]
        res["used"].append({"lot": lot_id, "name": lot_name(cat, lot), "amount": lot_amount(cat, lot),
                            "uses": [{"date": d, "meal": m, "amount": fmt(cat, lot["item"], a)} for d, m, a in uses]})
    res["used"].sort(key=lambda u: u["lot"])
    for lot in priority(cat, [x for x in sim["lots"] if (x["servings"] if is_leftover(x) else x["amount"]) > EPS]):
        res["left"].append({"lot": lot_label(lot), "name": lot_name(cat, lot), "amount": lot_amount(cat, lot),
                            "use_by": use_by(cat, lot), "status": status(cat, lot, end)})


def waste_crumb(food) -> float:
    """Less than this left of a food is not counted as waste."""
    return 0.5 if food["unit"] == "each" else max(15, 0.05 * food["buy"]["amount"])


def grocery_lines(cat, purchases, out, staples_needed) -> list:
    lines = {}
    for p in purchases:
        food = cat["foods"][p["item"]]
        line = lines.setdefault((p["item"], bool(p["late"])), {
            "item": p["item"], "name": food["name"], "section": food.get("section", "pantry"),
            "label": food["buy"].get("label", ""), "buy": food["buy"]["amount"], "unit": food["unit"],
            "packs": 0, "freeze_packs": 0, "first": None, "late": [], "keep": None, "staple": False})
        line["packs"] += p["packs"]
        if p["freeze"]:
            line["freeze_packs"] += p["packs"]
        if p["late"]:
            line["late"].append(p["late"])
        if p["keep"]:
            line["keep"] = p["keep"]
        if p["first"] and (line["first"] is None or p["first"] < line["first"]):
            line["first"] = p["first"]
    for item in out:
        food = cat["foods"].get(item)
        if food is None:
            continue
        lines[(item, False)] = {"item": item, "name": food["name"], "section": food.get("section", "pantry"),
                       "label": food["buy"].get("label", ""), "buy": food["buy"]["amount"], "unit": food["unit"],
                       "packs": 1, "freeze_packs": 0, "first": staples_needed.get(item), "late": [], "keep": None,
                       "staple": True}
    for line in lines.values():
        line["amount"] = line["packs"] * line["buy"]
    rank = {s: i for i, s in enumerate(SECTIONS)}
    return sorted(lines.values(), key=lambda x: (rank.get(x["section"], len(rank)), x["name"], bool(x["late"])))


def _weekly_summary(day_rows: list) -> dict:
    tracked = [row for row in day_rows if not row["out"]]
    base = tracked or day_rows
    n = len(base) or 1
    out = {
        "days": len(day_rows),
        "tracked_days": len(tracked),
        "avg_kcal": round(sum(row["kcal"] for row in base) / n, 1),
        "avg_protein": round(sum(row["protein"] for row in base) / n, 1),
        "avg_carbs": round(sum(row["carbs"] for row in base) / n, 1),
        "avg_fat": round(sum(row["fat"] for row in base) / n, 1),
        "avg_fiber": round(sum(row["fiber"] for row in base) / n, 1),
    }
    if base and "target" in base[0]:
        out["target_avg_kcal"] = round(sum(row["target"]["kcal"] for row in base) / n, 1)
        out["target_avg_protein"] = round(sum(row["target"]["protein"] for row in base) / n, 1)
    return out


def day_warnings(res, profile=None):
    by_day = defaultdict(list)
    for rec in res["records"]:
        by_day[rec["date"]].append(rec)
    members = profile_members(profile) if profile else []
    res["member_days"] = {m["id"]: [] for m in members}
    d = res["start"]
    while d <= res["end"]:
        recs = by_day[d]
        total = zero()
        for rec in recs:
            add_nutrition(total, rec["nutrition"])
        out = any(rec["kind"] == "out" for rec in recs)
        has_flex = any(rec.get("flex") for rec in recs)
        dt = day_targets(profile, d) if profile else {**res["targets"], "day_type": "standard"}
        res["days"].append({"date": d, "out": out, "flex": has_flex, "day_type": dt["day_type"],
                            "target": dt, **total})
        if not out and not has_flex:
            if abs(total["kcal"] - dt["kcal"]) > 0.10 * dt["kcal"]:
                res["warnings"].append(issue("calories", d.isoformat(),
                                             f"{round(total['kcal'])} kcal is outside 10% of the target "
                                             f"{dt['kcal']} ({round(0.9 * dt['kcal'])} to {round(1.1 * dt['kcal'])})"))
            if total["protein"] < 0.9 * dt["protein"]:
                res["warnings"].append(issue("protein", d.isoformat(),
                                             f"{round(total['protein'])} g protein is below 90% of the target "
                                             f"{dt['protein']} g (at least {round(0.9 * dt['protein'])} g)"))
        for m in members:
            mid = m["id"]
            mtotal = zero()
            for rec in recs:
                mn = (rec.get("member_nutrition") or {}).get(mid)
                if mn:
                    add_nutrition(mtotal, mn)
            mdt = day_targets(profile, d, member_id=mid)
            res["member_days"][mid].append({"date": d, "out": out, "flex": has_flex,
                                            "day_type": mdt["day_type"], "target": mdt, **mtotal})
        d += timedelta(days=1)

    flex_used = sum(1 for rec in res["records"] if rec["kind"] == "out" or rec.get("flex"))
    fb = flex_budget(profile) if profile else None
    flex_allowed = fb.get("weekly_flex_meals") if fb and is_number(fb.get("weekly_flex_meals")) else None
    if flex_allowed is not None and flex_used > flex_allowed:
        res["warnings"].append(issue(
            "flex",
            f"{res['start']} to {res['end']}",
            f"{flex_used} flex/out meals planned, exceeding weekly_flex_meals ({number(flex_allowed)})",
        ))
    res["weekly"] = {
        "owner": _weekly_summary(res["days"]),
        "members": {mid: _weekly_summary(rows) for mid, rows in res["member_days"].items()},
        "flex_used": flex_used,
        "flex_allowed": flex_allowed,
        "rule": fb.get("rule") if fb else None,
    }


def variety(cat, profile, res):
    """Time and variety warnings over the cooked meals."""
    warnings = res["warnings"]
    cooked = [r for r in res["records"] if r["kind"] == "recipe"]
    ap_ids = autopilot_recipes(profile)

    def is_autopilot(rec) -> bool:
        return bool(rec.get("autopilot")) or rec.get("recipe") in ap_ids

    for rec in cooked:
        minutes = cat["recipes"][rec["recipe"]]["minutes"]
        spent = minutes["active"] if minutes.get("ahead") else minutes["total"]
        what = "active minutes (made ahead)" if minutes.get("ahead") else "minutes"
        limit = meal_minutes(profile, rec["meal"], rec["date"])
        if limit is not None and spent > limit:
            warnings.append(issue("time", rec["ref"], f"{rec['recipe']} takes {spent} {what}; the profile gives "
                                                      f"{rec['meal']} {limit} minutes on {rec['date']:%A}"))
    counts = defaultdict(list)
    for rec in cooked:
        if not is_autopilot(rec):
            counts[rec["recipe"]].append(rec["ref"])
    for rid, refs in counts.items():
        if len(refs) > 1:
            warnings.append(issue("variety", refs[1], f"{rid} is cooked {len(refs)} times ({', '.join(refs)})"))
    run = []
    for rec in cooked:
        if is_autopilot(rec):
            continue
        cuisine = cat["recipes"][rec["recipe"]]["cuisine"]
        run = run + [rec] if run and cat["recipes"][run[-1]["recipe"]]["cuisine"] == cuisine else [rec]
        if len(run) == 3:
            warnings.append(issue("variety", rec["ref"], f"three cooked meals in a row are {cuisine}: "
                                                         + ", ".join(r["ref"] for r in run)))
    proteins = defaultdict(set)
    for rec in cooked:
        if is_autopilot(rec):
            continue
        protein = cat["recipes"][rec["recipe"]]["protein"]
        if protein != "none":
            proteins[protein].add(rec["date"])
    for protein, dates in sorted(proteins.items()):
        streak = 0
        d = res["start"]
        while d <= res["end"]:
            streak = streak + 1 if d in dates else 0
            if streak == 3:
                warnings.append(issue("variety", d.isoformat(),
                                      f"{protein} on three days in a row ({d - timedelta(days=2)} to {d})"))
            d += timedelta(days=1)


# ---- the report ----------------------------------------------------------------------------------------------

def servings_text(n) -> str:
    return f"{number(n)} serving{'' if abs(n - 1) < EPS else 's'}"


def nutrition_line(n: dict) -> str:
    return (f"{round(n['kcal'])} kcal · {round(n['protein'])} g protein · {round(n['carbs'])} g carbs · "
            f"{round(n['fat'])} g fat · {round(n['fiber'])} g fiber")


def issue_text(i: dict) -> str:
    return f"[{i['rule']}] {i['where']}: {i['message']}"


def grocery_text(line: dict) -> str:
    label = f" {line['label']}" if line["label"] else ""
    text = f"{line['name']}: {line['packs']} ×{label}"
    if line["unit"] != "each":
        text += f" ({number(line['amount'])} {line['unit']})"
    if line["staple"]:
        text += ", staple that is out" + (f", needed {short_day(line['first'])}" if line["first"] else "")
        return text
    if line["first"]:
        text += f", first needed {short_day(line['first'])}"
    if line["keep"]:
        text += f", tops up the stock to {number(line['keep'])}"
    if line["freeze_packs"]:
        text += f", freeze {line['freeze_packs']} on the shop day"
    for earliest, last in line["late"]:
        text += f", buy it between {short_day(earliest)} and {short_day(last)}, not on the shop day"
    return text


def report_text(res, plan_name="plan") -> str:
    out = []
    if "start" in res:
        out.append(f"{plan_name}: {res['start']} to {res['end']}, shop on {res['shop']}")
    out.append(f"ERRORS ({len(res['errors'])})")
    out += [f"  {issue_text(i)}" for i in res["errors"]]
    out.append(f"WARNINGS ({len(res['warnings'])})")
    out += [f"  {issue_text(i)}" for i in res["warnings"]]
    if "start" not in res:
        return "\n".join(out) + "\n"
    out.append("SUMMARY")
    t = res.get("targets")
    if t:
        out.append(f"Targets per day: {t['kcal']} kcal, {t['protein']} g protein ({t['how']})")
    out.append(f"  {'day':<10} {'kcal':>12} {'protein':>12} {'carbs':>6} {'fat':>5} {'fiber':>6}")
    has_v2 = bool(res.get("member_days") or (res.get("weekly") or {}).get("flex_allowed") is not None
                  or any(day.get("day_type", "standard") != "standard" for day in res["days"]))
    for day in res["days"]:
        dt = day.get("target") or t
        if dt:
            kcal = f"{round(day['kcal'])} ({round(100 * day['kcal'] / dt['kcal'])}%)"
            protein = f"{round(day['protein'])} ({round(100 * day['protein'] / dt['protein'])}%)"
        else:
            kcal, protein = str(round(day["kcal"])), str(round(day["protein"]))
        notes = []
        if day.get("day_type", "standard") != "standard":
            notes.append(f"[{day['day_type']}]")
        if day["out"]:
            notes.append("(a meal out)")
        elif day.get("flex"):
            notes.append("(flex meal)")
        note = ("  " + " ".join(notes)) if notes else ""
        out.append(f"  {short_day(day['date']):<10} {kcal:>12} {protein:>12} {round(day['carbs']):>6} "
                   f"{round(day['fat']):>5} {round(day['fiber']):>6}{note}")
    if has_v2 and res.get("weekly"):
        weekly = res["weekly"]
        if weekly.get("members"):
            out.append("Household weekly averages (tracked days):")
            for mid, summary in weekly["members"].items():
                out.append(f"  {mid:<12} {round(summary['avg_kcal'])} kcal/day (target {round(summary['target_avg_kcal'])}), "
                           f"{round(summary['avg_protein'])} g protein/day (target {round(summary['target_avg_protein'])} g)")
        if weekly.get("flex_allowed") is not None:
            rule_txt = f" ({weekly['rule']})" if weekly.get("rule") else ""
            out.append(f"Flex budget{rule_txt}: {weekly['flex_used']} of {number(weekly['flex_allowed'])} flex/out meals used")
    out.append("Pantry lots the plan uses:")
    for u in res["used"]:
        uses = "; ".join(f"{x['amount']} on {short_day(x['date'])} {x['meal']}" for x in u["uses"])
        out.append(f"  lot {u['lot']} {u['name']} ({u['amount']}): {uses}")
    if not res["used"]:
        out.append("  none")
    out.append(f"Grocery list ({len(res['grocery'])} items):")
    section = None
    for line in res["grocery"]:
        if line["section"] != section:
            section = line["section"]
            out.append(f"  {SECTION_TITLES.get(section, section)}")
        out.append(f"    {grocery_text(line)}")
    out.append("Staples that are out: " + (", ".join(
        s["name"] + (f" (needed {short_day(s['needed'])})" if s["needed"] else "") for s in res["staples_out"])
        or "none"))
    out.append(f"Left in the pantry at the end ({short_day(res['end'])}):")
    for lot in res["left"]:
        out.append(f"  {lot['name']} ({lot['lot']}): {lot['amount']}, use by {lot['use_by']}, {lot['status']}")
    if not res["left"]:
        out.append("  nothing")
    return "\n".join(out) + "\n"


def to_json(res) -> str:
    keep = {k: v for k, v in res.items()}
    return json.dumps(keep, indent=2, default=lambda x: x.isoformat() if isinstance(x, date) else str(x)) + "\n"


# ---- pantry coverage, the brief and `recipe check` ------------------------------------------------------------

def priority_lots(cat, pantry, day: date, end: date) -> list:
    """The lots to use first: good on the day, and use-soon, peak, or spoiling by the end of the week."""
    lots = []
    for lot in priority(cat, pantry["lots"]):
        if is_leftover(lot) or cat["foods"][lot["item"]].get("staple"):
            continue
        state = status(cat, lot, day)
        if state != "expired" and (state in ("use-soon", "peak") or use_by(cat, lot) <= end):
            lots.append(lot)
    return lots


def coverage(cat, pantry, recipe, day: date, factor: float = 1.0) -> list:
    """What the pantry gives each counted food of a recipe on a day: [{item, need, lots: [(lot, amount)], short}].
    Staples and optional foods are not counted."""
    sim = copy.deepcopy(pantry)
    lines = []
    for ing in recipe["ingredients"]:
        food = cat["foods"][ing["item"]]
        if ing.get("optional") or food.get("staple"):
            continue
        need = ingredient_amount(cat, ing, factor)
        taken, short = draw(cat, sim, ing["item"], need, day)
        lines.append({"item": ing["item"], "need": need, "lots": [(lot["id"], part) for lot, part in taken],
                      "short": short})
    return lines


def recipe_report(cat, profile, pantry, recipe, file_id, day, criteria=None, servings=None, days=7,
                  equipment=None) -> dict:
    """The checks and summary of one recipe: the rules of a recipe, the profile's restrictions, the criteria.
    Priority lots are counted over `days` days from `day`."""
    criteria = criteria or {}
    where = recipe.get("id", file_id) if isinstance(recipe, dict) else file_id
    problems = [issue(rule, "profile", message) for rule, message in profile_problems(cat, profile)]
    problems += [issue(rule, where, message) for rule, message in recipe_problems(cat, recipe, profile, file_id)]
    res = {"errors": problems, "warnings": [], "recipe": recipe, "day": day}
    if problems:
        return res
    rid = recipe["id"]
    if equipment is not None:
        miss = missing_equipment(cat, recipe, owned_equipment(cat, equipment))
        res["missing_equipment"] = miss
        if miss:
            res["warnings"].append(issue("equipment", rid,
                                         f"needs equipment not in kitchen/equipment.json: {', '.join(miss)}"))
    serving = recipe_serving(cat, recipe)
    res["serving"] = serving
    if "min_protein" in criteria and serving["protein"] + EPS < criteria["min_protein"]:
        problems.append(issue("criteria", rid, f"{serving['protein']:.1f} g protein per serving is below "
                                               f"{number(criteria['min_protein'])} g"))
    if "kcal" in criteria:
        lo, hi = criteria["kcal"]
        if not lo - EPS <= serving["kcal"] <= hi + EPS:
            problems.append(issue("criteria", rid, f"{round(serving['kcal'])} kcal per serving is outside "
                                                   f"{number(lo)} to {number(hi)}"))
    if "max_minutes" in criteria and recipe["minutes"]["total"] > criteria["max_minutes"]:
        problems.append(issue("criteria", rid, f"{recipe['minutes']['total']} minutes in total is more than "
                                               f"{number(criteria['max_minutes'])}"))
    items = {ing["item"] for ing in recipe["ingredients"] if not ing.get("optional")}
    for food in criteria.get("uses", []):
        if food not in items:
            problems.append(issue("criteria", rid, f"it does not use {food}"))
    if "meal" in criteria and criteria["meal"] not in recipe["meals"]:
        problems.append(issue("criteria", rid, f"meals {', '.join(recipe['meals'])} does not include "
                                               f"{criteria['meal']}"))
    servings = servings or recipe["servings"]
    factor = servings / recipe["servings"]
    rescue = {lot["id"] for lot in priority_lots(cat, pantry, day, day + timedelta(days=days - 1))}
    lots = {lot["id"]: lot for lot in pantry["lots"]}
    res.update(servings=servings, coverage=coverage(cat, pantry, recipe, day, factor),
               staples=[ing["item"] for ing in recipe["ingredients"]
                        if cat["foods"][ing["item"]].get("staple") and not ing.get("optional")],
               out=[ing["item"] for ing in recipe["ingredients"] if ing["item"] in pantry.get("out", [])])
    res["rescues"] = sorted({lot_id for line in res["coverage"] for lot_id, _ in line["lots"] if lot_id in rescue})
    res["lots"] = lots
    return res


def recipe_report_text(cat, res) -> str:
    out = [f"ERRORS ({len(res['errors'])})"] + [f"  {issue_text(i)}" for i in res["errors"]]
    if res.get("warnings"):
        out += [f"WARNINGS ({len(res['warnings'])})"] + [f"  {issue_text(i)}" for i in res["warnings"]]
    if "serving" not in res:
        return "\n".join(out) + "\n"
    recipe = res["recipe"]
    out.append("SUMMARY")
    out.append(f"{recipe['id']}: {recipe['name']}. Serves {number(recipe['servings'])}, "
               f"{recipe['minutes']['total']} minutes ({recipe['minutes']['active']} active), "
               f"{recipe['cuisine']}, {recipe['protein']}, keeps {recipe['keeps_days']} days")
    if recipe.get("equipment"):
        miss = res.get("missing_equipment") or []
        eq_note = f" (missing: {', '.join(miss)})" if miss else ""
        out.append(f"Equipment: {', '.join(recipe['equipment'])}{eq_note}")
    out.append(f"Per serving: {nutrition_line(res['serving'])}")
    out.append(f"Pantry on {res['day']} for {number(res['servings'])} servings:")
    for line in res["coverage"]:
        need = fmt(cat, line["item"], line["need"])
        parts = [f"lot {lot_id} {fmt(cat, line['item'], amount)}" for lot_id, amount in line["lots"]]
        if line["short"]:
            parts.append(f"buy {fmt(cat, line['item'], line['short'])}")
        out.append(f"  {line['item']} {need}: {', '.join(parts)}")
    rescued = [f"lot {i} {lot_name(cat, res['lots'][i])} (use by {use_by(cat, res['lots'][i])})"
               for i in res["rescues"]]
    out.append("Priority lots it uses: " + (", ".join(rescued) or "none"))
    out.append("Staples: " + (", ".join(res["staples"]) or "none")
               + (f" (out: {', '.join(res['out'])})" if res["out"] else ""))
    return "\n".join(out) + "\n"


def brief(cat, profile, pantry, log, start: date, days: int = 7, equipment=None, defaults=None) -> str:
    end = start + timedelta(days=days - 1)
    refuse_profile(cat, profile)
    t = targets(profile)
    owned = owned_equipment(cat, equipment)
    out = [f"# Brief: {start} to {end}", ""]
    out.append("## Targets and rules")
    out.append(f"- Targets per day (the owner only): {t['kcal']} kcal, {t['protein']} g protein ({t['how']}).")
    out.append(f"- People at each meal: {profile.get('people', 1)} (one serving each).")
    members = profile_members(profile)
    if members:
        parts = []
        for m in members:
            mt = m.get("targets") or {}
            tr = m.get("training_day_targets")
            rs = m.get("rest_day_targets")
            if isinstance(tr, dict) and isinstance(rs, dict):
                t_txt = f"training {tr['kcal']} kcal/{tr['protein']}g P, rest {rs['kcal']} kcal/{rs['protein']}g P"
            elif isinstance(mt, dict) and "kcal" in mt and "protein" in mt:
                t_txt = f"{mt['kcal']} kcal/{mt['protein']}g P"
            else:
                t_txt = f"{t['kcal']} kcal/{t['protein']}g P"
            p_txt = f", portion {number(m['portion'])}" if is_number(m.get("portion")) else ""
            parts.append(f"{m.get('name', m['id'])} ({m['id']}{p_txt}: {t_txt})")
        out.append(f"- Household members: {'; '.join(parts)}.")
    if isinstance(profile.get("training_days"), list) and profile["training_days"]:
        tdays = [d.capitalize() for d in profile["training_days"] if isinstance(d, str)]
        out.append(f"- Training days: {', '.join(tdays)}.")
    ap = autopilot_recipes(profile)
    if ap:
        out.append(f"- Autopilot recipes (repeat freely without variety warnings): {', '.join(sorted(ap))}.")
    fb = flex_budget(profile)
    if fb and is_number(fb.get("weekly_flex_meals")):
        rule_txt = f" ({fb['rule']})" if fb.get("rule") else ""
        out.append(f"- Flex budget{rule_txt}: up to {number(fb['weekly_flex_meals'])} flex/out meals per week.")
    shop = profile.get("shop") or {}
    out.append(f"- Shop day: {shop.get('day', 'not set')} at {shop.get('time', '10:00')}.")
    all_allergies, all_avoid = household_restrictions(profile)
    out.append(f"- Avoid: {', '.join(all_avoid) or 'nothing'}. "
               f"Allergies: {', '.join(all_allergies) or 'none'}. "
               f"Heat: {profile.get('heat', 'mild')}.")
    out.append(f"- Cuisines the owner likes: {', '.join(profile.get('cuisines') or []) or 'any'}.")
    keep = profile.get("keep") or {}
    out.append(f"- Keep in stock: {', '.join(f'{k} {number(v)}' for k, v in keep.items()) or 'nothing'}.")
    if owned is not None:
        preset = f"preset {equipment['preset']}; " if equipment.get("preset") else ""
        out.append(f"- Equipment ({preset}{len(owned)} items): {', '.join(sorted(owned)) or 'none'}.")
    food_defaults = (defaults or {}).get("food") or {}
    if food_defaults:
        pairs = ", ".join(f"{k} -> {v}" for k, v in sorted(food_defaults.items()))
        out.append(f"- Household food defaults: {pairs}.")
    out.append("")
    out.append("## Meals to plan")
    wanted = plan_meals(profile)
    out.append("| Day | " + " | ".join(wanted) + " |")
    out.append("|---|" + "---|" * len(wanted))
    for i in range(days):
        d = start + timedelta(days=i)
        cells = []
        for meal in wanted:
            minutes = meal_minutes(profile, meal, d)
            cells.append(meal_time(profile, meal) + (f", {minutes} min" if minutes is not None else ""))
        out.append(f"| {short_day(d)} | " + " | ".join(cells) + " |")
    out.append("")

    good = [lot for lot in pantry["lots"] if not is_leftover(lot) and status(cat, lot, start) != "expired"]
    ordered = ([lot for lot in priority(cat, good) if status(cat, lot, start) == "peak"]
               + [lot for lot in priority(cat, good) if status(cat, lot, start) != "peak"])
    urgent = {lot["id"] for lot in priority_lots(cat, pantry, start, end)}
    out.append(f"## Pantry by priority (status on {start})")
    for lot in ordered:
        flag = " · PRIORITY" if lot["id"] in urgent else ""
        out.append(f"- lot {lot['id']} · {lot['item']} · {lot_amount(cat, lot)} · {lot['storage']} · "
                   f"use by {use_by(cat, lot)} · {status(cat, lot, start)}{flag}")
    if not ordered:
        out.append("- empty")
    expired = [lot for lot in pantry["lots"] if not is_leftover(lot) and status(cat, lot, start) == "expired"]
    if expired:
        out.append("- Expired, do not plan: " + ", ".join(f"lot {lot['id']} {lot['item']}" for lot in expired))
    out.append("- Staples that are out: " + (", ".join(pantry.get("out", [])) or "none"))
    out.append("")
    out.append("## Leftovers on hand")
    leftovers = [lot for lot in priority(cat, pantry["lots"]) if is_leftover(lot)]
    for lot in leftovers:
        out.append(f"- lot {lot['id']} · {lot['recipe']} · {lot_amount(cat, lot)} · use by {use_by(cat, lot)} · "
                   f"{status(cat, lot, start)}")
    if not leftovers:
        out.append("- none")
    out.append("")

    last, ratings = {}, defaultdict(list)
    recent = []
    for event in log:
        if event.get("event") == "cooked" and event.get("recipe"):
            d = parse_date(event["date"])
            if d < start and (event["recipe"] not in last or d > last[event["recipe"]]):
                last[event["recipe"]] = d
            if start - timedelta(days=14) <= d < start:
                recent.append((d, event.get("meal") or "", event["recipe"]))
        elif event.get("event") == "rated" and event.get("recipe"):
            ratings[event["recipe"]].append(event["score"])
    out.append("## Cooked in the last 14 days")
    for d, meal, rid in sorted(recent):
        out.append(f"- {short_day(d)} {meal} {rid}".replace("  ", " "))
    if not recent:
        out.append("- nothing")
    if ratings:
        out.append("- Average ratings: " + ", ".join(f"{rid} {sum(s) / len(s):.1f} ({len(s)})"
                                                    for rid, s in sorted(ratings.items())))
    out.append("")

    ranked, blocked, broken = [], [], []
    for rid, recipe in cat["recipes"].items():
        problems = recipe_problems(cat, recipe, profile, rid)
        if any(rule in ("allergy", "avoid") for rule, _ in problems):
            blocked.append(f"{rid} ({'; '.join(m for r, m in problems if r in ('allergy', 'avoid'))})")
            continue
        if problems:
            broken.append(f"{rid} ({problems[0][1]})")
            continue
        lines = coverage(cat, pantry, recipe, start)
        share = sum(1 for line in lines if not line["short"]) / len(lines) if lines else 1.0
        uses = sorted({lot_id for line in lines for lot_id, _ in line["lots"] if lot_id in urgent})
        rating = sum(ratings[rid]) / len(ratings[rid]) if ratings.get(rid) else None
        cooked_on = last.get(rid)
        miss_eq = missing_equipment(cat, recipe, owned) if owned is not None else []
        score = (2.0 * len(uses) + 1.5 * share + (0.3 * (rating - 3) if rating is not None else 0)
                 - (1.0 if cooked_on and (start - cooked_on).days <= 7 else 0) + (0.2 if not cooked_on else 0)
                 - (2.0 if miss_eq else 0))
        ranked.append((score, rid, recipe, lines, share, uses, rating, cooked_on, miss_eq))
    ranked.sort(key=lambda r: (-r[0], r[1]))
    lots = {lot["id"]: lot for lot in pantry["lots"]}
    out.append("## Recipe library, ranked")
    out.append("score = 2.0 × priority lots used + 1.5 × pantry share + 0.3 × (rating − 3) − 1.0 if cooked in the "
               "last 7 days + 0.2 if never cooked. A guide, not a rule.")
    out.append("")
    for score, rid, recipe, lines, share, uses, rating, cooked_on, miss_eq in ranked:
        serving = recipe_serving(cat, recipe)
        missing = [line["item"] for line in lines if line["short"] and not line["lots"]]
        partly = [f"{line['item']} (" + ", ".join(f"lot {i}" for i, _ in line["lots"])
                  + f" gives {fmt(cat, line['item'], line['need'] - line['short'])} of "
                  f"{fmt(cat, line['item'], line['need'])}; buy the rest)"
                  for line in lines if line["short"] and line["lots"]]
        out.append(f"### {rid} (score {score:.1f})")
        out.append(f"- {recipe['name']}. Meals: {', '.join(recipe['meals'])}. Serves {number(recipe['servings'])}, "
                   f"{recipe['minutes']['total']} min ({recipe['minutes']['active']} active), {recipe['cuisine']}, "
                   f"{recipe['protein']}, keeps {recipe['keeps_days']} days.")
        out.append(f"- Per serving: {nutrition_line(serving)}.")
        out.append(f"- Pantry covers {sum(1 for line in lines if not line['short'])} of {len(lines)} counted foods"
                   + (f"; to buy: {', '.join(missing)}" if missing else "")
                   + (f"; partly in the pantry: {'; '.join(partly)}" if partly else "") + ".")
        out.append("- Priority lots: " + (", ".join(f"lot {i} {lots[i]['item']}" for i in uses) or "none") + ".")
        if miss_eq:
            out.append(f"- Missing equipment: {', '.join(miss_eq)}.")
        out.append(f"- Last cooked: {cooked_on or 'never'}. Rating: "
                   + (f"{rating:.1f} ({len(ratings[rid])})" if rating is not None else "not rated") + ".")
    if blocked:
        out.append("")
        out.append("Not allowed by the profile, never plan: " + "; ".join(blocked) + ".")
    if broken:
        out.append("")
        out.append("Recipes with errors, do not plan: " + "; ".join(broken) + ".")
    out.append("")
    out.append("## Gaps")
    used_items = {ing["item"] for _, _, recipe, *_ in ranked for ing in recipe["ingredients"]
                  if not ing.get("optional")}
    gaps = [lot for lot in priority_lots(cat, pantry, start, end) if lot["item"] not in used_items]
    for lot in gaps:
        out.append(f"- lot {lot['id']} · {lot['item']} · {lot_amount(cat, lot)} · use by {use_by(cat, lot)} · "
                   f"{status(cat, lot, start)}: no library recipe uses it.")
    if not gaps:
        out.append("- none: every priority lot has a library recipe.")
    return "\n".join(out) + "\n"


# ---- build: grocery.md, menu.md, week.ics ---------------------------------------------------------------------

def grocery_md(res) -> str:
    out = [f"# Grocery list: {res['start']} to {res['end']}", "",
           f"Shop on {long_day(res['shop'])}. {len(res['grocery'])} items.", ""]
    section = None
    for line in res["grocery"]:
        if line["section"] != section:
            section = line["section"]
            out += ([""] if out[-1] else []) + [f"## {SECTION_TITLES.get(section, section)}", ""]
        out.append(f"- [ ] {grocery_text(line)}")
    if not res["grocery"]:
        out.append("Nothing to buy: the pantry covers the week.")
    return "\n".join(out) + "\n"


def one_piece(name: str) -> str:
    """'lemons' -> 'lemon', 'eggs, large' -> 'egg, large': the name of a food for one piece."""
    head, sep, rest = name.partition(",")
    words = head.split()
    if words:
        words[-1] = singular(words[-1])
    return " ".join(words) + sep + rest


def ingredient_text(cat, ing) -> str:
    name = cat["foods"][ing["item"]]["name"]
    amount = friendly(ing["recipe_amount"], ing["unit"])
    if ing["unit"] == "each":
        text = f"{amount} × {one_piece(name) if ing['recipe_amount'] <= 1 + EPS else name}"
    else:
        text = f"{amount} {name}"
    return text + (" (optional)" if ing["optional"] else "")


def upper_first(text: str) -> str:
    return text[:1].upper() + text[1:]


def amount_arg(cat, item, amount) -> str:
    unit = cat["foods"][item]["unit"]
    return number(round(amount, 2)) if unit == "each" else f"{number(round(amount))}{unit}"


def thaw_text(cat, t) -> str:
    name = cat["foods"][t["item"]]["name"]
    amount = fmt(cat, t["item"], t["amount"])
    if t["bought"]:
        return f"move {amount} {name} (bought and frozen on the shop day) to the fridge"
    command = f"pantry move {t['lot']} fridge"
    if not t["whole"]:
        command += f" --amount {amount_arg(cat, t['item'], t['amount'])}"
    return f"move {amount} {name} from lot {t['lot']} to the fridge: `{command}`"


def meal_title(cat, rec) -> str:
    if rec["kind"] in ("recipe", "leftovers"):
        name = cat["recipes"][rec["recipe"]]["name"]
        return name if rec["kind"] == "recipe" else f"leftovers of {rec['leftovers']}: {name}"
    if rec["kind"] == "items":
        return rec.get("name") or ", ".join(cat["foods"][i["item"]]["name"] for i in rec["ingredients"])
    return f"out: {rec['out']}"


def visible_ingredients(cat, profile, rec):
    return [ing for ing in rec["ingredients"]
            if not (ing["optional"] and restricted(profile, cat["foods"][ing["item"]]))]


def menu_md(cat, profile, res) -> str:
    t = res["targets"]
    out = [f"# Menu: {res['start']} to {res['end']}", ""]
    if res.get("notes"):
        out += [res["notes"], ""]
    if t:
        out += [f"Targets per day: {t['kcal']} kcal, {t['protein']} g protein.", ""]
    days = {day["date"]: day for day in res["days"]}
    for i in range((res["end"] - res["start"]).days + 1):
        d = res["start"] + timedelta(days=i)
        out += [f"## {long_day(d)}", ""]
        for rec in [r for r in res["records"] if r["date"] == d]:
            logged = " (logged)" if rec["done"] else ""
            out += [f"### {rec['meal'].capitalize()}, {rec['time']}: {meal_title(cat, rec)}{logged}", ""]
            if rec["kind"] == "out":
                continue
            if rec["kind"] == "recipe":
                recipe = cat["recipes"][rec["recipe"]]
                extra = rec["cook"] - rec["servings"]
                begin = clock(rec["time"]) - recipe["minutes"]["total"]
                line = f"Cook {servings_text(rec['cook'])}"
                if extra > EPS:
                    keeps = rec["date"] + timedelta(days=recipe["keeps_days"])
                    line += (f": {number(rec['servings'])} now, {number(extra)} for leftovers "
                             f"(good until {short_day(keeps)})")
                if recipe["minutes"].get("ahead"):
                    line += (f". Make it ahead, the evening before: {recipe['minutes']['active']} minutes of work, "
                             f"{recipe['minutes']['total']} minutes in all.")
                else:
                    line += (f". {recipe['minutes']['total']} minutes, {recipe['minutes']['active']} active. "
                             f"Start at {begin // 60 % 24:02d}:{begin % 60:02d}.")
                out += [line, ""]
            for thaw in rec["thaw"]:
                out += [f"Thaw on {short_day(rec['cook_day'] - timedelta(days=1))} evening: "
                        f"{thaw_text(cat, thaw)}.", ""]
            if rec["why"]:
                out += [f"Why: {rec['why']}", ""]
            if rec["ingredients"]:
                out += [f"- {ingredient_text(cat, ing)}" for ing in visible_ingredients(cat, profile, rec)] + [""]
            if rec["kind"] == "recipe":
                out += [f"{n}. {step}" for n, step in enumerate(cat["recipes"][rec["recipe"]]["steps"], 1)] + [""]
            share = ("" if rec["portion"] == rec["servings"] == 1
                     else f" ({number(rec['portion'])} of {servings_text(rec['servings'])})")
            out += [f"Your portion{share}: {nutrition_line(rec['nutrition'])}", ""]
        day = days.get(d)
        if day:
            total = f"Day total: {nutrition_line(day)}"
            if t:
                total += (f" ({round(100 * day['kcal'] / t['kcal'])}% of kcal, "
                          f"{round(100 * day['protein'] / t['protein'])}% of protein)")
            out += [total + (", with a meal out" if day["out"] else ""), ""]
    return "\n".join(out).rstrip("\n") + "\n"


def ics_escape(text: str) -> str:
    return (text.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,")
            .replace("\r\n", "\\n").replace("\n", "\\n"))


def ics_fold(line: str) -> str:
    """Fold a content line at 75 octets (RFC 5545 3.1), never inside a UTF-8 character."""
    data = line.encode()
    parts = []
    limit = 75
    while len(data) > limit:
        cut = limit
        while data[cut] & 0xC0 == 0x80:
            cut -= 1
        parts.append(data[:cut])
        data = data[cut:]
        limit = 74
    parts.append(data)
    return "\r\n ".join(p.decode() for p in parts)


def ics_time(d: date, minutes: int) -> str:
    moment = datetime(d.year, d.month, d.day) + timedelta(minutes=minutes)
    return moment.strftime("%Y%m%dT%H%M%S")


def ics(cat, profile, res) -> str:
    stamp = f"{res['shop']:%Y%m%d}T000000Z"
    start = res["start"].isoformat()
    events = []

    def event(uid, d, begin, end, summary, description):
        events.append(["BEGIN:VEVENT", f"UID:{start}-{uid}@fond-nutrition", f"DTSTAMP:{stamp}",
                       f"DTSTART:{ics_time(d, begin)}", f"DTEND:{ics_time(d, end)}",
                       f"SUMMARY:{ics_escape(summary)}", f"DESCRIPTION:{ics_escape(description)}", "END:VEVENT"])

    if res["grocery"]:
        at = clock((profile.get("shop") or {}).get("time", "10:00"))
        event("shop", res["shop"], at, at + 60, f"Grocery shopping ({len(res['grocery'])} items)",
              "\n".join(f"- {grocery_text(line)}" for line in res["grocery"]))
    for rec in res["records"]:
        if rec["kind"] == "out":
            continue
        uid = f"{rec['date']}-{rec['meal']}"
        at = clock(rec["time"])
        title = meal_title(cat, rec)
        ingredients = [f"- {ingredient_text(cat, ing)}" for ing in visible_ingredients(cat, profile, rec)]
        portion = f"Your portion: {nutrition_line(rec['nutrition'])}"
        if rec["kind"] == "recipe":
            recipe = cat["recipes"][rec["recipe"]]
            steps = [f"{n}. {s}" for n, s in enumerate(recipe["steps"], 1)]
            extra = rec["cook"] - rec["servings"]
            head = f"Cook {servings_text(rec['cook'])}" + (
                f" ({number(rec['servings'])} now, {number(extra)} for leftovers)." if extra > EPS else ".")
            how = "\n".join([head, "", "Ingredients:", *ingredients, "", "Steps:", *steps, "", portion])
            if recipe["minutes"].get("ahead"):
                prep = 20 * 60
                event(f"{uid}-prep", rec["date"] - timedelta(days=1), prep, prep + max(recipe["minutes"]["active"], 5),
                      f"Make ahead for {rec['meal']} {short_day(rec['date'])}: {title}", how)
                event(uid, rec["date"], at, at + 15, f"{rec['meal'].capitalize()}: {title}", portion)
            else:
                event(uid, rec["date"], at - recipe["minutes"]["total"], at, f"Cook {rec['meal']}: {title}", how)
        else:
            event(uid, rec["date"], at, at + 15, f"{rec['meal'].capitalize()}: {title}",
                  "\n".join([*ingredients, portion] if ingredients else [portion]))
        if rec["thaw"]:
            event(f"{uid}-thaw", rec["cook_day"] - timedelta(days=1), 20 * 60, 20 * 60 + 15,
                  f"Thaw for {rec['meal']} {short_day(rec['date'])}",
                  "\n".join(upper_first(thaw_text(cat, t)) for t in rec["thaw"]) + f"\nFor {title}.")
    lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Fond//nutrition//EN", "CALSCALE:GREGORIAN",
             f"X-WR-CALNAME:{ics_escape(f'Fond meals {start}')}"]
    for e in events:
        lines += e
    lines.append("END:VCALENDAR")
    return "".join(ics_fold(line) + "\r\n" for line in lines)


def build(cat, profile, pantry, plan_file: Path, log=(), equipment=None) -> dict:
    plan = load_plan(plan_file)
    res = check(cat, profile, pantry, plan, log, plan_key(plan_file), equipment=equipment)
    folder = plan_path(plan_file).parent
    name = "/".join(plan_path(plan_file).parts[-3:])
    if res["errors"]:
        raise InputError(f"the plan has {len(res['errors'])} errors; run check and fix them first:\n"
                         + "\n".join(f"  {issue_text(i)}" for i in res["errors"]))
    (folder / "check.txt").write_text(report_text(res, name))
    (folder / "grocery.md").write_text(grocery_md(res))
    (folder / "menu.md").write_text(menu_md(cat, profile, res))
    (folder / "week.ics").write_bytes(ics(cat, profile, res).encode())
    return res
