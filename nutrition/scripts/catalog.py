"""The catalog: foods, shelf-life classes and recipes from data/, and the rules for names, amounts, units and
nutrition. Set FOND_DATA to read another data folder (the tests do this)."""
import difflib
import json
import os
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
NUTRIENTS = ("kcal", "protein", "carbs", "fat", "fiber")
MASS = {"g": 1.0, "kg": 1000.0, "oz": 28.35, "lb": 453.6}
VOLUME = {"ml": 1.0, "l": 1000.0, "tsp": 4.93, "tbsp": 14.79, "cup": 236.6}
UNITS = (*MASS, *VOLUME, "each")
UNIT_WORDS = {
    "g": "g", "gram": "g", "grams": "g", "kg": "kg", "kilo": "kg", "kilos": "kg", "oz": "oz", "ounce": "oz",
    "ounces": "oz", "lb": "lb", "lbs": "lb", "pound": "lb", "pounds": "lb", "ml": "ml", "l": "l", "liter": "l",
    "liters": "l", "litre": "l", "litres": "l", "tsp": "tsp", "teaspoon": "tsp", "teaspoons": "tsp",
    "tbsp": "tbsp", "tablespoon": "tbsp", "tablespoons": "tbsp", "cup": "cup", "cups": "cup", "each": "each",
    "piece": "each", "pieces": "each", "pc": "each", "pcs": "each",
}
SECTIONS = ("produce", "meat-seafood", "dairy-eggs", "bakery", "pantry", "spices", "frozen")
PLACES = ("fridge", "freezer", "pantry", "counter")
MEALS = ("breakfast", "lunch", "dinner", "snack")
PROTEINS = ("chicken", "turkey", "beef", "pork", "fish", "shrimp", "eggs", "tofu", "beans", "dairy", "none")
ALLERGEN_TAGS = ("milk", "egg", "fish", "shellfish", "tree-nut", "peanut", "wheat", "gluten", "soy", "sesame")
GROUP_TAGS = ("meat", "poultry", "beef", "pork", "seafood")
TAGS = ALLERGEN_TAGS + GROUP_TAGS
EPS = 1e-6


class InputError(Exception):
    pass


def data_dir() -> Path:
    return Path(os.environ.get("FOND_DATA") or ROOT / "data")


def read_json(path):
    try:
        return json.loads(Path(path).read_text())
    except FileNotFoundError:
        raise InputError(f"{path} is missing") from None
    except json.JSONDecodeError as error:
        raise InputError(f"{path} is not valid JSON: {error}") from None


def load(folder=None) -> dict:
    folder = Path(folder or data_dir())
    foods = {f["id"]: f for f in read_json(folder / "ingredients.json")["ingredients"]}
    shelf = read_json(folder / "shelf_life.json")
    recipes = {}
    if (folder / "recipes").is_dir():
        for path in sorted((folder / "recipes").glob("*.json")):
            recipes[path.stem] = read_json(path)
    names = {}
    for food in foods.values():
        for key in (food["id"], food["name"], *food.get("aliases", [])):
            names.setdefault(" ".join(key.lower().split()), food["id"])

    concepts, concept_names, food_concepts = {}, {}, {}
    concepts_path = folder / "concepts.json"
    if concepts_path.exists():
        for c in read_json(concepts_path).get("concepts", []):
            cid = c["id"]
            concepts[cid] = c
            for key in (cid, c["name"], *c.get("aliases", [])):
                concept_names.setdefault(" ".join(key.lower().split()), cid)
            for member in c.get("members", []):
                food_concepts.setdefault(member, []).append(cid)

    equipment, equipment_names, equipment_presets = {}, {}, {}
    equipment_path = folder / "equipment.json"
    if equipment_path.exists():
        raw_eq = read_json(equipment_path)
        equipment_presets = raw_eq.get("presets", {})
        for eq in raw_eq.get("equipment", []):
            eid = eq["id"]
            equipment[eid] = eq
            for key in (eid, eq["name"], *eq.get("aliases", [])):
                equipment_names.setdefault(" ".join(key.lower().split()), eid)

    return {
        "dir": folder, "foods": foods, "shelf": shelf, "recipes": recipes, "names": names,
        "concepts": concepts, "concept_names": concept_names, "food_concepts": food_concepts,
        "equipment": equipment, "equipment_names": equipment_names, "equipment_presets": equipment_presets,
    }


def _concept_for(cat, key: str):
    cnames = cat.get("concept_names") or {}
    return cnames.get(key) or cnames.get(singular(key))


def resolve_detail(cat, text: str, defaults=None) -> dict:
    """Resolve a food string to a canonical catalog id with explanation of how it resolved.
    Precedence: household default matrix > exact food id > concept default (for generic concepts) >
    exact name/alias > unique partial match."""
    key = " ".join(text.lower().split())
    if not key:
        raise InputError("no food given")
    food_defaults = { " ".join(k.lower().split()): v for k, v in ((defaults or {}).get("food") or {}).items() }
    cid = _concept_for(cat, key)
    concept = cat.get("concepts", {}).get(cid) if cid else None

    def _result(fid: str, how: str, used_cid=None):
        if fid not in cat["foods"]:
            raise InputError(f'default "{text}" points to unknown food "{fid}"')
        c = cat.get("concepts", {}).get(used_cid) if used_cid else None
        alts = [m for m in c.get("members", []) if m != fid] if c else []
        primary_cid = used_cid or (cat.get("food_concepts", {}).get(fid) or [None])[0]
        return {"item": fid, "how": how, "concept": primary_cid, "alternatives": alts}

    # 1. Household default matrix (exact key or concept id)
    if key in food_defaults:
        return _result(food_defaults[key], "household_default", cid)
    if cid and cid in food_defaults:
        return _result(food_defaults[cid], "household_default", cid)

    # 2. Exact food id
    if key in cat["foods"]:
        return _result(key, "explicit", cid)

    # 3. Generic concept default (when the input names a multi-member concept, e.g. "chicken", "greens")
    if concept and key not in cat["foods"]:
        return _result(concept["default"], "concept_default", cid)

    # 4. Exact name or alias in the catalog
    if key in cat["names"]:
        return _result(cat["names"][key], "explicit")

    # 5. Unique partial word match
    words = key.replace("-", " ").split()
    hits = sorted({fid for name, fid in cat["names"].items()
                   if all(word in name.replace("-", " ") for word in words)})
    if len(hits) == 1:
        return _result(hits[0], "partial")
    if hits:
        shown = ", ".join(f"{fid} ({cat['foods'][fid]['name']})" for fid in hits[:8])
        more = f" and {len(hits) - 8} more" if len(hits) > 8 else ""
        raise InputError(f'"{text}" could be several foods: {shown}{more}. Type the id.')
    close = []
    candidates = list(cat["names"]) + list(cat.get("concept_names") or [])
    for name in difflib.get_close_matches(key, candidates, n=5, cutoff=0.6):
        fid = cat["names"].get(name) or cat["concepts"][cat["concept_names"][name]]["default"]
        if fid not in close:
            close.append(fid)
    hint = f" Did you mean: {', '.join(close)}?" if close else " Look it up in data/ingredients.json."
    raise InputError(f'unknown food "{text}".{hint}')


def resolve(cat, text: str, defaults=None) -> str:
    """The catalog id for a food the owner typed: an id, a name or an alias, a concept/default, or a unique part."""
    return resolve_detail(cat, text, defaults=defaults)["item"]


def resolve_equipment(cat, text: str) -> str:
    """Resolve an equipment id, name or alias to a canonical equipment id."""
    eq_map = cat.get("equipment_names") or {}
    if not eq_map:
        raise InputError("equipment catalog (data/equipment.json) is not loaded")
    key = " ".join(text.lower().split())
    if not key:
        raise InputError("no equipment given")
    if key in eq_map:
        return eq_map[key]
    words = key.replace("-", " ").split()
    hits = sorted({eid for name, eid in eq_map.items() if all(w in name.replace("-", " ") for w in words)})
    if len(hits) == 1:
        return hits[0]
    if hits:
        raise InputError(f'"{text}" could be several equipment items: {", ".join(hits[:8])}. Type the id.')
    close = list(dict.fromkeys(eq_map[n] for n in difflib.get_close_matches(key, list(eq_map), n=5, cutoff=0.6)))
    hint = f" Did you mean: {', '.join(close)}?" if close else " Run `equipment list --all`."
    raise InputError(f'unknown equipment "{text}".{hint}')


def satisfied_equipment(cat, owned) -> set:
    """All equipment ids satisfied by `owned`, including declared `satisfies` substitutes."""
    eq_cat = cat.get("equipment") or {}
    covered = set(owned)
    for eid in list(owned):
        for sub in (eq_cat.get(eid) or {}).get("satisfies", []):
            covered.add(sub)
    return covered


def capabilities_of(cat, owned) -> set:
    """Union of cooking capability tags provided by `owned` equipment."""
    eq_cat = cat.get("equipment") or {}
    caps = set()
    for eid in owned:
        caps.update((eq_cat.get(eid) or {}).get("capabilities", []))
    return caps


def missing_equipment(cat, recipe: dict, owned) -> list:
    """Equipment ids required by `recipe` that `owned` (plus substitutes) do not cover."""
    required = recipe.get("equipment") or []
    if not required or owned is None:
        return []
    covered = satisfied_equipment(cat, owned)
    return [eid for eid in required if eid not in covered]


def unit_word(word: str) -> str:
    unit = UNIT_WORDS.get(word.lower().rstrip("."))
    if unit is None:
        raise InputError(f'unknown unit "{word}"; use one of: {", ".join(UNITS)}')
    return unit


AMOUNT_RE = re.compile(r"^(?P<rest>.*?)\s*(?P<number>\d+(?:\.\d+)?|\.\d+)\s*(?P<unit>[A-Za-z]+\.?)?$")


def parse_amount(text: str):
    """'680g', '1.5 lb', '2 cups', '12' -> (number, unit). A number alone counts pieces (each)."""
    match = AMOUNT_RE.match(text.strip())
    if not match or match["rest"]:
        raise InputError(f'"{text}" is not an amount; write a number and a unit, like 680g, 1.5 lb, 2 cups or 12')
    number = float(match["number"])
    if number <= 0:
        raise InputError(f'"{text}": the amount must be more than 0')
    return number, unit_word(match["unit"]) if match["unit"] else "each"


def split_food_amount(text: str):
    """'chicken thighs 1.5 lb' -> ('chicken thighs', 1.5, 'lb'). With no amount: (text, None, None)."""
    text = text.strip()
    match = AMOUNT_RE.match(text)
    if match and match["rest"]:
        if match["unit"] and match["unit"].lower().rstrip(".") not in UNIT_WORDS:
            raise InputError(f'unknown unit "{match["unit"]}" in "{text}"; use one of: {", ".join(UNITS)}')
        number = float(match["number"])
        if number <= 0:
            raise InputError(f'"{text}": the amount must be more than 0')
        return match["rest"], number, unit_word(match["unit"]) if match["unit"] else "each"
    return text, None, None


def _need(food, field, why):
    value = food.get(field)
    if not value:
        raise InputError(f"{food['id']} has no {field}, so {why}")
    return value


def convert(cat, food_id: str, amount: float, unit: str) -> float:
    """An amount in any unit, in the food's pantry unit (g, ml or each)."""
    food = cat["foods"][food_id]
    to = food["unit"]
    if unit not in UNITS:
        raise InputError(f'unknown unit "{unit}"; use one of: {", ".join(UNITS)}')
    if unit == to:
        return amount
    if unit in MASS and to in MASS:
        return amount * MASS[unit] / MASS[to]
    if unit in VOLUME and to in VOLUME:
        return amount * VOLUME[unit] / VOLUME[to]
    why = f"{unit} cannot be converted to {to}"
    if unit in MASS:
        grams = amount * MASS[unit]
    elif unit in VOLUME:
        grams = amount * VOLUME[unit] * _need(food, "g_per_ml", why)
    else:
        grams = amount * _need(food, "g_each", why)
    if to == "g":
        return grams
    if to == "ml":
        return grams / _need(food, "g_per_ml", why)
    return grams / _need(food, "g_each", why)


def grams(cat, food_id: str, amount: float) -> float:
    food = cat["foods"][food_id]
    if food["unit"] == "g":
        return amount
    if food["unit"] == "each":
        return amount * _need(food, "g_each", "its nutrition cannot be computed")
    return amount * _need(food, "g_per_ml", "its nutrition cannot be computed")


def nutrition(cat, food_id: str, amount: float) -> dict:
    """Nutrition of an amount given in the food's pantry unit."""
    weight = grams(cat, food_id, amount)
    per = cat["foods"][food_id]["per_100g"]
    return {k: per.get(k, 0) * weight / 100 for k in NUTRIENTS}


def add_nutrition(total: dict, part: dict, factor: float = 1.0) -> dict:
    for k in NUTRIENTS:
        total[k] = total.get(k, 0) + part.get(k, 0) * factor
    return total


def zero() -> dict:
    return {k: 0.0 for k in NUTRIENTS}


def ingredient_amount(cat, ingredient: dict, factor: float = 1.0) -> float:
    return convert(cat, ingredient["item"], ingredient["amount"], ingredient["unit"]) * factor


def recipe_serving(cat, recipe: dict) -> dict:
    """Nutrition of one serving: the ingredients that are not optional, divided by the servings."""
    total = zero()
    for ing in recipe["ingredients"]:
        if not ing.get("optional"):
            add_nutrition(total, nutrition(cat, ing["item"], ingredient_amount(cat, ing)))
    return {k: v / recipe["servings"] for k, v in total.items()}


def number(x: float) -> str:
    if abs(x - round(x)) < 0.005:
        return str(int(round(x)))
    return f"{x:.2f}".rstrip("0").rstrip(".")


def fmt(cat, food_id: str, amount: float) -> str:
    """An amount in the food's pantry unit, rounded for reading."""
    unit = cat["foods"][food_id]["unit"]
    if unit == "each":
        return number(round(amount, 2))
    shown = round(amount) if amount >= 10 else round(amount, 1)
    return f"{number(shown)} {unit}"


def quarters(x: float) -> str:
    whole, part = divmod(round(x * 4), 4)
    frac = {0: "", 1: "1/4", 2: "1/2", 3: "3/4"}[part]
    if not whole:
        return frac or "0"
    return f"{whole} {frac}".strip()


def friendly(amount: float, unit: str) -> str:
    """A recipe amount in its own unit, rounded the way a cook measures it."""
    if unit in ("tsp", "tbsp", "cup"):
        text = quarters(amount)
        if text == "0":
            text = "a pinch of" if unit == "tsp" else "1/4"
        return f"{text} {unit}" if unit != "cup" or amount <= 1.125 else f"{text} cups"
    if unit in ("g", "ml"):
        return f"{number(max(round(amount), 1))} {unit}"
    if unit == "each":
        return number(max(round(amount * 2) / 2, 0.5))
    return f"{number(round(amount, 2))} {unit}"


SYNONYMS = {
    "dairy": ["milk"],
    "nut": ["tree-nut", "peanut"],
    "tree-nut": ["tree-nut"],
    "red-meat": ["meat"],
    "vegetarian": ["meat", "poultry", "seafood"],
    "vegan": ["meat", "poultry", "seafood", "milk", "egg"],
}


def singular(word: str) -> str:
    if len(word) <= 3 or word.endswith("ss"):
        return word
    if word.endswith("ies"):
        return word[:-3] + "y"
    if word.endswith(("oes", "ses", "xes", "ches", "shes")):
        return word[:-2]
    return word[:-1] if word.endswith("s") else word


def word_terms(word: str):
    """(forms, tags) of a profile word: the word and its singular, matched against a food's id, tags, name and
    aliases; and the tags its synonyms stand for, matched against tags only."""
    key = "-".join(word.lower().split())
    forms = list(dict.fromkeys(f for f in (key, singular(key)) if f))
    tags = list(dict.fromkeys(t for f in forms for t in SYNONYMS.get(f, [])))
    return forms, tags


def term_matches(food: dict, term: str) -> bool:
    if term == food["id"] or term in food.get("tags", []):
        return True
    phrase = re.compile(r"\b" + re.escape(term.replace("-", " ")) + r"(s|es)?\b")
    texts = [food["name"].lower().replace("-", " "), *(a.lower().replace("-", " ") for a in food.get("aliases", []))]
    return any(phrase.search(text) for text in texts)


def matches_word(food: dict, word: str) -> bool:
    """Whether a word from the profile's avoid or allergies list names this food: its id, a tag, or whole words of
    its name or of an alias, after plurals and synonyms (README, "The owner's settings")."""
    forms, tags = word_terms(word)
    return any(term_matches(food, f) for f in forms) or any(t in food.get("tags", []) for t in tags)


def household_restrictions(profile: dict, member_id: str | None = None) -> tuple[list, list]:
    """(allergies, avoid) combining top-level profile lists with member lists (all members, or one member_id)."""
    allergies = list(profile.get("allergies") or []) if isinstance(profile.get("allergies"), list) else []
    avoid = list(profile.get("avoid") or []) if isinstance(profile.get("avoid"), list) else []
    members = profile.get("members")
    if isinstance(members, list):
        for member in members:
            if not isinstance(member, dict):
                continue
            if member_id is not None and member.get("id") != member_id:
                continue
            for src, dst in ((member.get("allergies"), allergies), (member.get("avoid"), avoid)):
                if isinstance(src, list):
                    for word in src:
                        if word not in dst:
                            dst.append(word)
    return allergies, avoid


def profile_problems(cat, profile: dict) -> list:
    """(rule, message) for each allergy or avoid word that names no food and no tag: a word that matches
    nothing would let the food it meant through."""
    problems = []

    def check_words(owner: dict, prefix: str, where_prefix: str):
        for key, label in (("allergies", "allergy"), ("avoid", "avoid")):
            words = owner.get(key) or []
            if not isinstance(words, list) or not all(isinstance(w, str) for w in words):
                problems.append(("profile", f"{where_prefix}{key} must be a list of words"))
                continue
            for word in words:
                forms, tags = word_terms(word)
                if any(t in TAGS for t in forms + tags) or any(matches_word(f, word) for f in cat["foods"].values()):
                    continue
                problems.append(("profile", f"{prefix}{label} word '{word}' matches no food or tag; use a food's name "
                                            f"or one of: {', '.join(TAGS)}"))

    check_words(profile, "", "profile.json ")
    if "members" in profile and profile["members"] is not None:
        members = profile["members"]
        if not isinstance(members, list) or not all(isinstance(m, dict) for m in members):
            problems.append(("profile", "profile.json members must be a list of objects"))
        else:
            for member in members:
                mid = member.get("id") or member.get("name") or "member"
                check_words(member, f"member '{mid}' ", f"member '{mid}' ")
    return problems


class Refused(InputError):
    """A request the profile's restrictions forbid (exit code 1)."""


def refuse_profile(cat, profile: dict):
    problems = profile_problems(cat, profile)
    if problems:
        raise Refused("; ".join(m for _, m in problems))


def kcal_problem(food: dict):
    """The 4/4/9 check, fiber-aware: 4 x protein + 4 x (carbs - fiber) + 2 x fiber + 9 x fat + 7 x alcohol must
    agree with kcal within 20 kcal or 15%. Returns a message, or None."""
    per = food["per_100g"]
    expected = (4 * per["protein"] + 4 * (per["carbs"] - per["fiber"]) + 2 * per["fiber"] + 9 * per["fat"]
                + 7 * per.get("alcohol", 0))
    allowed = max(20, 0.15 * per["kcal"])
    if abs(per["kcal"] - expected) > allowed:
        return f"{food['id']}: kcal {per['kcal']} but its macros give {expected:.0f} (allowed ±{allowed:.0f})"
    return None


def restricted(profile: dict, food: dict, member_id: str | None = None):
    """('allergy' or 'avoid', word) when the profile (or any household member) forbids this food, else None."""
    allergies, avoid = household_restrictions(profile, member_id=member_id)
    for label, words in (("allergy", allergies), ("avoid", avoid)):
        for word in words:
            if matches_word(food, word):
                return label, word
    return None


def recipe_problems(cat, recipe, profile=None, file_id=None) -> list:
    """The rule breaks of one recipe, as (rule, message) pairs. The plan checker and `recipe check` use this."""
    problems = []

    def bad(rule, message):
        problems.append((rule, message))

    if not isinstance(recipe, dict):
        return [("field", "a recipe must be a JSON object")]
    rid = recipe.get("id")
    if not isinstance(rid, str) or not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", rid):
        bad("field", "id must be lowercase words joined by -")
    elif file_id is not None and rid != file_id:
        bad("field", f'id "{rid}" is not the file name "{file_id}"')
    if not isinstance(recipe.get("name"), str) or not recipe.get("name", "").strip():
        bad("field", "name is missing")
    servings = recipe.get("servings")
    if not isinstance(servings, (int, float)) or isinstance(servings, bool) or servings <= 0:
        bad("field", "servings must be a number more than 0")
    minutes = recipe.get("minutes")
    if not isinstance(minutes, dict) or not all(
            isinstance(minutes.get(k), (int, float)) and minutes.get(k) >= 0 for k in ("active", "total")):
        bad("field", "minutes must be {\"active\": N, \"total\": N} (and \"ahead\": true when made ahead)")
    elif minutes["active"] > minutes["total"]:
        bad("field", "minutes.active is more than minutes.total")
    elif not isinstance(minutes.get("ahead", False), bool) or set(minutes) - {"active", "total", "ahead"}:
        bad("field", "minutes takes only active, total and ahead (true or false)")
    meals = recipe.get("meals")
    if not isinstance(meals, list) or not meals:
        bad("field", f"meals must be a list of: {', '.join(MEALS)}")
    else:
        for meal in meals:
            if meal not in MEALS:
                bad("field", f'meals: "{meal}" is not one of {", ".join(MEALS)}')
    for key in ("cuisine", "protein"):
        value = recipe.get(key)
        if not isinstance(value, str) or not re.fullmatch(r"[a-z]+", value or ""):
            bad("field", f"{key} must be one lowercase word")
    if isinstance(recipe.get("protein"), str) and recipe["protein"] not in PROTEINS:
        bad("field", f'protein "{recipe["protein"]}" is not one of {", ".join(PROTEINS)}')
    keeps = recipe.get("keeps_days")
    if not isinstance(keeps, int) or isinstance(keeps, bool) or keeps < 0:
        bad("field", "keeps_days must be a whole number of days")
    steps = recipe.get("steps")
    if not isinstance(steps, list) or not steps or not all(isinstance(s, str) and s.strip() for s in steps):
        bad("field", "steps must be a list of sentences")
    if not isinstance(recipe.get("source"), str) or not recipe.get("source"):
        bad("field", "source is missing (fond, chef, owner or a URL)")
    if "equipment" in recipe:
        eq_list = recipe["equipment"]
        if not isinstance(eq_list, list) or not all(isinstance(e, str) for e in eq_list):
            bad("field", "equipment must be a list of equipment ids")
        elif cat.get("equipment"):
            for eid in eq_list:
                if eid not in cat["equipment"]:
                    bad("unknown", f'equipment: unknown equipment "{eid}"')
    ingredients = recipe.get("ingredients")
    if not isinstance(ingredients, list) or not ingredients:
        bad("field", "ingredients must be a list")
        return problems
    for n, ing in enumerate(ingredients, 1):
        where = f"ingredient {n}"
        if not isinstance(ing, dict):
            bad("field", f"{where} must be an object")
            continue
        extra = set(ing) - {"item", "amount", "unit", "optional", "note"}
        if extra:
            bad("field", f"{where}: unknown field {', '.join(sorted(extra))}")
        item = ing.get("item")
        if item not in cat["foods"]:
            bad("unknown", f'{where}: unknown food "{item}"')
            continue
        where = f"{where} ({item})"
        amount = ing.get("amount")
        if not isinstance(amount, (int, float)) or isinstance(amount, bool) or amount <= 0:
            bad("field", f"{where}: amount must be a number more than 0")
            continue
        try:
            convert(cat, item, amount, ing.get("unit"))
            nutrition(cat, item, 1)
        except InputError as error:
            bad("amount", f"{where}: {error}")
        if profile and not ing.get("optional"):
            hit = restricted(profile, cat["foods"][item])
            if hit:
                bad(hit[0], f'{where} is in the profile\'s {"allergies" if hit[0] == "allergy" else "avoid"} '
                            f'("{hit[1]}")')
    return problems
