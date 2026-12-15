"""Fond nutrition: the pantry, the plan checker, the grocery list, the calendar and the cooking log.

    python3 -I scripts/kitchen.py <command> ...      (run from nutrition/; see README.md, "Commands")

State is read from kitchen/ (FOND_KITCHEN overrides it) and reference data from data/ (FOND_DATA overrides it).
Exit code: 0 when the command worked, 1 when `check` or `recipe check` found errors, 2 for bad input.
"""
import argparse
import json
import sys
from datetime import date, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import catalog  # noqa: E402
import intake  # noqa: E402
import pantry as pt  # noqa: E402
import week  # noqa: E402
from catalog import EPS, InputError, fmt, number  # noqa: E402

PANTRY_MUTATIONS = ("add", "use", "discard", "open", "move", "set", "out", "restock")


def today() -> date:
    return date.today()


def the_date(text) -> date:
    return pt.parse_date(text) if text else today()


def say(lines):
    for line in lines:
        print(line)


def event(day: date, name: str, **fields) -> dict:
    return {"date": day.isoformat(), "event": name, **fields}


# ---- pantry -----------------------------------------------------------------------------------------------

def pantry_list(cat, pantry, day, show_all):
    lots = pt.priority(cat, pantry["lots"])
    lines = [f"Pantry on {day}: {len(lots)} lots"]
    for lot in lots:
        lines.append(f"  {lot['id']:>4}  {pt.lot_name(cat, lot)[:44]:<44} {pt.lot_amount(cat, lot):>12}  "
                     f"{lot['storage']:<8} use by {pt.use_by(cat, lot)}  {pt.status(cat, lot, day)}")
    if show_all:
        staples = sorted(f["id"] for f in cat["foods"].values() if f.get("staple"))
        lines.append("Staples (assumed on hand):")
        lines += [f"  {s:<30} {'OUT' if s in pantry['out'] else 'on hand'}" for s in staples]
        unknown = [s for s in pantry["out"] if s not in staples]
        if unknown:
            lines.append("Marked out but not staples in the catalog: " + ", ".join(unknown))
    return lines


def _split_food_and_level(text: str):
    """If text ends with a level word (e.g. 'spinach half', 'greek yogurt low'), return (food_text, level)."""
    parts = text.strip().split()
    if len(parts) >= 2:
        for take in (2, 1):
            if len(parts) > take:
                lvl = pt.parse_level(" ".join(parts[-take:]))
                if lvl is not None:
                    return " ".join(parts[:-take]), lvl
    return text.strip(), None


def pantry_add(cat, pantry, args, day, defaults=None):
    lines, events = [], []
    defaults_changed = False
    for text in args.items:
        food_text, amount, unit = catalog.split_food_amount(text)
        level = None
        if amount is None:
            cand_food, cand_lvl = _split_food_and_level(food_text)
            if cand_lvl is not None:
                try:
                    catalog.resolve(cat, cand_food, defaults=defaults)
                    food_text, level = cand_food, cand_lvl
                except InputError:
                    pass
        detail = catalog.resolve_detail(cat, food_text, defaults=defaults)
        item = detail["item"]
        food = cat["foods"][item]
        if detail.get("how") == "explicit" and detail.get("concept") and defaults is not None:
            tip = pt.record_choice(cat, defaults, detail["concept"], item)
            defaults_changed = True
            if tip:
                lines.append(tip)
        if food.get("staple"):
            if item in pantry["out"]:
                pantry["out"].remove(item)
                lines.append(f"{food['name']} is a staple: marked back in stock (staples are not counted in lots)")
                events.append(event(day, "restocked", item=item))
            else:
                lines.append(f"{food['name']} is a staple: it is assumed on hand and not counted; nothing added")
            continue
        extra = {}
        if level is not None:
            quantity = pt.level_amount(cat, item, level, defaults)
            extra["level"] = level
            extra["precision"] = "estimated"
        elif amount is None:
            quantity = pt.default_buy_amount(cat, item, defaults)
        else:
            quantity = catalog.convert(cat, item, amount, unit)
        place = args.storage or pt.default_storage(cat, item, defaults)
        pt.check_place(cat, item, place)
        use_by = pt.parse_date(args.use_by).isoformat() if args.use_by else None
        opened = day.isoformat() if (args.opened or (level in ("half", "low", "mostly-full")
                                                     and cat["shelf"]["classes"][food["shelf"]].get("opened"))) else None
        lot = pt.add_lot(cat, pantry, day, item, quantity, place, use_by=use_by, opened=opened, **extra)
        lines.append(f"lot {lot['id']}: {pt.lot_amount(cat, lot)} {food['name']} {pt.place_phrase(place)}, "
                     f"use by {pt.use_by(cat, lot)}"
                     + (" (the printed date does not count in the freezer)" if use_by and place == "freezer" else ""))
        events.append(event(day, "added", lot=lot["id"], item=item, amount=lot["amount"], unit=food["unit"],
                            storage=place))
    return lines, events, defaults_changed


def pantry_use(cat, pantry, words, day, defaults=None):
    food_text, amount, unit = catalog.split_food_amount(" ".join(words))
    if amount is None:
        raise InputError('give a food and an amount, like: pantry use eggs 2, or pantry use "chicken thighs" 1 lb')
    item = catalog.resolve(cat, food_text, defaults=defaults)
    food = cat["foods"][item]
    if food.get("staple"):
        raise InputError(f"{food['name']} is a staple and is not counted; use `pantry out {item}` when it runs out")
    quantity = catalog.convert(cat, item, amount, unit)
    taken, short = pt.draw(cat, pantry, item, quantity, day, good_only=False)
    lines = [f"took {fmt(cat, item, part)} {food['name']} from lot {lot['id']}"
             + (f" (left {fmt(cat, item, lot['amount'])})" if lot["amount"] > EPS else " (used up)")
             for lot, part in taken]
    if short:
        lines.append(f"short: the pantry had {fmt(cat, item, quantity - short)} of the {fmt(cat, item, quantity)}")
    ev = event(day, "used", item=item, amount=round(quantity - short, 4), unit=food["unit"],
               lots=[{"lot": lot["id"], "amount": round(part, 4)} for lot, part in taken])
    return lines, [ev]


def lot_quantity(cat, lot, words):
    """An amount typed for a lot: servings for leftovers, else a food amount in the lot's unit."""
    text = " ".join(words)
    if pt.is_leftover(lot):
        try:
            value = float(text)
        except ValueError:
            raise InputError(f'lot {lot["id"]} is leftovers: give a number of servings, not "{text}"') from None
        if value < 0:
            raise InputError("the servings cannot be less than 0")
        return value
    value, unit = catalog.parse_amount(text)
    return catalog.convert(cat, lot["item"], value, unit)


def pantry_discard(cat, pantry, args, day):
    lot = pt.find_lot(pantry, args.lot)
    key = "servings" if pt.is_leftover(lot) else "amount"
    whole = lot[key]
    quantity = lot_quantity(cat, lot, args.amount) if args.amount else whole
    if quantity > whole + EPS:
        raise InputError(f"lot {lot['id']} has only {pt.lot_amount(cat, lot)}")
    state = pt.status(cat, lot, day)
    name = pt.lot_name(cat, lot)
    lot[key] = round(whole - quantity, 4)
    if lot[key] <= EPS:
        pantry["lots"].remove(lot)
        line = f"discarded lot {lot['id']} ({name}), all of it"
    else:
        line = f"discarded part of lot {lot['id']} ({name}); left {pt.lot_amount(cat, lot)}"
    ev = event(day, "discarded", lot=lot["id"], status=state, **(
        {"recipe": lot["recipe"], "servings": round(quantity, 4)} if pt.is_leftover(lot)
        else {"item": lot["item"], "amount": round(quantity, 4), "unit": cat["foods"][lot["item"]]["unit"]}))
    return [line], [ev]


def pantry_open(cat, pantry, args, day):
    lot = pt.find_lot(pantry, args.lot)
    if pt.is_leftover(lot):
        raise InputError(f"lot {lot['id']} is leftovers; it has no opened date")
    if lot.get("opened"):
        raise InputError(f"lot {lot['id']} was already opened on {lot['opened']}")
    lot["opened"] = day.isoformat()
    return [f"lot {lot['id']} ({pt.lot_name(cat, lot)}) opened; use by {pt.use_by(cat, lot)}"], []


def pantry_move(cat, pantry, args, day):
    lot = pt.find_lot(pantry, args.lot)
    if args.amount:
        if pt.is_leftover(lot):
            raise InputError(f"lot {lot['id']} is leftovers; leftovers stay in the fridge")
        quantity = lot_quantity(cat, lot, [args.amount])
        if quantity > lot["amount"] + EPS:
            raise InputError(f"lot {lot['id']} has only {pt.lot_amount(cat, lot)}")
        if quantity < lot["amount"] - EPS:
            pt.check_place(cat, lot["item"], args.place)
            if args.place == lot["storage"]:
                raise InputError(f"lot {lot['id']} is already in the {args.place}")
            lot = pt.split_lot(pantry, lot, quantity)
    pt.move(cat, lot, args.place, day)
    where = pt.place_phrase(args.place)
    return [f"lot {lot['id']} ({pt.lot_name(cat, lot)}) is {where}; use by {pt.use_by(cat, lot)}"], []


def pantry_set(cat, pantry, args, day, defaults=None):
    lot = pt.find_lot(pantry, args.lot)
    lvl = None if pt.is_leftover(lot) else pt.parse_level(" ".join(args.amount))
    if lvl is not None:
        quantity = pt.level_amount(cat, lot["item"], lvl, defaults)
        lot["amount"] = round(quantity, 4)
        lot["level"] = lvl
        lot["precision"] = "estimated"
    else:
        quantity = lot_quantity(cat, lot, args.amount)
        lot["servings" if pt.is_leftover(lot) else "amount"] = round(quantity, 4)
        lot.pop("level", None)
        lot.pop("precision", None)
    lot["checked"] = day.isoformat()
    return [f"lot {lot['id']} ({pt.lot_name(cat, lot)}) is now {pt.lot_amount(cat, lot)}"], []


def staple(cat, text, defaults=None):
    item = catalog.resolve(cat, text, defaults=defaults)
    if not cat["foods"][item].get("staple"):
        raise InputError(f"{cat['foods'][item]['name']} is not a staple; the pantry counts it in lots "
                         "(use pantry use or pantry discard)")
    return item


def pantry_out(cat, pantry, args, day, defaults=None):
    lines, events = [], []
    for text in args.foods:
        item = staple(cat, text, defaults=defaults)
        if item not in pantry["out"]:
            pantry["out"].append(item)
        lines.append(f"{item} is marked out; the next grocery list buys it")
        events.append(event(day, "out", item=item))
    return lines, events


def pantry_restock(cat, pantry, args, day, defaults=None):
    lines, events = [], []
    for text in args.foods:
        item = staple(cat, text, defaults=defaults)
        if item in pantry["out"]:
            pantry["out"].remove(item)
            lines.append(f"{item} is back in stock")
            events.append(event(day, "restocked", item=item))
        else:
            lines.append(f"{item} was not marked out")
    return lines, events


def pantry_check(cat, pantry, day):
    lines = []
    for lot in pt.priority(cat, pantry["lots"]):
        state = pt.status(cat, lot, day)
        why = []
        if state in ("expired", "use-soon"):
            why.append(f"{state} (use by {pt.use_by(cat, lot)})")
        if pt.perishable(cat, lot) and (day - pt.parse_date(lot["checked"])).days >= 7:
            why.append(f"not checked since {lot['checked']}")
        if why:
            lines.append(f"  lot {lot['id']} {pt.lot_name(cat, lot)} ({pt.lot_amount(cat, lot)}, {lot['storage']}): "
                         + "; ".join(why))
    return [f"Lots to look at on {day}: {len(lines)}"] + (lines or ["  none"])


def run_pantry(cat, kitchen, args):
    pantry = pt.load_pantry(kitchen)
    defaults = pt.load_defaults(kitchen)
    day = the_date(getattr(args, "date", None) or getattr(args, "on", None))
    if args.action == "list":
        say(pantry_list(cat, pantry, day, args.all))
        return 0
    if args.action == "check":
        say(pantry_check(cat, pantry, day))
        return 0
    defaults_changed = False
    if args.action == "add":
        lines, events, defaults_changed = pantry_add(cat, pantry, args, day, defaults=defaults)
    elif args.action == "use":
        lines, events = pantry_use(cat, pantry, args.words, day, defaults=defaults)
    elif args.action == "set":
        lines, events = pantry_set(cat, pantry, args, day, defaults=defaults)
    elif args.action == "out":
        lines, events = pantry_out(cat, pantry, args, day, defaults=defaults)
    elif args.action == "restock":
        lines, events = pantry_restock(cat, pantry, args, day, defaults=defaults)
    else:
        handlers = {"discard": pantry_discard, "open": pantry_open, "move": pantry_move}
        lines, events = handlers[args.action](cat, pantry, args, day)
    commit(kitchen, pantry, events)
    if defaults_changed:
        pt.save_defaults(kitchen, defaults)
    say(lines)
    return 0


# ---- defaults matrix, equipment, and L1 intake ------------------------------------------------------------

def run_defaults(cat, kitchen, args):
    defaults = pt.load_defaults(kitchen)
    if args.action == "list":
        lines = ["Household defaults (kitchen/defaults.json):"]
        lines.append("  Food overrides:")
        if defaults["food"]:
            for k, v in sorted(defaults["food"].items()):
                name = cat["foods"][v]["name"] if v in cat["foods"] else v
                lines.append(f"    {k:<20} -> {v} ({name})")
        else:
            lines.append("    none (using global concept defaults)")
        lines.append("  Storage overrides:")
        if defaults["storage"]:
            for k, v in sorted(defaults["storage"].items()):
                lines.append(f"    {k:<20} -> {v}")
        else:
            lines.append("    none")
        lines.append("  Pack size overrides:")
        if defaults["buy"]:
            for k, v in sorted(defaults["buy"].items()):
                shown = fmt(cat, k, v) if k in cat["foods"] else str(v)
                lines.append(f"    {k:<20} -> {shown}")
        else:
            lines.append("    none")
        if cat.get("concepts"):
            lines.append(f"Global concepts ({len(cat['concepts'])}):")
            for cid, c in sorted(cat["concepts"].items()):
                eff = defaults["food"].get(cid, c["default"])
                tag = " (custom)" if cid in defaults["food"] else ""
                members = ", ".join(c["members"])
                lines.append(f"    {cid:<16} default={eff}{tag}  [{members}]")
        say(lines)
        return 0

    if args.action == "set":
        key = " ".join(args.term.lower().split())
        cid = catalog._concept_for(cat, key) or key
        # Resolve target food explicitly (ignoring any prior household override on the target term)
        fid = catalog.resolve(cat, args.food)
        defaults["food"][cid] = fid
        pt.save_defaults(kitchen, defaults)
        print(f'default "{cid}" -> {fid} ({cat["foods"][fid]["name"]})')
        return 0

    if args.action == "unset":
        key = " ".join(args.term.lower().split())
        cid = catalog._concept_for(cat, key) or key
        removed = defaults["food"].pop(key, None) or defaults["food"].pop(cid, None)
        if not removed:
            raise InputError(f'no household food default for "{args.term}"')
        pt.save_defaults(kitchen, defaults)
        print(f'removed default for "{args.term}" (was {removed})')
        return 0

    if args.action == "storage":
        fid = catalog.resolve(cat, args.food, defaults=defaults)
        pt.check_place(cat, fid, args.place)
        defaults["storage"][fid] = args.place
        pt.save_defaults(kitchen, defaults)
        print(f'default storage for {fid} -> {args.place}')
        return 0

    if args.action == "pack":
        fid = catalog.resolve(cat, args.food, defaults=defaults)
        val, unit = catalog.parse_amount(" ".join(args.amount))
        qty = round(catalog.convert(cat, fid, val, unit), 4)
        defaults["buy"][fid] = qty
        pt.save_defaults(kitchen, defaults)
        print(f'default pack for {fid} -> {fmt(cat, fid, qty)}')
        return 0
    return 0


def run_equipment(cat, kitchen, args):
    if not cat.get("equipment"):
        raise InputError("equipment catalog (data/equipment.json) is not loaded")
    eq = pt.load_equipment(kitchen)
    if args.action == "list":
        if eq is None:
            lines = ["Kitchen equipment is not configured yet (using no equipment filter).",
                     "Presets available: " + ", ".join(sorted(cat["equipment_presets"])),
                     "Run `kitchen.py equipment preset standard` to start."]
        else:
            owned = pt.owned_equipment(cat, eq)
            caps = catalog.capabilities_of(cat, owned)
            preset = f"preset: {eq['preset']}, " if eq.get("preset") else ""
            lines = [f"Kitchen equipment ({preset}{len(owned)} items):"]
            by_cat = {}
            for eid in sorted(owned):
                item = cat["equipment"].get(eid, {"name": eid, "category": "other"})
                by_cat.setdefault(item["category"], []).append(f"{eid} ({item['name']})")
            for cname, items in sorted(by_cat.items()):
                lines.append(f"  {cname}: {', '.join(items)}")
            lines.append(f"Capabilities ({len(caps)}): {', '.join(sorted(caps))}")
        if args.all:
            lines.append(f"Full equipment catalog ({len(cat['equipment'])} items):")
            for eid, item in sorted(cat["equipment"].items()):
                lines.append(f"  {eid:<20} [{item['category']:<9}] {item['name']}")
        say(lines)
        return 0

    if args.action == "preset":
        if args.name not in cat["equipment_presets"]:
            raise InputError(f'unknown preset "{args.name}"; use one of: {", ".join(sorted(cat["equipment_presets"]))}')
        eq = {"version": 1, "preset": args.name, "owned": [], "excluded": []}
        pt.save_equipment(kitchen, eq)
        owned = pt.owned_equipment(cat, eq)
        print(f"set kitchen equipment preset to {args.name} ({len(owned)} items)")
        return 0

    if eq is None:
        eq = {"version": 1, "preset": "standard", "owned": [], "excluded": []}

    if args.action == "add":
        added = []
        for raw in args.items:
            eid = catalog.resolve_equipment(cat, raw)
            if eid in eq["excluded"]:
                eq["excluded"].remove(eid)
            if eid not in pt.owned_equipment(cat, eq):
                eq["owned"].append(eid)
            added.append(eid)
        pt.save_equipment(kitchen, eq)
        print("added equipment: " + ", ".join(added))
        return 0

    if args.action == "remove":
        removed = []
        for raw in args.items:
            eid = catalog.resolve_equipment(cat, raw)
            if eid in eq["owned"]:
                eq["owned"].remove(eid)
            if eid in pt.owned_equipment(cat, eq) and eid not in eq["excluded"]:
                eq["excluded"].append(eid)
            removed.append(eid)
        pt.save_equipment(kitchen, eq)
        print("removed equipment: " + ", ".join(removed))
        return 0
    return 0


def run_intake(cat, kitchen, args):
    raw_lines = []
    if args.file:
        path = Path(args.file)
        if not path.exists():
            raise InputError(f"file not found: {path}")
        raw_lines.extend(path.read_text().splitlines())
    if args.stdin:
        raw_lines.extend(sys.stdin.read().splitlines())
    if args.items:
        for chunk in args.items:
            raw_lines.extend(chunk.splitlines())
    if not raw_lines:
        raise InputError('give items to parse, --file PATH, or --stdin (e.g. intake "2 lbs chicken" "dozen eggs")')
    if args.storage and args.storage not in catalog.PLACES:
        raise InputError(f'"{args.storage}" is not a storage place; use one of: {", ".join(catalog.PLACES)}')

    day = the_date(args.date)
    defaults = pt.load_defaults(kitchen)
    entries = intake.parse_entries(cat, raw_lines, defaults=defaults, default_storage=args.storage)

    if not args.apply:
        if args.json:
            print(json.dumps({"date": day.isoformat(), "applied": False, "entries": entries}, indent=2))
        else:
            say(intake.format_preview(cat, entries))
            print("Dry run only. Re-run with --apply to save these changes to kitchen/pantry.json.")
        return 0

    pantry = pt.load_pantry(kitchen)
    lines, events, suggestions, defaults_changed = intake.apply_entries(cat, pantry, defaults, entries, day)
    commit(kitchen, pantry, events)
    if defaults_changed:
        pt.save_defaults(kitchen, defaults)
    unresolved = [e for e in entries if e["status"] == "unresolved"]
    if args.json:
        print(json.dumps({
            "date": day.isoformat(), "applied": True, "entries": entries,
            "applied_lines": lines, "suggestions": suggestions,
        }, indent=2))
    else:
        say(lines or ["nothing applied"])
        for tip in suggestions:
            print(tip)
        if unresolved:
            print(f"Unresolved ({len(unresolved)}, skipped):")
            for e in unresolved:
                cands = ", ".join(e.get("candidates") or []) or "none"
                print(f"  ? {e['raw']!r} (close: {cands})")
    return 0


# ---- the other commands -----------------------------------------------------------------------------------

def run_starter(cat, kitchen, args):
    cart = catalog.read_json(cat["dir"] / "starter_cart.json")
    pantry = pt.load_pantry(kitchen)
    day = today()
    have = {lot["item"] for lot in pantry["lots"] if not pt.is_leftover(lot) and pt.use_by(cat, lot) >= day}
    lines = ["Starter cart, fresh food:"]
    for entry in cart.get("fresh", []):
        choices = [entry["item"], *entry.get("or", [])]
        names = " or ".join(cat["foods"][c]["name"] if c in cat["foods"] else c for c in choices)
        mark = "on hand" if any(c in have for c in choices) else "to buy"
        extra = (" (optional)" if entry.get("optional") else "") + (f": {entry['note']}" if entry.get("note") else "")
        lines.append(f"  [{mark}] {names}{extra}")
    lines.append("Staples to have:")
    for item in cart.get("staples", []):
        name = cat["foods"][item]["name"] if item in cat["foods"] else item
        lines.append(f"  [{'OUT' if item in pantry['out'] else 'on hand'}] {name}")
    say(lines)
    return 0


def _fmt_macro_target(t: dict) -> str:
    base = f"{t['kcal']} kcal, {t['protein']} g protein"
    extras = []
    if week.is_number(t.get("carbs")):
        extras.append(f"{t['carbs']} g carbs")
    if week.is_number(t.get("fat")):
        extras.append(f"{t['fat']} g fat")
    return base + (f", {', '.join(extras)}" if extras else "")


def run_targets(cat, kitchen, args):
    profile = pt.load_profile(kitchen)
    t = week.targets(profile)
    lines = [f"Daily targets: {t['kcal']} kcal, {t['protein']} g protein ({t['how']})"]
    body = profile.get("body")
    if isinstance(body, dict):
        c = week.computed_targets(body)
        loss = body.get("loss_lb_per_week", 0)
        lines += [
            "From body (Mifflin-St Jeor):",
            f"  resting energy: 10 × {body['weight_lb'] * 0.45359237:.1f} kg + 6.25 × {body['height_cm']} cm "
            f"- 5 × {body['age']} {'+ 5' if body['sex'] == 'male' else '- 161'} = {c['rest']} kcal",
            f"  maintenance: {c['rest']} × {body['activity']} = {c['maintenance']} kcal",
            f"  target: {c['maintenance']} - {number(loss)} lb/week × 3500 / 7 = "
            f"{round(c['maintenance'] - loss * 500)} kcal, never below resting: {c['kcal']} kcal",
            f"  protein: 1 g per lb of goal weight ({body.get('goal_weight_lb', body['weight_lb'])} lb) = "
            f"{c['protein']} g",
        ]
    training_days = profile.get("training_days")
    if isinstance(training_days, list) and training_days:
        lines.append("Training days: " + ", ".join(d.capitalize() for d in training_days if isinstance(d, str)))
    members = week.profile_members(profile)
    if members:
        lines.append("Household members:")
        for m in members:
            role = f", {m['role']}" if m.get("role") else ""
            portion = f", default portion {number(m['portion'])}" if week.is_number(m.get("portion")) else ""
            lines.append(f"  {m.get('name', m['id'])} ({m['id']}{role}{portion}):")
            if isinstance(m.get("targets"), dict):
                lines.append(f"    standard: {_fmt_macro_target(m['targets'])}")
            if isinstance(m.get("training_day_targets"), dict):
                lines.append(f"    training day: {_fmt_macro_target(m['training_day_targets'])}")
            if isinstance(m.get("rest_day_targets"), dict):
                lines.append(f"    rest day: {_fmt_macro_target(m['rest_day_targets'])}")
    else:
        if isinstance(profile.get("training_day_targets"), dict):
            lines.append(f"  training day: {_fmt_macro_target(profile['training_day_targets'])}")
        if isinstance(profile.get("rest_day_targets"), dict):
            lines.append(f"  rest day: {_fmt_macro_target(profile['rest_day_targets'])}")
    fb = week.flex_budget(profile)
    if fb and week.is_number(fb.get("weekly_flex_meals")):
        rule_txt = f" ({fb['rule']})" if fb.get("rule") else ""
        lines.append(f"Flex budget{rule_txt}: up to {number(fb['weekly_flex_meals'])} flex/out meals per week")
    say(lines)
    return 0


def run_brief(cat, kitchen, args):
    start = pt.parse_date(args.start) if args.start else today() + timedelta(days=1)
    if not 1 <= args.days <= week.MAX_DAYS:
        raise InputError(f"--days must be from 1 to {week.MAX_DAYS}")
    print(week.brief(cat, pt.load_profile(kitchen), pt.load_pantry(kitchen), pt.read_log(kitchen), start, args.days,
                     equipment=pt.load_equipment(kitchen), defaults=pt.load_defaults(kitchen)),
          end="")
    return 0


def plan_state(cat, kitchen, plan_arg):
    """(plan, plan key, profile, pantry, log, check result) for a plan argument."""
    plan = week.load_plan(plan_arg)
    key = week.plan_key(plan_arg)
    profile, pantry, log = pt.load_profile(kitchen), pt.load_pantry(kitchen), pt.read_log(kitchen)
    eq = pt.load_equipment(kitchen)
    return plan, key, profile, pantry, log, week.check(cat, profile, pantry, plan, log, key, equipment=eq)


def run_check(cat, kitchen, args):
    res = plan_state(cat, kitchen, args.plan)[-1]
    print(week.to_json(res) if args.json else week.report_text(res, str(week.plan_path(args.plan))), end="")
    return 1 if res["errors"] else 0


def run_build(cat, kitchen, args):
    res = week.build(cat, pt.load_profile(kitchen), pt.load_pantry(kitchen), week.plan_path(args.plan),
                     pt.read_log(kitchen), equipment=pt.load_equipment(kitchen))
    folder = week.plan_path(args.plan).parent
    say([f"wrote {folder}/check.txt, grocery.md, menu.md and week.ics",
         f"{len(res['records'])} meals, {len(res['grocery'])} grocery items, {len(res['warnings'])} warnings"])
    return 0


def logged(log, plan_id, name, **match) -> list:
    return [e for e in log if e.get("event") == name and e.get("plan") == plan_id
            and all(e.get(k) == v for k, v in match.items())]


def commit(kitchen, pantry, events):
    """Write the log first, then the pantry: a crash in between leaves food in the pantry that a rerun refuses to
    take twice, rather than food taken out with nothing logged."""
    for ev in events:
        pt.append_log(kitchen, ev)
    pt.save_pantry(kitchen, pantry)


def run_shop(cat, kitchen, args):
    day = the_date(args.date)
    plan, key, profile, pantry, log, res = plan_state(cat, kitchen, args.plan)
    if res["errors"]:
        raise InputError(f"the plan has {len(res['errors'])} errors; fix it before shopping (run check)")
    if logged(log, key, "shopped"):
        raise InputError(f"the plan {key} was already shopped (see kitchen/log.jsonl); add more with pantry add")
    lines, lots, restocked, later = [], [], [], []
    for line in res["grocery"]:
        item = line["item"]
        if line["staple"]:
            if item in pantry["out"]:
                pantry["out"].remove(item)
            restocked.append(item)
            lines.append(f"restocked {line['name']}")
            continue
        if line["late"]:
            later.append({"item": item, "packs": line["packs"]})
            lines.append(f"not added: {line['packs']} × {line['label']} {line['name']} to buy closer to the day; "
                         "add it with pantry add when you buy it")
            continue
        fresh = line["packs"] - line["freeze_packs"]
        for packs, place in ((fresh, cat["foods"][item]["storage"]), (line["freeze_packs"], "freezer")):
            if packs:
                lot = pt.add_lot(cat, pantry, day, item, packs * line["buy"], place)
                lots.append({"lot": lot["id"], "item": item, "amount": lot["amount"], "storage": place})
                lines.append(f"lot {lot['id']}: {fmt(cat, item, lot['amount'])} {line['name']} "
                             f"{pt.place_phrase(place)}")
    commit(kitchen, pantry, [event(day, "shopped", plan=key, lots=lots, restocked=restocked, later=later)])
    say(lines or ["nothing to buy"])
    return 0


def rounded(n: dict) -> dict:
    return {k: round(v, 1) for k, v in n.items()}


def take_foods(cat, pantry, needs, day):
    """Take [(item, amount)] out of the pantry from lots good on the day (frozen lots count as thawed).
    Returns (used, short, lines)."""
    used, short, lines = [], [], []
    for item, need in needs:
        food = cat["foods"][item]
        taken, missing = pt.draw(cat, pantry, item, need, day)
        for lot, part in taken:
            used.append({"lot": lot["id"], "item": item, "amount": round(part, 4)})
            lines.append(f"took {fmt(cat, item, part)} {food['name']} from lot {lot['id']}")
        if missing:
            short.append({"item": item, "amount": round(missing, 4)})
            lines.append(f"short: {fmt(cat, item, missing)} {food['name']} was not in the pantry")
    return used, short, lines


def recipe_needs(cat, recipe, cook):
    factor = cook / recipe["servings"]
    return [(ing["item"], catalog.ingredient_amount(cat, ing, factor)) for ing in recipe["ingredients"]
            if not ing.get("optional") and not cat["foods"][ing["item"]].get("staple")]


def leftover_lot(pantry, recipe, servings, day):
    return pt.new_lot(pantry, day, recipe=recipe["id"], servings=round(servings, 4), storage="fridge",
                      use_by=(day + timedelta(days=recipe["keeps_days"])).isoformat())


def usable_recipe(cat, profile, recipe_id):
    """The recipe, after its rules and the profile's restrictions. A restriction refuses with exit code 1."""
    recipe = cat["recipes"][recipe_id]
    problems = catalog.recipe_problems(cat, recipe, profile)
    hits = [m for rule, m in problems if rule in ("allergy", "avoid")]
    if hits:
        raise catalog.Refused(f"recipe {recipe_id}: " + "; ".join(hits))
    if problems:
        raise InputError(f"recipe {recipe_id}: {problems[0][1]}")
    return recipe


def portion_of(cat, recipe, portion):
    return {k: v * portion for k, v in catalog.recipe_serving(cat, recipe).items()}


def run_cook(cat, kitchen, args):
    profile = pt.load_profile(kitchen)
    catalog.refuse_profile(cat, profile)
    pantry = pt.load_pantry(kitchen)
    if args.recipe:
        if args.target:
            raise InputError("give either PLAN DATE MEAL or --recipe ID --servings N, not both")
        return cook_free(cat, kitchen, profile, pantry, args)
    if len(args.target) != 3:
        raise InputError("usage: cook PLAN DATE MEAL, or cook --recipe ID --servings N [--portion P]")
    plan_arg, day_text, meal = args.target
    day = pt.parse_date(day_text)
    plan = week.load_plan(plan_arg)
    key = week.plan_key(plan_arg)
    entry = week.find_entry(cat, profile, plan, day, meal)
    log = pt.read_log(kitchen)
    if logged(log, key, "cooked", date=day.isoformat(), meal=meal) or \
            logged(log, key, "ate", date=day.isoformat(), meal=meal):
        raise InputError(f"{day} {meal} of the plan {key} is already logged")
    where = {"plan": key, "date": day.isoformat(), "meal": meal}
    events, lines = [], []
    if entry["kind"] == "out":
        raise InputError(f"{day} {meal} is eaten out ({entry['out']}); there is nothing to cook")
    if entry["kind"] == "recipe":
        recipe = usable_recipe(cat, profile, entry["recipe"])
        made = day - timedelta(days=1) if recipe["minutes"].get("ahead") else day
        used, short, lines = take_foods(cat, pantry, recipe_needs(cat, recipe, entry["cook"]), made)
        extra = entry["cook"] - entry["servings"]
        lot = leftover_lot(pantry, recipe, extra, made) if extra > EPS else None
        if lot:
            lines.append(f"lot {lot['id']}: {number(extra)} servings of leftovers, use by {lot['use_by']}")
        eaten = portion_of(cat, recipe, entry["portion"])
        events.append(event(day, "cooked", **where, recipe=recipe["id"], cook=entry["cook"],
                            servings=entry["servings"], made=made.isoformat(), used=used, short=short,
                            leftover_lot=lot["id"] if lot else None))
        events.append(event(day, "ate", **where, recipe=recipe["id"], portion=entry["portion"],
                            nutrition=rounded(eaten)))
    elif entry["kind"] == "leftovers":
        ref = entry["leftovers"]
        if ref.startswith("lot "):
            lot = pt.find_lot(pantry, ref[4:])
        else:
            ref_day, ref_meal = ref.split()
            source = logged(log, key, "cooked", date=ref_day, meal=ref_meal)
            if not source:
                raise InputError(f"{ref} of this plan has not been cooked yet, so there are no leftovers from it")
            lot_id = source[-1].get("leftover_lot")
            if lot_id is None:
                raise InputError(f"{ref} made no leftovers")
            lot = next((x for x in pantry["lots"] if x["id"] == lot_id), None)
            if lot is None:
                raise InputError(f"the leftovers of {ref} (lot {lot_id}) are no longer in the pantry")
        if not pt.is_leftover(lot):
            raise InputError(f"lot {lot['id']} is not leftovers")
        recipe = usable_recipe(cat, profile, lot["recipe"])
        if pt.use_by(cat, lot) < day:
            lines.append(f"warning: lot {lot['id']} was good until {pt.use_by(cat, lot)}")
        took = min(lot["servings"], entry["servings"])
        if took + EPS < entry["servings"]:
            lines.append(f"short: lot {lot['id']} had only {number(lot['servings'])} servings")
        lot["servings"] = round(lot["servings"] - took, 4)
        if lot["servings"] <= EPS:
            pantry["lots"].remove(lot)
        lines.append(f"ate {number(took)} servings of leftovers from lot {lot['id']}")
        eaten = portion_of(cat, recipe, entry["portion"] * took / entry["servings"])
        events.append(event(day, "ate", **where, recipe=recipe["id"], lot=lot["id"], servings=took,
                            portion=entry["portion"], nutrition=rounded(eaten)))
    else:
        eaten = catalog.zero()
        for it in entry["items"]:
            if not it["optional"]:
                catalog.add_nutrition(eaten, catalog.nutrition(cat, it["item"], it["amount"]),
                                      entry["portion"] / entry["servings"])
        needs = [(it["item"], it["amount"]) for it in entry["items"]
                 if not it["optional"] and not cat["foods"][it["item"]].get("staple")]
        used, short, lines = take_foods(cat, pantry, needs, day)
        events.append(event(day, "ate", **where, items=[i["item"] for i in entry["items"]], used=used,
                            short=short, portion=entry["portion"], servings=entry["servings"],
                            nutrition=rounded(eaten)))
    commit(kitchen, pantry, events)
    say(lines + [f"logged {day} {meal}: your portion {week.nutrition_line(eaten)}"])
    return 0


def cook_free(cat, kitchen, profile, pantry, args):
    if args.recipe not in cat["recipes"]:
        raise InputError(f'unknown recipe "{args.recipe}".{week.unknown_hint(args.recipe, cat["recipes"])}')
    if args.servings is None or args.servings <= 0:
        raise InputError("--servings N is required: the servings to cook")
    if args.portion <= 0:
        raise InputError("--portion must be more than 0")
    recipe = usable_recipe(cat, profile, args.recipe)
    day = the_date(args.date)
    used, short, lines = take_foods(cat, pantry, recipe_needs(cat, recipe, args.servings), day)
    eaten_now = min(args.servings, max(profile.get("people", 1), args.portion))
    extra = args.servings - eaten_now
    lot = leftover_lot(pantry, recipe, extra, day) if extra > EPS else None
    if lot:
        lines.append(f"lot {lot['id']}: {number(extra)} servings of leftovers, use by {lot['use_by']}")
    eaten = portion_of(cat, recipe, args.portion)
    commit(kitchen, pantry, [
        event(day, "cooked", plan=None, recipe=recipe["id"], cook=args.servings, servings=eaten_now, used=used,
              short=short, leftover_lot=lot["id"] if lot else None),
        event(day, "ate", plan=None, recipe=recipe["id"], portion=args.portion, nutrition=rounded(eaten))])
    say(lines + [f"logged {recipe['id']}: your portion {week.nutrition_line(eaten)}"])
    return 0


def run_rate(cat, kitchen, args):
    if args.recipe not in cat["recipes"]:
        raise InputError(f'unknown recipe "{args.recipe}".{week.unknown_hint(args.recipe, cat["recipes"])}')
    if args.score not in range(1, 6):
        raise InputError("the rating must be a whole number from 1 to 5")
    fields = {"recipe": args.recipe, "score": args.score}
    if args.note:
        fields["note"] = args.note
    pt.append_log(kitchen, event(today(), "rated", **fields))
    print(f"rated {args.recipe} {args.score}")
    return 0


def kcal_range(text):
    try:
        lo, hi = (float(x) for x in text.split("-"))
    except ValueError:
        raise InputError(f'--kcal takes LO-HI, like 450-650, not "{text}"') from None
    if lo > hi:
        raise InputError(f"--kcal {text}: LO is more than HI")
    return lo, hi


def run_recipe(cat, kitchen, args):
    path = Path(args.recipe)
    if path.suffix == ".json" or path.exists():
        recipe = catalog.read_json(path)
        file_id = path.stem
    elif args.recipe in cat["recipes"]:
        recipe, file_id = cat["recipes"][args.recipe], args.recipe
    else:
        raise InputError(f'no recipe file or id "{args.recipe}".{week.unknown_hint(args.recipe, cat["recipes"])}')
    criteria = {}
    if args.max_minutes is not None:
        criteria["max_minutes"] = args.max_minutes
    if args.min_protein is not None:
        criteria["min_protein"] = args.min_protein
    if args.kcal:
        criteria["kcal"] = kcal_range(args.kcal)
    if args.uses:
        defaults = pt.load_defaults(kitchen)
        criteria["uses"] = [catalog.resolve(cat, food, defaults=defaults) for food in args.uses]
    if args.meal:
        if args.meal not in catalog.MEALS:
            raise InputError(f'--meal must be one of {", ".join(catalog.MEALS)}')
        criteria["meal"] = args.meal
    if args.servings is not None and args.servings <= 0:
        raise InputError("--servings must be more than 0")
    if not 1 <= args.days <= week.MAX_DAYS:
        raise InputError(f"--days must be from 1 to {week.MAX_DAYS}")
    profile = pt.load_profile(kitchen)
    res = week.recipe_report(cat, profile, pt.load_pantry(kitchen), recipe, file_id, the_date(args.on), criteria,
                             args.servings, args.days, equipment=pt.load_equipment(kitchen))
    print(week.recipe_report_text(cat, res), end="")
    return 1 if res["errors"] else 0


def build_parser():
    p = argparse.ArgumentParser(prog="kitchen.py", description=__doc__.split("\n\n")[0])
    sub = p.add_subparsers(dest="command", required=True)

    pantry = sub.add_parser("pantry", help="the lots in the house")
    acts = pantry.add_subparsers(dest="action", required=True)
    a = acts.add_parser("list", help="the lots by priority")
    a.add_argument("--all", action="store_true", help="also the staples and the ones that are out")
    a.add_argument("--on", help="the status on this date (default today)")
    a = acts.add_parser("add", help='add lots: "FOOD AMOUNT" ...')
    a.add_argument("items", nargs="+")
    a.add_argument("--storage")
    a.add_argument("--use-by", help="the date printed on the package")
    a.add_argument("--opened", action="store_true")
    a = acts.add_parser("use", help="take an amount out: FOOD AMOUNT")
    a.add_argument("words", nargs="+")
    a = acts.add_parser("discard", help="throw out a lot, or part of it: LOT [AMOUNT]")
    a.add_argument("lot")
    a.add_argument("amount", nargs="*")
    a = acts.add_parser("open", help="mark a lot opened")
    a.add_argument("lot")
    a = acts.add_parser("move", help="move a lot to another place")
    a.add_argument("lot")
    a.add_argument("place")
    a.add_argument("--amount", help="move only this much (splits the lot), like 340g")
    a = acts.add_parser("set", help="correct the amount of a lot")
    a.add_argument("lot")
    a.add_argument("amount", nargs="+")
    a = acts.add_parser("out", help="mark staples as out")
    a.add_argument("foods", nargs="+")
    a = acts.add_parser("restock", help="mark staples as back in stock")
    a.add_argument("foods", nargs="+")
    a = acts.add_parser("check", help="the lots to look at now")
    a.add_argument("--on", help="the date (default today)")
    for name in PANTRY_MUTATIONS:
        acts.choices[name].add_argument("--date", help="the date it happened (default today)")

    sub.add_parser("starter", help="the starter cart, marked on hand or not")
    sub.add_parser("targets", help="the daily targets and how they were computed")
    a = sub.add_parser("brief", help="the chef's brief")
    a.add_argument("--start", help="the first day (default tomorrow)")
    a.add_argument("--days", type=int, default=7)
    a = sub.add_parser("check", help="check a plan")
    a.add_argument("plan")
    a.add_argument("--json", action="store_true")
    a = sub.add_parser("build", help="write check.txt, grocery.md, menu.md and week.ics")
    a.add_argument("plan")
    a = sub.add_parser("shop", help="add the plan's grocery list to the pantry")
    a.add_argument("plan")
    a.add_argument("--date")
    a = sub.add_parser("cook", help="cook or eat a meal of a plan: PLAN DATE MEAL")
    a.add_argument("target", nargs="*")
    a.add_argument("--recipe")
    a.add_argument("--servings", type=float)
    a.add_argument("--portion", type=float, default=1.0)
    a.add_argument("--date")
    a = sub.add_parser("rate", help="rate a recipe from 1 to 5")
    a.add_argument("recipe")
    a.add_argument("score", type=int)
    a.add_argument("--note")
    recipe = sub.add_parser("recipe", help="check one recipe")
    acts = recipe.add_subparsers(dest="action", required=True)
    a = acts.add_parser("check", help="check a recipe file or id against the rules and criteria")
    a.add_argument("recipe", help="a recipe file (data/recipes/<id>.json) or a recipe id")
    a.add_argument("--servings", type=float, help="the servings to cover from the pantry (default the recipe's)")
    a.add_argument("--max-minutes", type=float)
    a.add_argument("--min-protein", type=float, help="grams of protein per serving, at least")
    a.add_argument("--kcal", help="kcal per serving, LO-HI")
    a.add_argument("--uses", nargs="+", help="foods it must use")
    a.add_argument("--meal", help="a meal it must suit")
    a.add_argument("--on", help="the pantry date (default today)")
    a.add_argument("--days", type=int, default=7, help="the days in which a lot counts as priority (default 7)")

    defs = sub.add_parser("defaults", help="household resolution matrix (food, storage, pack overrides)")
    dacts = defs.add_subparsers(dest="action", required=True)
    dacts.add_parser("list", help="show household overrides and global food concepts")
    a = dacts.add_parser("set", help="map a generic concept or term to a specific food: TERM FOOD")
    a.add_argument("term")
    a.add_argument("food")
    a = dacts.add_parser("unset", help="remove a household food override: TERM")
    a.add_argument("term")
    a = dacts.add_parser("storage", help="set default storage place for a food: FOOD PLACE")
    a.add_argument("food")
    a.add_argument("place")
    a = dacts.add_parser("pack", help="set default pack size for a food: FOOD AMOUNT")
    a.add_argument("food")
    a.add_argument("amount", nargs="+")

    eqp = sub.add_parser("equipment", help="kitchen equipment and cooking capabilities")
    eacts = eqp.add_subparsers(dest="action", required=True)
    a = eacts.add_parser("list", help="list owned equipment and capabilities")
    a.add_argument("--all", action="store_true", help="also list the full equipment catalog")
    a = eacts.add_parser("preset", help="apply a kitchen preset (minimal, standard, well-equipped)")
    a.add_argument("name")
    a = eacts.add_parser("add", help="add equipment items by id, name or alias")
    a.add_argument("items", nargs="+")
    a = eacts.add_parser("remove", help="remove equipment items by id, name or alias")
    a.add_argument("items", nargs="+")

    ing = sub.add_parser("intake", help="L1 resolver: parse a shopping list, receipt, or pantry dump")
    ing.add_argument("items", nargs="*", help="free-text items to resolve")
    ing.add_argument("--file", help="read lines from a text or markdown file")
    ing.add_argument("--stdin", action="store_true", help="read lines from standard input")
    ing.add_argument("--storage", help="default storage place for items without an inline hint")
    ing.add_argument("--date", help="the date items were bought/checked (default today)")
    ing.add_argument("--apply", action="store_true", help="apply resolved items to kitchen/pantry.json")
    ing.add_argument("--json", action="store_true", help="output structured JSON")
    return p


COMMANDS = {"pantry": run_pantry, "starter": run_starter, "targets": run_targets, "brief": run_brief,
            "check": run_check, "build": run_build, "shop": run_shop, "cook": run_cook, "rate": run_rate,
            "recipe": run_recipe, "defaults": run_defaults, "equipment": run_equipment, "intake": run_intake}


def main(argv=None) -> int:
    args = build_parser().parse_args(argv)
    try:
        cat = catalog.load()
        return COMMANDS[args.command](cat, pt.kitchen_dir(), args)
    except catalog.Refused as error:
        print(f"refused: {error}", file=sys.stderr)
        return 1
    except InputError as error:
        print(f"error: {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
