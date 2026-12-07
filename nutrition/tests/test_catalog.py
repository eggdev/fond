"""Names, amounts, units and nutrition (scripts/catalog.py)."""
import pytest
from conftest import catalog

InputError = catalog.InputError


@pytest.mark.parametrize("text,expected", [
    ("chicken-thigh", "chicken-thigh"),
    ("Chicken Thighs", "chicken-thigh"),
    ("chicken thighs, boneless skinless", "chicken-thigh"),
    ("  egg ", "eggs"),
    ("thigh", "chicken-thigh"),
    ("greek", "greek-yogurt"),
    ("shoyu", "soy-sauce"),
])
def test_resolve_by_id_name_alias_or_unique_part(cat, text, expected):
    assert catalog.resolve(cat, text) == expected


def test_resolve_ambiguous_lists_the_choices(cat):
    cat["foods"]["chicken-breast"] = {**cat["foods"]["chicken-thigh"], "id": "chicken-breast",
                                      "name": "chicken breast", "aliases": []}
    cat["names"].update({"chicken-breast": "chicken-breast", "chicken breast": "chicken-breast"})
    with pytest.raises(InputError, match="could be several foods: chicken-breast .*chicken-thigh .*Type the id"):
        catalog.resolve(cat, "chicken")
    assert catalog.resolve(cat, "beef") == "ground-beef"


def test_resolve_unknown_suggests_close_names(cat):
    with pytest.raises(InputError, match='unknown food "brocoli". Did you mean: broccoli'):
        catalog.resolve(cat, "brocoli")
    with pytest.raises(InputError, match="Look it up"):
        catalog.resolve(cat, "zzzz")
    with pytest.raises(InputError, match="no food"):
        catalog.resolve(cat, "  ")


@pytest.mark.parametrize("text,expected", [
    ("680g", (680, "g")), ("1.5 lb", (1.5, "lb")), ("2 cups", (2, "cup")), ("12", (12, "each")),
    (".5 kg", (0.5, "kg")), ("3 Tbsp", (3, "tbsp")), ("1 L", (1, "l")), ("4 pieces", (4, "each")),
    ("2 tsp.", (2, "tsp")), ("10 oz", (10, "oz")),
])
def test_parse_amount(text, expected):
    assert catalog.parse_amount(text) == expected


@pytest.mark.parametrize("text", ["", "lots", "2 handfuls", "0 g", "g 2", "-1 g"])
def test_parse_amount_errors(text):
    with pytest.raises(InputError):
        catalog.parse_amount(text)


@pytest.mark.parametrize("text,expected", [
    ("chicken thighs 1.5 lb", ("chicken thighs", 1.5, "lb")),
    ("eggs 12", ("eggs", 12, "each")),
    ("spinach 300g", ("spinach", 300, "g")),
    ("milk", ("milk", None, None)),
])
def test_split_food_amount(text, expected):
    assert catalog.split_food_amount(text) == expected


def test_split_food_amount_unknown_unit():
    with pytest.raises(InputError, match='unknown unit "handfuls"'):
        catalog.split_food_amount("spinach 2 handfuls")


@pytest.mark.parametrize("food,amount,unit,expected", [
    ("chicken-thigh", 1.5, "lb", 680.4),
    ("chicken-thigh", 1, "kg", 1000),
    ("chicken-thigh", 10, "oz", 283.5),
    ("milk", 1, "cup", 236.6),
    ("milk", 1, "l", 1000),
    ("milk", 103, "g", 100),
    ("olive-oil", 2, "tbsp", 29.58),
    ("white-rice", 1, "cup", 236.6 * 0.78),
    ("eggs", 100, "g", 2),
    ("eggs", 3, "each", 3),
    ("lemon", 170, "g", 2),
    ("salt", 1, "tsp", 4.93 * 1.2),
])
def test_convert(cat, food, amount, unit, expected):
    assert catalog.convert(cat, food, amount, unit) == pytest.approx(expected)


@pytest.mark.parametrize("food,unit,missing", [
    ("chicken-thigh", "cup", "g_per_ml"),
    ("chicken-thigh", "each", "g_each"),
    ("spinach", "tbsp", "g_per_ml"),
    ("eggs", "cup", "g_per_ml"),
])
def test_convert_needs_the_field(cat, food, unit, missing):
    with pytest.raises(InputError, match=f"{food} has no {missing}"):
        catalog.convert(cat, food, 1, unit)


def test_convert_unknown_unit(cat):
    with pytest.raises(InputError, match="unknown unit"):
        catalog.convert(cat, "spinach", 1, "pinch")


def test_nutrition_of_an_amount(cat):
    n = catalog.nutrition(cat, "chicken-thigh", 200)
    assert n["kcal"] == pytest.approx(242)
    assert n["protein"] == pytest.approx(39.4)
    eggs = catalog.nutrition(cat, "eggs", 2)
    assert eggs["kcal"] == pytest.approx(143)
    milk = catalog.nutrition(cat, "milk", 100)
    assert milk["kcal"] == pytest.approx(61 * 1.03)


def test_recipe_serving_skips_optional_and_divides(cat):
    recipe = cat["recipes"]["beef-tacos"]
    serving = catalog.recipe_serving(cat, recipe)
    beef = 454 * 2.54
    tortillas = 8 * 45 * 3.12
    avocado = 2 * 150 * 1.60
    lemon = 85 * 0.29
    assert serving["kcal"] == pytest.approx((beef + tortillas + avocado + lemon) / 4)


def test_friendly_amounts():
    assert catalog.friendly(1.5, "cup") == "1 1/2 cups"
    assert catalog.friendly(0.75, "cup") == "3/4 cup"
    assert catalog.friendly(0.3, "tbsp") == "1/4 tbsp"
    assert catalog.friendly(0.05, "tsp") == "a pinch of tsp"
    assert catalog.friendly(453.6, "g") == "454 g"
    assert catalog.friendly(141.75, "g") == "142 g"
    assert catalog.friendly(12.4, "g") == "12 g"
    assert catalog.friendly(2.6, "each") == "2.5"


@pytest.mark.parametrize("word,food,hit", [
    ("cilantro", "cilantro", True),
    ("Cilantro", "cilantro", True),
    ("coriander leaves", "cilantro", True),
    ("peanut", "peanut-butter", True),
    ("peanut butter", "peanut-butter", True),
    ("peanuts", "peanut-butter", True),
    ("egg", "eggs", True),
    ("eggs", "eggs", True),
    ("beef", "ground-beef", True),
    ("meat", "ground-beef", True),
    ("poultry", "chicken-thigh", True),
    ("meat", "chicken-thigh", False),
    ("seafood", "chicken-thigh", False),
    ("pea", "peanut-butter", False),
    ("milk", "greek-yogurt", True),
    ("gluten", "soy-sauce", True),
    ("soy", "soy-sauce", True),
    ("lean", "ground-beef", True),
    ("lea", "ground-beef", False),
])
def test_avoid_words_match_foods(cat, word, food, hit):
    assert catalog.matches_word(cat["foods"][food], word) is hit


def test_recipe_problems_of_good_recipes(cat):
    for rid, recipe in cat["recipes"].items():
        assert catalog.recipe_problems(cat, recipe, None, rid) == []


def test_recipe_problems_find_each_rule(cat, profile):
    recipe = dict(cat["recipes"]["lemon-chicken-rice"])
    recipe.update(id="Bad Id", meals=["brunch"], protein="lamb", keeps_days=-1, servings=0,
                  minutes={"active": 50, "total": 45}, steps=[], source="")
    recipe["ingredients"] = [{"item": "unicorn", "amount": 1, "unit": "g"},
                             {"item": "chicken-thigh", "amount": 1, "unit": "cup"},
                             {"item": "cilantro", "amount": 0, "unit": "g"},
                             {"item": "cilantro", "amount": 5, "unit": "g", "colour": "green"}]
    found = catalog.recipe_problems(cat, recipe, profile, "lemon-chicken-rice")
    text = " | ".join(f"{r}: {m}" for r, m in found)
    for part in ["id must be", "brunch", "lamb", "keeps_days", "servings", "minutes.active", "steps", "source",
                 'unknown food "unicorn"', "g_per_ml", "amount must be", "unknown field colour",
                 "avoid: ingredient 4 (cilantro)"]:
        assert part in text, part


def test_recipe_problems_id_must_match_file(cat):
    found = catalog.recipe_problems(cat, cat["recipes"]["beef-ragu"], None, "beef-stew")
    assert found == [("field", 'id "beef-ragu" is not the file name "beef-stew"')]


def test_optional_avoided_food_is_allowed(cat, profile):
    assert catalog.recipe_problems(cat, cat["recipes"]["beef-tacos"], profile, "beef-tacos") == []
    hit = catalog.recipe_problems(cat, cat["recipes"]["cilantro-chicken"], profile, "cilantro-chicken")
    assert [r for r, _ in hit] == ["avoid"]
    profile["allergies"] = ["peanut"]
    hit = catalog.recipe_problems(cat, cat["recipes"]["pb-banana-wrap"], profile, "pb-banana-wrap")
    assert [r for r, _ in hit] == ["allergy"]


def test_vegetarian_avoid_list(cat):
    profile = {"avoid": ["meat", "poultry", "seafood"]}
    blocked = sorted(fid for fid, food in cat["foods"].items() if catalog.restricted(profile, food))
    assert blocked == ["chicken-thigh", "ground-beef"]


def test_kcal_rule_is_fiber_aware(cat):
    assert [catalog.kcal_problem(f) for f in cat["foods"].values()] == [None] * len(cat["foods"])
    food = {"id": "x", "per_100g": {"kcal": 100, "protein": 0, "carbs": 25, "fiber": 25, "fat": 0}}
    assert catalog.kcal_problem(food) is not None
    food["per_100g"]["kcal"] = 60
    assert catalog.kcal_problem(food) is None
    food = {"id": "spice", "per_100g": {"kcal": 10, "protein": 0, "carbs": 7, "fiber": 0, "fat": 0}}
    assert catalog.kcal_problem(food) is None
    wine = {"id": "wine", "per_100g": {"kcal": 82, "protein": 0.1, "carbs": 2.6, "fiber": 0, "fat": 0}}
    assert catalog.kcal_problem(wine) is not None
    wine["per_100g"]["alcohol"] = 10.4
    assert catalog.kcal_problem(wine) is None


def test_made_ahead_minutes(cat):
    recipe = cat["recipes"]["yogurt-oats"]
    assert catalog.recipe_problems(cat, recipe, None, "yogurt-oats") == []
    recipe["minutes"]["ahead"] = "yes"
    assert catalog.recipe_problems(cat, recipe, None, "yogurt-oats")[0][1].startswith("minutes takes only")


@pytest.mark.parametrize("word,food,hit", [
    ("Peanuts", "peanut-butter", True),
    ("nuts", "peanut-butter", True),
    ("dairy", "greek-yogurt", True),
    ("dairy", "milk", True),
    ("vegan", "eggs", True),
    ("vegan", "milk", True),
    ("vegan", "chicken-thigh", True),
    ("vegan", "spinach", False),
    ("vegetarian", "ground-beef", True),
    ("vegetarian", "eggs", False),
    ("red meat", "ground-beef", True),
    ("red meat", "chicken-thigh", False),
    ("coriander", "cilantro", True),
    ("EGGS ", "eggs", True),
    ("lemons", "lemon", True),
])
def test_restriction_words_are_normalized_with_synonyms(cat, word, food, hit):
    assert catalog.matches_word(cat["foods"][food], word) is hit


def test_synonyms_match_tags_only_and_aliases_match_whole_words():
    coconut = {"id": "coconut-milk", "name": "coconut milk, canned", "aliases": ["fresh coriander mix"], "tags": []}
    assert not catalog.matches_word(coconut, "dairy")
    assert catalog.matches_word(coconut, "milk")
    assert catalog.matches_word(coconut, "coriander")
    assert not catalog.matches_word(coconut, "corian")


def test_profile_words_that_match_nothing_are_errors(cat):
    assert catalog.profile_problems(cat, {"allergies": ["peanuts", "sesame", "tree nuts"], "avoid": ["dairy"]}) == []
    problems = catalog.profile_problems(cat, {"allergies": ["peanutz"], "avoid": ["", "unicorn meat"]})
    assert [m.split(" matches")[0] for _, m in problems] == ["allergy word 'peanutz'", "avoid word ''",
                                                              "avoid word 'unicorn meat'"]
    assert "tree-nut" in problems[0][1]
    assert catalog.profile_problems(cat, {"allergies": "peanut"})[0][1] == \
        "profile.json allergies must be a list of words"
    with pytest.raises(catalog.Refused, match="peanutz"):
        catalog.refuse_profile(cat, {"allergies": ["peanutz"]})
