"""The real reference data in data/: every food, shelf class, recipe and the starter cart follow the README.
These tests skip when data/ingredients.json does not exist yet."""
import re
from collections import Counter

import pytest
from conftest import ROOT, catalog, pantry_mod

DATA = ROOT / "data"
pytestmark = pytest.mark.skipif(not (DATA / "ingredients.json").exists(),
                                reason="data/ingredients.json not written yet")
ID = re.compile(r"[a-z0-9]+(-[a-z0-9]+)*")


@pytest.fixture(scope="module")
def real():
    return catalog.load(DATA)


def foods(real):
    return list(real["foods"].values())


def test_food_ids_are_unique(real):
    raw = catalog.read_json(DATA / "ingredients.json")["ingredients"]
    counts = Counter(f["id"] for f in raw)
    assert [i for i, n in counts.items() if n > 1] == []


def test_names_and_aliases_are_unique_and_lowercase(real):
    owner = {}
    clashes = []
    for food in foods(real):
        for alias in food["aliases"]:
            assert alias == alias.lower(), f"{food['id']}: alias {alias!r} is not lowercase"
        for key in {food["id"], food["name"].lower(), *food["aliases"]}:
            if owner.setdefault(key, food["id"]) != food["id"]:
                clashes.append(f"{key!r}: {owner[key]} and {food['id']}")
    assert clashes == []


def test_every_food_has_the_fields_the_readme_gives(real):
    problems = []
    classes = real["shelf"]["classes"]
    for food in foods(real):
        fid = food["id"]

        def bad(message):
            problems.append(f"{fid}: {message}")

        if not ID.fullmatch(fid):
            bad("id is not lowercase words joined by -")
        if not isinstance(food.get("name"), str) or not food["name"].strip():
            bad("no name")
        if not isinstance(food.get("aliases"), list):
            bad("aliases is not a list")
        tags = food.get("tags")
        if not isinstance(tags, list):
            bad("tags is missing (a list, may be empty)")
        else:
            for tag in tags:
                if tag not in catalog.TAGS:
                    bad(f"tag {tag!r} is not in the vocabulary")
        if food.get("section") not in catalog.SECTIONS:
            bad(f"section {food.get('section')!r}")
        if food.get("shelf") not in classes:
            bad(f"shelf {food.get('shelf')!r} is not a class of shelf_life.json")
        elif pantry_mod.place_days(classes[food["shelf"]], food.get("storage")) is None:
            bad(f"storage {food.get('storage')!r} has no days in class {food['shelf']}")
        if food.get("unit") not in ("g", "ml", "each"):
            bad(f"unit {food.get('unit')!r}")
        if food.get("unit") == "each" and not (isinstance(food.get("g_each"), (int, float)) and food["g_each"] > 0):
            bad("unit each needs g_each")
        if food.get("unit") == "ml" and not food.get("g_per_ml"):
            bad("unit ml needs g_per_ml for its nutrition")
        for key in ("g_each", "g_per_ml"):
            if key in food and not (isinstance(food[key], (int, float)) and food[key] > 0):
                bad(f"{key} must be a number more than 0")
        buy = food.get("buy")
        if not isinstance(buy, dict) or not isinstance(buy.get("amount"), (int, float)) or buy["amount"] <= 0 \
                or not isinstance(buy.get("label"), str):
            bad("buy needs amount (more than 0) and label")
        if "staple" in food and not isinstance(food["staple"], bool):
            bad("staple must be true or false")
        if "ripens" in food and not (isinstance(food["ripens"], int) and food["ripens"] > 0):
            bad("ripens must be a whole number of days")
        per = food.get("per_100g")
        if not isinstance(per, dict) or any(not isinstance(per.get(k), (int, float)) or per[k] < 0
                                            for k in catalog.NUTRIENTS):
            bad("per_100g needs kcal, protein, carbs, fat and fiber, each 0 or more")
        elif per["fiber"] > per["carbs"] + 0.01:
            bad("fiber is more than carbs (carbs include fiber)")
        elif set(per) - {*catalog.NUTRIENTS, "alcohol"}:
            bad(f"per_100g has unknown keys {sorted(set(per) - {*catalog.NUTRIENTS, 'alcohol'})}")
        elif "alcohol" in per and not (isinstance(per["alcohol"], (int, float)) and per["alcohol"] >= 0):
            bad("per_100g alcohol must be grams, 0 or more")
        if not isinstance(food.get("source"), str) or not food["source"].strip():
            bad("no source")
    assert problems == []


def test_kcal_agrees_with_the_macros(real):
    assert [p for p in map(catalog.kcal_problem, foods(real)) if p] == []


def test_shelf_classes(real):
    shelf = real["shelf"]
    assert isinstance(shelf.get("use_soon_days"), int)
    problems = []
    for name, cls in shelf["classes"].items():
        places = [p for p in catalog.PLACES if pantry_mod.place_days(cls, p) is not None]
        if not re.fullmatch(r"[a-z]+:[a-z-]+", name):
            problems.append(f"{name}: not category:kind")
        if not places:
            problems.append(f"{name}: no storage place")
        unknown = set(cls) - {*catalog.PLACES, "opened", "thawed", "perishable"}
        if unknown:
            problems.append(f"{name}: unknown keys {sorted(unknown)}")
        if not isinstance(cls.get("perishable"), bool):
            problems.append(f"{name}: perishable must be true or false")
        for place in cls.get("opened", {}):
            if place not in places:
                problems.append(f"{name}: opened days for {place}, which is not a place of the class")
        if "thawed" in cls and "freezer" not in places:
            problems.append(f"{name}: thawed days but no freezer")
    assert problems == []


def test_every_recipe_follows_the_rules(real):
    problems = []
    for rid, recipe in real["recipes"].items():
        problems += [f"{rid}: {rule}: {message}" for rule, message in catalog.recipe_problems(real, recipe, None, rid)]
    assert problems == []


def test_recipes_have_nutrition(real):
    for rid, recipe in real["recipes"].items():
        serving = catalog.recipe_serving(real, recipe)
        assert serving["kcal"] > 50, rid


def test_starter_cart(real):
    cart = catalog.read_json(DATA / "starter_cart.json")
    missing = []
    for entry in cart["fresh"]:
        assert set(entry) <= {"item", "or", "optional", "note"}, entry
        for item in [entry["item"], *entry.get("or", [])]:
            if item not in real["foods"]:
                missing.append(item)
    for item in cart["staples"]:
        if item not in real["foods"]:
            missing.append(item)
        elif not real["foods"][item].get("staple"):
            missing.append(f"{item} (not marked staple)")
    assert missing == []


def test_concepts_graph_is_valid(real):
    assert real["concepts"], "data/concepts.json should define canonical food concepts"
    problems = []
    for cid, c in real["concepts"].items():
        if not ID.fullmatch(cid):
            problems.append(f"{cid}: invalid id")
        if c["default"] not in real["foods"]:
            problems.append(f"{cid}: default {c['default']!r} not in ingredients.json")
        if c["default"] not in c["members"]:
            problems.append(f"{cid}: default {c['default']!r} is not in members")
        for m in c["members"]:
            if m not in real["foods"]:
                problems.append(f"{cid}: member {m!r} not in ingredients.json")
    assert problems == []


def test_equipment_catalog_is_valid(real):
    assert real["equipment"], "data/equipment.json should define canonical equipment"
    assert set(real["equipment_presets"]) >= {"minimal", "standard", "well-equipped"}
    problems = []
    for eid, eq in real["equipment"].items():
        if not ID.fullmatch(eid):
            problems.append(f"{eid}: invalid id")
        if eq.get("category") not in ("appliance", "cookware", "bakeware", "prep"):
            problems.append(f"{eid}: invalid category {eq.get('category')!r}")
        for sub in eq.get("satisfies", []):
            if sub not in real["equipment"]:
                problems.append(f"{eid}: satisfies unknown equipment {sub!r}")
    for preset, items in real["equipment_presets"].items():
        for eid in items:
            if eid not in real["equipment"]:
                problems.append(f"preset {preset}: unknown equipment {eid!r}")
    assert problems == []


def test_every_recipe_has_valid_equipment_list(real):
    for rid, recipe in real["recipes"].items():
        assert isinstance(recipe.get("equipment"), list), f"{rid}: missing equipment list"
        for eid in recipe["equipment"]:
            assert eid in real["equipment"], f"{rid}: unknown equipment {eid!r}"
