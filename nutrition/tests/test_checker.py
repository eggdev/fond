"""The checker: the week played day by day against the pantry (scripts/week.py check)."""
import pytest
from conftest import D, add_lot, catalog, empty_pantry, meal, plan, rules, texts, week


@pytest.fixture
def dinners(profile):
    """A profile that plans only dinners, so each test writes just the meals it is about."""
    profile["plan_meals"] = ["dinner"]
    return profile


def check(cat, profile, pantry, p):
    return week.check(cat, profile, pantry, p)


def warnings_of(res, rule):
    return [w for w in res["warnings"] if w["rule"] == rule]


def grocery(res):
    return {line["item"]: line for line in res["grocery"]}


def test_pantry_first_then_whole_buy_amounts(cat, dinners):
    pantry = empty_pantry()
    add_lot(pantry, "chicken-thigh", 400)
    res = check(cat, dinners, pantry, plan([meal("2026-12-07", "dinner", recipe="lemon-chicken-rice", cook=8,
                                                 servings=2)]))
    assert res["errors"] == []
    g = grocery(res)
    assert g["chicken-thigh"]["packs"] == 2 and g["chicken-thigh"]["amount"] == 1360
    assert g["broccoli"]["packs"] == 2 and g["broccoli"]["amount"] == 900
    assert g["lemon"]["packs"] == 4
    assert g["broccoli"]["first"] == D("2026-12-07")
    assert "white-rice" not in g and "olive-oil" not in g
    assert res["used"] == [{"lot": 1, "name": "chicken thighs, boneless skinless", "amount": "400 g",
                            "uses": [{"date": D("2026-12-07"), "meal": "dinner", "amount": "400 g"}]}]
    draws = res["records"][0]["draws"]
    assert draws[0] == {"lot": 1, "item": "chicken-thigh", "amount": 400, "frozen": False, "bought": False}
    assert sum(d["amount"] for d in draws if d["item"] == "chicken-thigh") == pytest.approx(1360)


def test_grocery_is_sorted_by_section(cat, dinners):
    res = check(cat, dinners, empty_pantry(), plan([meal("2026-12-07", "dinner", recipe="beef-tacos")]))
    assert [line["section"] for line in res["grocery"]] == ["produce", "produce", "meat-seafood", "bakery"]
    assert "cilantro" not in grocery(res)


def test_fifo_and_spoiled_lots_are_not_used(cat, dinners):
    pantry = empty_pantry()
    add_lot(pantry, "broccoli", 450, "2026-12-03")
    fresh = add_lot(pantry, "broccoli", 450, "2026-12-06")
    p = plan([meal("2026-12-07", "dinner", recipe="chicken-teriyaki", cook=4, servings=4),
              meal("2026-12-08", "dinner", recipe="lemon-chicken-rice", cook=4, servings=4),
              meal("2026-12-09", "dinner", recipe="chicken-teriyaki", cook=4, servings=4)], days=3)
    res = check(cat, dinners, pantry, p)
    used = {u["lot"]: [(x["date"], x["amount"]) for x in u["uses"]] for u in res["used"]}
    assert used[1] == [(D("2026-12-07"), "300 g"), (D("2026-12-08"), "150 g")]
    assert used[fresh["id"]] == [(D("2026-12-08"), "300 g"), (D("2026-12-09"), "150 g")]
    assert grocery(res)["broccoli"]["packs"] == 1


def test_a_lot_that_expires_mid_week_cannot_be_used_after(cat, dinners):
    pantry = empty_pantry()
    add_lot(pantry, "broccoli", 450, "2026-12-03")
    p = plan([meal("2026-12-07", "dinner", out="Out."),
              meal("2026-12-08", "dinner", out="Out."),
              meal("2026-12-09", "dinner", recipe="chicken-teriyaki", cook=4, servings=4),
              meal("2026-12-10", "dinner", out="Out.")], days=4)
    res = check(cat, dinners, pantry, p)
    assert res["used"] == []
    assert grocery(res)["broccoli"]["packs"] == 1
    waste = warnings_of(res, "waste")
    assert [w["where"] for w in waste] == ["lot 1"]
    assert "450 g of broccoli spoils after 2026-12-08" in waste[0]["message"]


def test_bought_food_that_spoils_before_use_is_frozen(cat, dinners):
    p = plan([meal(f"2026-12-{d:02d}", "dinner", out="Out.") for d in range(7, 11)]
             + [meal("2026-12-11", "dinner", recipe="cilantro-chicken", servings=2)], days=5)
    dinners["avoid"] = []
    res = check(cat, dinners, empty_pantry(), p)
    spoils = warnings_of(res, "spoils before use")
    chicken = [w for w in spoils if "chicken" in w["message"]]
    assert chicken and "Freeze it on the shop day" in chicken[0]["message"]
    assert "good until 2026-12-08" in chicken[0]["message"]
    line = grocery(res)["chicken-thigh"]
    assert line["freeze_packs"] == 1 and line["first"] == D("2026-12-11")
    assert "freeze 1 on the shop day" in week.grocery_text(line)
    assert res["records"][-1]["thaw"] == [{"lot": res["records"][-1]["draws"][0]["lot"], "item": "chicken-thigh",
                                           "amount": 450, "whole": False, "bought": True}]
    assert week.thaw_text(cat, res["records"][-1]["thaw"][0]) == (
        "move 450 g chicken thighs, boneless skinless (bought and frozen on the shop day) to the fridge")
    cilantro = [w for w in spoils if "cilantro" in w["message"]]
    assert not cilantro


def test_bought_food_that_cannot_be_frozen_is_bought_later(cat, dinners):
    p = plan([meal(f"2026-12-{d:02d}", "dinner", out="Out.") for d in range(7, 13)]
             + [meal("2026-12-13", "dinner", recipe="chicken-teriyaki", servings=2, cook=2)], days=7)
    res = check(cat, dinners, empty_pantry(), p)
    broccoli = [w for w in warnings_of(res, "spoils before use") if "broccoli" in w["message"]]
    assert "cannot be frozen. Buy it closer to the day: between 2026-12-08 and 2026-12-13" in broccoli[0]["message"]
    line = grocery(res)["broccoli"]
    assert line["late"] == [(D("2026-12-08"), D("2026-12-13"))] and line["freeze_packs"] == 0
    assert "buy it between Tue 12-08 and Sun 12-13, not on the shop day" in week.grocery_text(line)


def test_frozen_pantry_lot_gets_a_thaw_note(cat, dinners):
    pantry = empty_pantry()
    add_lot(pantry, "chicken-thigh", 680, storage="freezer")
    res = check(cat, dinners, pantry, plan([meal("2026-12-07", "dinner", recipe="chicken-teriyaki")]))
    assert res["records"][0]["thaw"] == [{"lot": 1, "item": "chicken-thigh", "amount": 340, "whole": False,
                                          "bought": False}]
    assert week.thaw_text(cat, res["records"][0]["thaw"][0]) == (
        "move 340 g chicken thighs, boneless skinless from lot 1 to the fridge: "
        "`pantry move 1 fridge --amount 340g`")
    assert "chicken-thigh" not in grocery(res)


def test_keep_tops_up_the_stock(cat, dinners):
    dinners["keep"] = {"eggs": 12, "greek yogurt": 500, "olive oil": 100}
    pantry = empty_pantry()
    add_lot(pantry, "eggs", 6)
    add_lot(pantry, "greek-yogurt", 600)
    res = check(cat, dinners, pantry, plan([meal("2026-12-07", "dinner", out="Out.")]))
    g = grocery(res)
    assert g["eggs"]["packs"] == 1 and g["eggs"]["keep"] == 12 and g["eggs"]["first"] is None
    assert "tops up the stock to 12" in week.grocery_text(g["eggs"])
    assert "greek-yogurt" not in g and "olive-oil" not in g


def test_keep_with_an_unknown_food_is_an_error(cat, dinners):
    dinners["keep"] = {"unobtainium": 1}
    res = check(cat, dinners, empty_pantry(), plan([meal("2026-12-07", "dinner", out="Out.")]))
    assert rules(res) == ["profile"]


def test_staples_are_not_counted_but_out_staples_are_listed(cat, dinners):
    pantry = empty_pantry()
    pantry["out"] = ["soy-sauce", "salt"]
    add_lot(pantry, "chicken-thigh", 680)
    add_lot(pantry, "broccoli", 300)
    res = check(cat, dinners, pantry, plan([meal("2026-12-07", "dinner", recipe="chicken-teriyaki")]))
    g = grocery(res)
    assert set(g) == {"soy-sauce", "salt"}
    assert g["soy-sauce"]["staple"] and g["soy-sauce"]["first"] == D("2026-12-07")
    assert g["salt"]["first"] is None
    assert res["staples_out"] == [{"item": "soy-sauce", "name": "soy sauce", "needed": D("2026-12-07")},
                                  {"item": "salt", "name": "salt", "needed": None}]
    assert all(d["item"] != "white-rice" for d in res["records"][0]["draws"])


def test_leftovers_made_and_eaten(cat, dinners):
    dinners["plan_meals"] = ["lunch", "dinner"]
    p = plan([meal("2026-12-07", "lunch", out="Work lunch."),
              meal("2026-12-07", "dinner", recipe="lemon-chicken-rice", cook=4, servings=2),
              meal("2026-12-08", "lunch", leftovers="2026-12-07 dinner", servings=1),
              meal("2026-12-08", "dinner", leftovers="2026-12-07 dinner", servings=1, portion=1)], days=2)
    res = check(cat, dinners, empty_pantry(), p)
    assert res["errors"] == []
    assert warnings_of(res, "waste") == []
    lunch = res["records"][2]
    serving = catalog.recipe_serving(cat, cat["recipes"]["lemon-chicken-rice"])
    assert lunch["nutrition"]["kcal"] == pytest.approx(serving["kcal"])


def test_leftovers_eaten_more_than_made(cat, dinners):
    p = plan([meal("2026-12-07", "dinner", recipe="lemon-chicken-rice", cook=3, servings=2),
              meal("2026-12-08", "dinner", leftovers="2026-12-07 dinner", servings=2)], days=2)
    res = check(cat, dinners, empty_pantry(), p)
    assert texts(res) == ["[leftovers] 2026-12-08 dinner: eats 2 servings of the leftovers of 2026-12-07 dinner, "
                          "but only 1 are left"]


def test_leftovers_eaten_after_they_spoil(cat, dinners):
    p = plan([meal("2026-12-07", "dinner", recipe="chicken-teriyaki", cook=4, servings=2)]
             + [meal(f"2026-12-{d:02d}", "dinner", out="Out.") for d in range(8, 11)]
             + [meal("2026-12-11", "dinner", leftovers="2026-12-07 dinner")], days=5)
    res = check(cat, dinners, empty_pantry(), p)
    assert texts(res) == ["[leftovers] 2026-12-11 dinner: the leftovers of 2026-12-07 dinner spoil after "
                          "2026-12-10; this meal is on 2026-12-11"]


def test_leftovers_not_there_yet(cat, dinners):
    dinners["plan_meals"] = ["lunch", "dinner"]
    p = plan([meal("2026-12-07", "lunch", leftovers="2026-12-07 dinner"),
              meal("2026-12-07", "dinner", recipe="chicken-teriyaki", cook=4, servings=2)])
    res = check(cat, dinners, empty_pantry(), p)
    assert texts(res) == ["[leftovers] 2026-12-07 lunch: the leftovers of 2026-12-07 dinner are not there yet: "
                          "2026-12-07 dinner comes later"]


def test_leftovers_of_a_meal_that_makes_none_or_does_not_exist(cat, dinners):
    p = plan([meal("2026-12-07", "dinner", recipe="chicken-teriyaki"),
              meal("2026-12-08", "dinner", leftovers="2026-12-07 dinner"),
              meal("2026-12-09", "dinner", leftovers="2026-12-05 dinner")], days=3)
    res = check(cat, dinners, empty_pantry(), p)
    assert texts(res) == [
        "[leftovers] 2026-12-08 dinner: 2026-12-07 dinner makes no leftovers: it cooks 2 servings and eats 2; "
        "raise its cook",
        '[leftovers] 2026-12-09 dinner: there is no cooked meal "2026-12-05 dinner" in this plan']


def test_leftovers_from_a_pantry_lot(cat, dinners):
    pantry = empty_pantry()
    lot = week.new_lot(pantry, D("2026-12-06"), recipe="beef-ragu", servings=2, use_by="2026-12-09")
    p = plan([meal("2026-12-07", "dinner", leftovers=f"lot {lot['id']}"),
              meal("2026-12-08", "dinner", leftovers="lot 9")], days=2)
    res = check(cat, dinners, pantry, p)
    assert texts(res) == ["[leftovers] 2026-12-08 dinner: there is no leftover lot 9 in the pantry"]
    assert res["records"][0]["recipe"] == "beef-ragu"


def test_planned_leftovers_that_spoil_unused_are_waste(cat, dinners):
    p = plan([meal("2026-12-07", "dinner", recipe="chicken-teriyaki", cook=6, servings=2)]
             + [meal(f"2026-12-{d:02d}", "dinner", out="Out.") for d in range(8, 14)], days=7)
    res = check(cat, dinners, empty_pantry(), p)
    waste = [w for w in warnings_of(res, "waste") if w["where"] == "leftovers of 2026-12-07 dinner"]
    assert "4 servings of leftovers: Chicken teriyaki with broccoli spoils after 2026-12-10" in waste[0]["message"]


@pytest.mark.parametrize("entry,rule,part", [
    ({"recipe": "cilantro-chicken"}, "avoid", "cilantro"),
    ({"items": [{"item": "cilantro", "amount": 10, "unit": "g"}]}, "avoid", "cilantro is in the profile's avoid"),
])
def test_avoided_food_is_an_error(cat, dinners, entry, rule, part):
    res = check(cat, dinners, empty_pantry(), plan([meal("2026-12-07", "dinner", **entry)]))
    assert rule in rules(res)
    assert any(part in t for t in texts(res))


def test_allergy_is_an_error(cat, dinners):
    dinners["allergies"] = ["peanut"]
    res = check(cat, dinners, empty_pantry(), plan([meal("2026-12-07", "dinner", recipe="pb-banana-wrap")]))
    assert rules(res) == ["allergy"]
    assert "allergies" in texts(res)[0]


def test_optional_avoided_food_is_fine(cat, dinners):
    res = check(cat, dinners, empty_pantry(), plan([meal("2026-12-07", "dinner", recipe="beef-tacos")]))
    assert res["errors"] == []


def test_missing_and_duplicate_meals(cat, profile):
    p = plan([meal("2026-12-07", "breakfast", out="Cafe."),
              meal("2026-12-07", "dinner", out="Out."),
              meal("2026-12-07", "dinner", out="Out again.")])
    res = check(cat, profile, empty_pantry(), p)
    assert texts(res) == ["[duplicate] 2026-12-07 dinner: two entries for this meal (meals 2 and 3)",
                          "[missing meal] 2026-12-07 lunch: no lunch planned on Monday 2026-12-07"]


@pytest.mark.parametrize("entry,part", [
    ({"date": "2026-12-09", "meal": "dinner", "out": "x"}, "outside the plan"),
    ({"date": "Monday", "meal": "dinner", "out": "x"}, "not YYYY-MM-DD"),
    ({"date": "2026-12-07", "meal": "supper", "out": "x"}, '"supper" is not one of'),
    ({"date": "2026-12-07", "meal": "dinner", "out": "x", "serving": 2}, "unknown field serving"),
    ({"date": "2026-12-07", "meal": "dinner"}, "exactly one of"),
    ({"date": "2026-12-07", "meal": "dinner", "out": "x", "recipe": "beef-ragu"}, "(it has recipe, out)"),
    ({"date": "2026-12-07", "meal": "dinner", "recipe": "beef-rago"},
     'unknown recipe "beef-rago". Did you mean: beef-ragu'),
    ({"date": "2026-12-07", "meal": "dinner", "recipe": "beef-ragu", "cook": 1}, "cook must be"),
    ({"date": "2026-12-07", "meal": "dinner", "recipe": "beef-ragu", "portion": 3},
     "portion 3 is more than servings 2"),
    ({"date": "2026-12-07", "meal": "dinner", "recipe": "beef-ragu", "servings": 0}, "servings must be"),
    ({"date": "2026-12-07", "meal": "dinner", "leftovers": "yesterday"}, "leftovers must be"),
    ({"date": "2026-12-07", "meal": "dinner", "leftovers": "lot 3", "cook": 2}, "cook is only for a recipe"),
    ({"date": "2026-12-07", "meal": "dinner", "items": []}, "items must be a list"),
    ({"date": "2026-12-07", "meal": "dinner", "items": [{"item": "spinch", "amount": 1, "unit": "g"}]},
     'unknown food "spinch". Did you mean: spinach'),
    ({"date": "2026-12-07", "meal": "dinner", "items": [{"item": "spinach", "amount": 1, "unit": "cup"}]},
     "spinach has no g_per_ml"),
    ({"date": "2026-12-07", "meal": "dinner", "items": [{"item": "spinach", "amount": -1, "unit": "g"}]},
     "amount must be"),
    ({"date": "2026-12-07", "meal": "dinner", "out": ""}, "out must say"),
    ("not an object", "must be a JSON object"),
])
def test_bad_entries_are_errors(cat, dinners, entry, part):
    res = check(cat, dinners, empty_pantry(), plan([entry]))
    assert res["errors"], entry
    assert any(part in t for t in texts(res)), texts(res)


@pytest.mark.parametrize("change,part", [
    ({"start": "soon"}, "start"), ({"shop": None}, "shop"), ({"days": 0}, "days must be"),
    ({"days": "7"}, "days must be"), ({"meals": {}}, "meals must be a list"),
    ({"shop": "2026-12-08"}, "after the start"),
])
def test_bad_plan_header(cat, dinners, change, part):
    p = plan([meal("2026-12-07", "dinner", out="x")])
    p.update(change)
    res = check(cat, dinners, empty_pantry(), p)
    assert any(part in t for t in texts(res)), texts(res)


def test_a_broken_recipe_in_the_library_is_an_error(cat, dinners):
    cat["recipes"]["beef-ragu"]["ingredients"].append({"item": "spinach", "amount": 1, "unit": "cup"})
    res = check(cat, dinners, empty_pantry(), plan([meal("2026-12-07", "dinner", recipe="beef-ragu")]))
    assert rules(res) == ["amount"]
    assert "recipe beef-ragu: ingredient 5 (spinach)" in texts(res)[0]


def test_calorie_and_protein_warnings(cat, profile):
    p = plan([meal("2026-12-07", "breakfast", items=[{"item": "greek-yogurt", "amount": 500, "unit": "g"}],
                   servings=1),
              meal("2026-12-07", "lunch", items=[{"item": "eggs", "amount": 4, "unit": "each"}], servings=1),
              meal("2026-12-07", "dinner", recipe="lemon-chicken-rice", cook=2, servings=2, portion=1),
              meal("2026-12-08", "breakfast", out="Brunch out."),
              meal("2026-12-08", "lunch", items=[{"item": "eggs", "amount": 2, "unit": "each"}], servings=1),
              meal("2026-12-08", "dinner", items=[{"item": "eggs", "amount": 2, "unit": "each"}], servings=1)],
             days=2)
    res = check(cat, profile, empty_pantry(), p)
    assert res["errors"] == []
    day1 = res["days"][0]
    dinner = catalog.recipe_serving(cat, cat["recipes"]["lemon-chicken-rice"])["kcal"]
    assert day1["kcal"] == pytest.approx(295 + 286 + dinner)
    assert [(w["rule"], w["where"]) for w in res["warnings"] if w["rule"] in ("calories", "protein")] == [
        ("calories", "2026-12-07"), ("protein", "2026-12-07")]
    assert res["days"][1]["out"] is True


def test_items_share_is_divided_by_servings(cat, dinners):
    p = plan([meal("2026-12-07", "dinner", items=[{"item": "greek-yogurt", "amount": 400, "unit": "g"}],
                   servings=2, portion=1)])
    res = check(cat, dinners, empty_pantry(), p)
    assert res["records"][0]["nutrition"]["kcal"] == pytest.approx(118)


def test_a_day_on_target_has_no_macro_warnings(cat, dinners):
    dinners["targets"] = {"kcal": 1100, "protein": 80}
    p = plan([meal("2026-12-07", "dinner", recipe="lemon-chicken-rice", cook=4, servings=2, portion=2)])
    res = check(cat, dinners, empty_pantry(), p)
    assert not [w for w in res["warnings"] if w["rule"] in ("calories", "protein")]


def test_targets_from_body(cat, dinners):
    del dinners["targets"]
    res = check(cat, dinners, empty_pantry(), plan([meal("2026-12-07", "dinner", out="x")]))
    assert res["targets"] == {"kcal": 2203, "protein": 175, "how": "computed from profile.json body"}
    del dinners["body"]
    res = check(cat, dinners, empty_pantry(), plan([meal("2026-12-07", "dinner", out="x")]))
    assert rules(res) == ["profile"]


def test_time_warning_uses_weekend_minutes(cat, dinners):
    p = plan([meal("2026-12-11", "dinner", recipe="lemon-chicken-rice"),
              meal("2026-12-12", "dinner", recipe="beef-ragu"),
              meal("2026-12-13", "dinner", recipe="chicken-teriyaki")], start="2026-12-11", shop="2026-12-10", days=3)
    dinners["meals"]["dinner"]["minutes"] = 40
    res = check(cat, dinners, empty_pantry(), p)
    assert [(w["where"], w["message"]) for w in warnings_of(res, "time")] == [
        ("2026-12-11 dinner", "lemon-chicken-rice takes 45 minutes; the profile gives dinner 40 minutes on Friday"),
        ("2026-12-12 dinner", "beef-ragu takes 120 minutes; the profile gives dinner 90 minutes on Saturday")]


def test_variety_warnings(cat, dinners):
    p = plan([meal("2026-12-07", "dinner", recipe="chicken-teriyaki"),
              meal("2026-12-08", "dinner", recipe="lemon-chicken-rice"),
              meal("2026-12-09", "dinner", recipe="chicken-teriyaki")], days=3)
    res = check(cat, dinners, empty_pantry(), p)
    messages = [w["message"] for w in warnings_of(res, "variety")]
    assert any("chicken-teriyaki is cooked 2 times" in m for m in messages)
    assert any("chicken on three days in a row (2026-12-07 to 2026-12-09)" in m for m in messages)
    p = plan([meal("2026-12-07", "dinner", recipe="beef-tacos"),
              meal("2026-12-08", "dinner", recipe="cilantro-chicken"),
              meal("2026-12-09", "dinner", recipe="beef-tacos")], days=3)
    dinners["avoid"] = []
    res = check(cat, dinners, empty_pantry(), p)
    messages = [w["message"] for w in warnings_of(res, "variety")]
    assert any(m.startswith("three cooked meals in a row are mexican") for m in messages)
    assert not any("days in a row" in m for m in messages)


def test_non_perishable_and_frozen_lots_are_not_waste(cat, dinners):
    pantry = empty_pantry()
    add_lot(pantry, "lemon", 2, "2026-11-30")
    add_lot(pantry, "blueberries", 170, storage="freezer")
    add_lot(pantry, "spinach", 300, "2026-12-03")
    p = plan([meal(f"2026-12-{d:02d}", "dinner", out="Out.") for d in range(7, 10)], days=3)
    res = check(cat, dinners, pantry, p)
    assert [w["where"] for w in warnings_of(res, "waste")] == ["lot 3"]


def test_left_at_the_end(cat, dinners):
    pantry = empty_pantry()
    add_lot(pantry, "eggs", 12)
    p = plan([meal("2026-12-07", "dinner", items=[{"item": "eggs", "amount": 4, "unit": "each"}])])
    res = check(cat, dinners, pantry, p)
    assert res["left"] == [{"lot": "lot 1", "name": "eggs, large", "amount": "8", "use_by": D("2027-01-10"),
                            "status": "fresh"}]


def test_report_text_and_json(cat, dinners):
    pantry = empty_pantry()
    pantry["out"] = ["soy-sauce"]
    p = plan([meal("2026-12-07", "dinner", recipe="chicken-teriyaki", cook=4, servings=2)], notes="Test week.")
    res = check(cat, dinners, pantry, p)
    text = week.report_text(res, "plan.json")
    for part in ["plan.json: 2026-12-07 to 2026-12-07, shop on 2026-12-06", "ERRORS (0)", "SUMMARY",
                 "Targets per day: 2300 kcal, 170 g protein", "Mon 12-07", "Grocery list (3 items):",
                 "Meat and seafood", "Staples that are out: soy sauce (needed Mon 12-07)",
                 "leftovers: Chicken teriyaki with broccoli (leftovers of 2026-12-07 dinner): 2 servings"]:
        assert part in text, part
    data = __import__("json").loads(week.to_json(res))
    assert data["start"] == "2026-12-07" and data["grocery"][0]["item"] == "broccoli"


def test_find_entry(cat, profile):
    p = plan([meal("2026-12-07", "dinner", recipe="beef-ragu"), meal("2026-12-07", "lunch", recipe="nope")])
    assert week.find_entry(cat, profile, p, D("2026-12-07"), "dinner")["cook"] == 2
    with pytest.raises(catalog.InputError, match="no breakfast on 2026-12-07"):
        week.find_entry(cat, profile, p, D("2026-12-07"), "breakfast")
    with pytest.raises(catalog.InputError, match="unknown recipe"):
        week.find_entry(cat, profile, p, D("2026-12-07"), "lunch")


def test_made_ahead_recipe_counts_active_minutes(cat, profile):
    profile["plan_meals"] = ["breakfast"]
    profile["meals"]["breakfast"]["minutes"] = 4
    res = check(cat, profile, empty_pantry(), plan([meal("2026-12-07", "breakfast", recipe="yogurt-oats",
                                                         servings=1)]))
    assert [w["message"] for w in warnings_of(res, "time")] == [
        "yogurt-oats takes 5 active minutes (made ahead); the profile gives breakfast 4 minutes on Monday"]
    profile["meals"]["breakfast"]["minutes"] = 10
    res = check(cat, profile, empty_pantry(), plan([meal("2026-12-07", "breakfast", recipe="yogurt-oats",
                                                         servings=1)]))
    assert warnings_of(res, "time") == []


def test_a_profile_word_that_matches_nothing_is_an_error(cat, dinners):
    dinners["allergies"] = ["peanutz"]
    res = check(cat, dinners, empty_pantry(), plan([meal("2026-12-07", "dinner", out="x")]))
    assert texts(res) == ["[profile] profile: allergy word 'peanutz' matches no food or tag; use a food's name or "
                          "one of: " + ", ".join(catalog.TAGS)]


def test_allergy_synonyms_reach_the_plan(cat, dinners):
    dinners["allergies"] = ["dairy"]
    res = check(cat, dinners, empty_pantry(), plan([meal("2026-12-07", "dinner", items=[
        {"item": "greek-yogurt", "amount": 200, "unit": "g"}])]))
    assert rules(res) == ["allergy"]


def test_leftovers_from_a_pantry_lot_obey_the_restrictions(cat, dinners):
    dinners["allergies"] = ["peanut"]
    pantry = empty_pantry()
    lot = week.new_lot(pantry, D("2026-12-06"), recipe="pb-banana-wrap", servings=2, use_by="2026-12-09")
    res = check(cat, dinners, pantry, plan([meal("2026-12-07", "dinner", leftovers=f"lot {lot['id']}")]))
    assert rules(res) == ["allergy"] and "pb-banana-wrap" in texts(res)[0]


def test_a_recipe_at_a_meal_it_is_not_for_is_a_warning(cat, dinners):
    res = check(cat, dinners, empty_pantry(), plan([meal("2026-12-07", "dinner", recipe="spinach-omelette",
                                                         servings=1)]))
    assert [w["message"] for w in warnings_of(res, "meal")] == ["spinach-omelette is for breakfast, planned at dinner"]


def test_buying_respects_the_slack(cat, dinners):
    res = check(cat, dinners, empty_pantry(), plan([meal("2026-12-07", "dinner", items=[
        {"item": "blueberries", "amount": 175, "unit": "g"}])]))
    assert grocery(res)["blueberries"]["packs"] == 1


def test_late_purchases_are_their_own_grocery_line(cat, dinners):
    meals = [meal(f"2026-12-{d:02d}", "dinner", out="away") for d in range(8, 13)]
    meals += [meal("2026-12-07", "dinner", items=[{"item": "spinach", "amount": 250, "unit": "g"}]),
              meal("2026-12-13", "dinner", items=[{"item": "spinach", "amount": 250, "unit": "g"}])]
    res = check(cat, dinners, empty_pantry(), plan(meals, days=7))
    lines = [line for line in res["grocery"] if line["item"] == "spinach"]
    assert [(line["packs"], line["first"], line["late"]) for line in lines] == [
        (1, D("2026-12-07"), []), (1, D("2026-12-13"), [(D("2026-12-08"), D("2026-12-13"))])]


def test_waste_ignores_crumbs(cat, dinners):
    pantry = empty_pantry()
    add_lot(pantry, "spinach", 14, "2026-12-03")
    add_lot(pantry, "broccoli", 23, "2026-12-03")
    add_lot(pantry, "avocado", 0.4, "2026-11-29", storage="counter")
    res = check(cat, dinners, pantry, plan([meal(f"2026-12-{d:02d}", "dinner", out="x") for d in (7, 8, 9)], days=3))
    assert [w["where"] for w in warnings_of(res, "waste")] == ["lot 2"]


def test_the_simulation_opens_only_the_partial_pack(cat, dinners):
    pantry = empty_pantry()
    add_lot(pantry, "greek-yogurt", 1000)
    meals = [meal("2026-12-07", "dinner", items=[{"item": "greek-yogurt", "amount": 100, "unit": "g"}]),
             *[meal(f"2026-12-{d:02d}", "dinner", out="x") for d in range(8, 15)],
             meal("2026-12-15", "dinner", items=[{"item": "greek-yogurt", "amount": 500, "unit": "g"}])]
    res = check(cat, dinners, pantry, plan(meals, days=9))
    assert "greek-yogurt" not in grocery(res)
    assert [w["where"] for w in warnings_of(res, "waste")] == ["lot 2"]


def test_the_simulation_thaws_only_what_a_meal_needs(cat, dinners):
    pantry = empty_pantry()
    add_lot(pantry, "chicken-thigh", 680, storage="freezer")
    meals = [meal("2026-12-07", "dinner", recipe="chicken-teriyaki"),
             *[meal(f"2026-12-{d:02d}", "dinner", out="x") for d in range(8, 11)],
             meal("2026-12-11", "dinner", recipe="chicken-teriyaki")]
    res = check(cat, dinners, pantry, plan(meals, days=5))
    first, last = res["records"][0], res["records"][-1]
    assert first["thaw"][0]["whole"] is False and last["thaw"][0]["whole"] is True
    assert "chicken-thigh" not in grocery(res)


def test_meals_already_cooked_take_nothing_more(cat, dinners):
    pantry = empty_pantry()
    lot = week.new_lot(pantry, D("2026-12-07"), recipe="chicken-teriyaki", servings=2, use_by="2026-12-10")
    p = plan([meal("2026-12-07", "dinner", recipe="chicken-teriyaki", cook=4, servings=2),
              meal("2026-12-08", "dinner", leftovers="2026-12-07 dinner", servings=2)], days=2)
    log = [{"date": "2026-12-07", "event": "cooked", "plan": "p", "meal": "dinner", "leftover_lot": lot["id"]},
           {"date": "2026-12-07", "event": "ate", "plan": "p", "meal": "dinner"},
           {"date": "2026-12-07", "event": "cooked", "plan": "other", "meal": "lunch"}]
    res = week.check(cat, dinners, pantry, p, log, "p")
    assert res["errors"] == [] and res["grocery"] == []
    assert res["records"][0]["done"] and not res["records"][1]["done"]
    assert res["records"][0]["draws"] == []
    lot["servings"] = 1
    res = week.check(cat, dinners, pantry, p, log, "p")
    assert "only 1 are left" in texts(res)[0]
    res = week.check(cat, dinners, pantry, p, log, "another plan")
    assert {line["item"] for line in res["grocery"]} == {"chicken-thigh", "broccoli"}


def test_made_ahead_food_comes_out_the_evening_before(cat, profile):
    profile["plan_meals"] = ["breakfast"]
    pantry = empty_pantry()
    add_lot(pantry, "greek-yogurt", 500, "2026-11-22")
    p = plan([meal("2026-12-07", "breakfast", recipe="yogurt-oats", servings=1)])
    res = check(cat, profile, pantry, p)
    assert res["records"][0]["cook_day"] == D("2026-12-06")
    assert "greek-yogurt" not in grocery(res)
    assert res["used"][0]["uses"][0]["amount"] == "250 g"
