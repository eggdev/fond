"""The owner's state in kitchen/: the pantry (lots, their use-by dates and status), the profile and the log.
Set FOND_KITCHEN to use another state folder (the tests do this)."""
import json
import math
import os
import sys
from datetime import date, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from catalog import EPS, PLACES, ROOT, InputError, fmt, number, read_json  # noqa: E402

STATUSES = ("expired", "use-soon", "peak", "ripening", "frozen", "fresh")


def kitchen_dir() -> Path:
    return Path(os.environ.get("FOND_KITCHEN") or ROOT / "kitchen")


def parse_date(text) -> date:
    if isinstance(text, date):
        return text
    try:
        return date.fromisoformat(str(text))
    except ValueError:
        raise InputError(f'"{text}" is not a date; write YYYY-MM-DD') from None


def write_atomic(path: Path, text: str):
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(f".{path.name}.tmp")
    tmp.write_text(text)
    os.replace(tmp, path)


def load_pantry(folder: Path) -> dict:
    path = Path(folder) / "pantry.json"
    if not path.exists():
        return {"next_id": 1, "lots": [], "out": []}
    pantry = read_json(path)
    pantry.setdefault("lots", [])
    pantry.setdefault("out", [])
    pantry.setdefault("next_id", max((lot["id"] for lot in pantry["lots"]), default=0) + 1)
    return pantry


def save_pantry(folder: Path, pantry: dict):
    write_atomic(Path(folder) / "pantry.json", json.dumps(pantry, indent=2) + "\n")


def load_profile(folder: Path) -> dict:
    path = Path(folder) / "profile.json"
    if not path.exists():
        raise InputError(f"{path} is missing. Write it first (README, \"The owner's settings\").")
    return read_json(path)


def read_log(folder: Path) -> list:
    path = Path(folder) / "log.jsonl"
    if not path.exists():
        return []
    events = []
    for n, line in enumerate(path.read_text().splitlines(), 1):
        if line.strip():
            try:
                events.append(json.loads(line))
            except json.JSONDecodeError as error:
                raise InputError(f"{path} line {n} is not valid JSON: {error}") from None
    return events


def append_log(folder: Path, event: dict):
    path = Path(folder) / "log.jsonl"
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("a") as f:
        f.write(json.dumps(event) + "\n")


def place_phrase(place: str) -> str:
    return f"on the {place}" if place == "counter" else f"in the {place}"


def is_leftover(lot) -> bool:
    return "recipe" in lot


def shelf_class(cat, lot) -> dict:
    return cat["shelf"]["classes"][cat["foods"][lot["item"]]["shelf"]]


def place_days(cls: dict, place: str):
    days = cls.get(place)
    return days if place in PLACES and isinstance(days, (int, float)) else None


def check_place(cat, item: str, place: str):
    if place not in PLACES:
        raise InputError(f'"{place}" is not a storage place; use one of: {", ".join(PLACES)}')
    food = cat["foods"][item]
    cls = cat["shelf"]["classes"][food["shelf"]]
    if place_days(cls, place) is None:
        allowed = [p for p in PLACES if place_days(cls, p) is not None]
        raise InputError(f"{food['name']} cannot be kept {place_phrase(place)}; its places are: {', '.join(allowed)}")


def use_by(cat, lot) -> date:
    if is_leftover(lot):
        return parse_date(lot["use_by"])
    cls = shelf_class(cat, lot)
    place = lot["storage"]
    days = place_days(cls, place)
    if place == "fridge" and lot.get("thawed") and isinstance(cls.get("thawed"), (int, float)):
        days = cls["thawed"]
    if days is None:
        raise InputError(f"lot {lot['id']}: {lot['item']} cannot be kept in the {place}; move it")
    dates = [parse_date(lot["since"]) + timedelta(days=days)]
    opened_days = (cls.get("opened") or {}).get(place)
    if lot.get("opened") and opened_days is not None:
        dates.append(parse_date(lot["opened"]) + timedelta(days=opened_days))
    if lot.get("use_by"):
        dates.append(parse_date(lot["use_by"]))
    return min(dates)


def ripen_factor(place: str) -> int:
    return 2 if place == "fridge" else 1


def peak(cat, lot):
    """The day a ripening food is at its best (the lot's `peak`, set when it is added and moved). None in the
    freezer, where it does not ripen."""
    if is_leftover(lot) or lot["storage"] == "freezer":
        return None
    if lot.get("peak"):
        return parse_date(lot["peak"])
    ripens = cat["foods"][lot["item"]].get("ripens")
    if not ripens:
        return None
    return parse_date(lot["added"]) + timedelta(days=ripens * ripen_factor(lot["storage"]))


def status(cat, lot, day: date) -> str:
    end = use_by(cat, lot)
    if end < day:
        return "expired"
    if (end - day).days <= cat["shelf"].get("use_soon_days", 2):
        return "use-soon"
    best = peak(cat, lot)
    if best is not None:
        if abs((best - day).days) <= 1:
            return "peak"
        if day < best:
            return "ripening"
    if lot["storage"] == "freezer":
        return "frozen"
    return "fresh"


def perishable(cat, lot) -> bool:
    return True if is_leftover(lot) else bool(shelf_class(cat, lot).get("perishable"))


def lot_name(cat, lot) -> str:
    if is_leftover(lot):
        recipe = cat["recipes"].get(lot["recipe"])
        return f"leftovers: {recipe['name'] if recipe else lot['recipe']}"
    return cat["foods"][lot["item"]]["name"]


def lot_amount(cat, lot) -> str:
    if is_leftover(lot):
        n = lot["servings"]
        return f"{number(n)} serving{'' if n == 1 else 's'}"
    return fmt(cat, lot["item"], lot["amount"])


def priority(cat, lots) -> list:
    return sorted(lots, key=lambda lot: (use_by(cat, lot), not perishable(cat, lot), lot_name(cat, lot), lot["id"]))


def new_lot(pantry: dict, day: date, **fields) -> dict:
    lot = {"id": pantry["next_id"]}
    lot.update(fields)
    for key, value in (("storage", "fridge"), ("added", day.isoformat()), ("since", day.isoformat()),
                       ("opened", None), ("use_by", None), ("checked", day.isoformat())):
        lot.setdefault(key, value)
    pantry["next_id"] += 1
    pantry["lots"].append(lot)
    return lot


def add_lot(cat, pantry: dict, day: date, item: str, amount: float, storage: str, **fields) -> dict:
    """A new lot of a food bought or found on `day`. A ripening food gets its peak date; a lot that goes straight
    into the freezer keeps no printed date and keeps its ripening days for when it comes out."""
    if storage == "freezer":
        fields["use_by"] = None
    lot = new_lot(pantry, day, item=item, amount=round(amount, 4), storage=storage, **fields)
    ripens = cat["foods"][item].get("ripens")
    if ripens:
        if storage == "freezer":
            lot["ripen_left"] = ripens
        else:
            lot["peak"] = (day + timedelta(days=ripens * ripen_factor(storage))).isoformat()
    return lot


def split_lot(pantry: dict, lot: dict, amount: float) -> dict:
    """Take `amount` out of a lot into a new lot with the same fields and a new id."""
    part = dict(lot, id=pantry["next_id"], amount=round(amount, 4))
    pantry["next_id"] += 1
    lot["amount"] = round(lot["amount"] - amount, 4)
    pantry["lots"].append(part)
    return part


def find_lot(pantry: dict, lot_id) -> dict:
    try:
        lot_id = int(str(lot_id).removeprefix("lot").strip())
    except ValueError:
        raise InputError(f'"{lot_id}" is not a lot number') from None
    for lot in pantry["lots"]:
        if lot["id"] == lot_id:
            return lot
    raise InputError(f"there is no lot {lot_id} in the pantry (see `pantry list`)")


def open_lot(cat, pantry, lot, taken: float, day: date):
    """Mark the opened part of a lot after `taken` came out of it. A food counted in pieces is never opened (each
    piece is its own package). Otherwise only the partly used pack is opened: the whole packs left stay in the
    unopened lot, and the rest of the opened pack becomes a new opened lot."""
    food = cat["foods"][lot["item"]]
    if lot.get("opened") or food["unit"] == "each" or not shelf_class(cat, lot).get("opened"):
        return
    pack = food["buy"]["amount"]
    rest = (-taken) % pack
    if rest < EPS or rest > pack - EPS:
        return
    rest = min(rest, lot["amount"])
    if lot["amount"] - rest <= EPS:
        lot["opened"] = day.isoformat()
    else:
        split_lot(pantry, lot, rest)["opened"] = day.isoformat()


DRAW_SLACK = 0.03  # share of a needed amount that may be missing and still count as covered


def draw(cat, pantry: dict, item: str, amount: float, day: date, good_only: bool = True):
    """Take an amount of a food from its lots, earliest use-by first. Returns ([(lot, taken)], short)."""
    lots = [lot for lot in pantry["lots"] if lot.get("item") == item
            and (not good_only or use_by(cat, lot) >= day)]
    lots.sort(key=lambda lot: (use_by(cat, lot), lot["id"]))
    taken = []
    left = amount
    for lot in lots:
        if left <= EPS:
            break
        part = min(lot["amount"], left)
        lot["amount"] = round(lot["amount"] - part, 4)
        left -= part
        taken.append((lot, part))
        if lot["amount"] > EPS:
            open_lot(cat, pantry, lot, part, day)
    pantry["lots"] = [lot for lot in pantry["lots"] if is_leftover(lot) or lot["amount"] > EPS]
    # A shortfall within the slack is measuring noise (5 oz of arugula is 141.75 g, a recipe says 142 g),
    # not a reason to buy another pack.
    return taken, left if left > max(EPS, DRAW_SLACK * amount) else 0.0


def move(cat, lot, place: str, day: date):
    """Move a lot to another place: a new clock there. Into the freezer the printed date goes and the ripening
    stops; out of it the opened clock starts again and the ripening goes on. Counter to fridge doubles the days
    left to the peak; fridge to counter halves them. A lot past its peak stays past it."""
    if is_leftover(lot):
        raise InputError(f"lot {lot['id']} is leftovers; leftovers stay in the fridge")
    check_place(cat, lot["item"], place)
    before = lot["storage"]
    if place == before:
        raise InputError(f"lot {lot['id']} is already in the {place}")
    best = peak(cat, lot)
    lot["storage"] = place
    lot["since"] = day.isoformat()
    lot["thawed"] = before == "freezer" and place == "fridge"
    if not lot["thawed"]:
        lot.pop("thawed")
    if lot.get("opened") and "freezer" in (before, place):
        lot["opened"] = day.isoformat()
    if place == "freezer":
        lot["use_by"] = None
        if best is not None and best > day:
            lot["ripen_left"] = math.ceil((best - day).days / ripen_factor(before))
            lot.pop("peak", None)
        elif best is not None:
            lot["peak"] = best.isoformat()
    elif before == "freezer":
        if "ripen_left" in lot:
            lot["peak"] = (day + timedelta(days=lot.pop("ripen_left") * ripen_factor(place))).isoformat()
    elif best is not None:
        left = (best - day).days
        if left > 0:
            left = math.ceil(left * ripen_factor(place) / ripen_factor(before))
        lot["peak"] = (day + timedelta(days=left)).isoformat()
