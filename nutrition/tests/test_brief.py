"""The chef's brief (with the score and the gaps) and `recipe check`."""
import re

import pytest
from conftest import D, add_lot, empty_pantry, week


def section(text, title):
    match = re.search(rf"^## {re.escape(title)}.*?\n(.*?)(?=^## |\Z)", text, re.S | re.M)
    assert match, title
    return match.group(1)


def scores(text):
    return {m[0]: float(m[1]) for m in re.findall(r"^### (\S+) \(score (-?[\d.]+)\)", text, re.M)}


@pytest.fixture
def stocked():
    pantry = empty_pantry()
    add_lot(pantry, "chicken-thigh", 680)
    add_lot(pantry, "broccoli", 450, "2026-12-03")
    add_lot(pantry, "avocado", 2, "2026-12-03", storage="counter")
    add_lot(pantry, "eggs", 12)
    add_lot(pantry, "peanut-butter", 454, "2026-10-01", storage="pantry")
    add_lot(pantry, "milk", 1890, "2026-11-20")
    week.new_lot(pantry, D("2026-12-06"), recipe="beef-ragu", servings=2, use_by="2026-12-10")
    pantry["out"] = ["soy-sauce"]
    return pantry


def test_brief_sections(cat, profile, stocked):
    text = week.brief(cat, profile, stocked, [], D("2026-12-07"), 7)
    assert text.startswith("# Brief: 2026-12-07 to 2026-12-13")
    rules = section(text, "Targets and rules")
    assert "2300 kcal, 170 g protein" in rules and "Avoid: cilantro" in rules and "Heat: mild" in rules
    meals = section(text, "Meals to plan")
    assert "| Mon 12-07 | 07:30, 10 min | 12:30, 15 min | 18:30, 45 min |" in meals
    assert "| Sat 12-12 | 07:30, 10 min | 12:30, 15 min | 18:30, 90 min |" in meals
    pantry = section(text, "Pantry by priority")
    lines = [line for line in pantry.splitlines() if line.startswith("- lot")]
    assert lines[0].startswith("- lot 3 · avocado") and "peak" in lines[0]
    assert lines[1].startswith("- lot 2 · broccoli") and "use-soon · PRIORITY" in lines[1]
    assert lines[2].startswith("- lot 1 · chicken-thigh") and "use-soon · PRIORITY" in lines[2]
    assert "Expired, do not plan: lot 6 milk" in pantry
    assert "Staples that are out: soy-sauce" in pantry
    assert "lot 7 · beef-ragu · 2 servings · use by 2026-12-10" in section(text, "Leftovers on hand")


def test_brief_ranks_recipes_by_the_score(cat, profile, stocked):
    log = [{"date": "2026-12-03", "event": "cooked", "meal": "dinner", "recipe": "chicken-teriyaki"},
           {"date": "2026-11-20", "event": "cooked", "meal": "dinner", "recipe": "beef-tacos"},
           {"date": "2026-12-04", "event": "rated", "recipe": "chicken-teriyaki", "score": 5},
           {"date": "2026-12-04", "event": "rated", "recipe": "chicken-teriyaki", "score": 4}]
    text = week.brief(cat, profile, stocked, log, D("2026-12-07"), 7)
    s = scores(text)
    assert s["lemon-chicken-rice"] == pytest.approx(2.0 * 2 + 1.5 * (2 / 3) + 0.2, abs=0.05)
    assert s["chicken-teriyaki"] == pytest.approx(2.0 * 2 + 1.5 * 1 + 0.3 * 1.5 - 1.0, abs=0.05)
    assert s["beef-tacos"] == pytest.approx(2.0 * 1 + 1.5 * (1 / 4), abs=0.05)
    assert list(s)[:2] == ["lemon-chicken-rice", "chicken-teriyaki"]
    assert "cilantro-chicken" not in s
    assert "Not allowed by the profile, never plan: cilantro-chicken" in text
    cooked = section(text, "Cooked in the last 14 days")
    assert "Thu 12-03 dinner chicken-teriyaki" in cooked and "beef-tacos" not in cooked
    assert "chicken-teriyaki 4.5 (2)" in cooked
    teriyaki = text[text.index("### chicken-teriyaki"):]
    assert "Last cooked: 2026-12-03. Rating: 4.5 (2)." in teriyaki
    assert "Priority lots: lot 1 chicken-thigh, lot 2 broccoli." in teriyaki


def test_brief_gaps_list_priority_lots_no_recipe_uses(cat, profile, stocked):
    add_lot(stocked, "blueberries", 170, "2026-12-03")
    del cat["recipes"]["yogurt-oats"]
    text = week.brief(cat, profile, stocked, [], D("2026-12-07"), 7)
    gaps = section(text, "Gaps")
    assert "lot 8 · blueberries · 170 g · use by 2026-12-10 · fresh: no library recipe uses it." in gaps
    assert "chicken" not in gaps
    del cat["recipes"]["pb-banana-wrap"]
    text = week.brief(cat, profile, empty_pantry(), [], D("2026-12-07"), 7)
    assert "none: every priority lot has a library recipe" in section(text, "Gaps")


def test_brief_marks_broken_recipes(cat, profile):
    cat["recipes"]["beef-ragu"]["ingredients"][0]["unit"] = "cup"
    text = week.brief(cat, profile, empty_pantry(), [], D("2026-12-07"), 7)
    assert "Recipes with errors, do not plan: beef-ragu" in text
    assert "beef-ragu" not in scores(text)


def test_recipe_check_passes_and_summarises(cat, profile, stocked):
    res = week.recipe_report(cat, profile, stocked, cat["recipes"]["lemon-chicken-rice"], "lemon-chicken-rice",
                             D("2026-12-07"), {"min_protein": 40, "kcal": (500, 600), "max_minutes": 45,
                                               "uses": ["broccoli"], "meal": "lunch"})
    assert res["errors"] == []
    assert res["rescues"] == [1, 2]
    text = week.recipe_report_text(cat, res)
    assert "Per serving: 568 kcal · 42 g protein" in text
    assert "chicken-thigh 680 g: lot 1 680 g" in text
    assert "lemon 2: buy 2" in text
    assert "Staples: white-rice, olive-oil" in text
    assert "Priority lots it uses: lot 1 chicken thighs" in text


def test_recipe_check_criteria_errors(cat, profile):
    res = week.recipe_report(cat, profile, empty_pantry(), cat["recipes"]["lemon-chicken-rice"],
                             "lemon-chicken-rice", D("2026-12-07"),
                             {"min_protein": 50, "kcal": (300, 400), "max_minutes": 30, "uses": ["spinach"],
                              "meal": "breakfast"})
    messages = [e["message"] for e in res["errors"]]
    assert messages == ["42.0 g protein per serving is below 50 g", "568 kcal per serving is outside 300 to 400",
                        "45 minutes in total is more than 30", "it does not use spinach",
                        "meals dinner, lunch does not include breakfast"]


def test_recipe_check_scales_coverage_and_shows_out_staples(cat, profile):
    pantry = empty_pantry()
    add_lot(pantry, "chicken-thigh", 700)
    pantry["out"] = ["soy-sauce"]
    res = week.recipe_report(cat, profile, pantry, cat["recipes"]["chicken-teriyaki"], "chicken-teriyaki",
                             D("2026-12-07"), servings=8)
    chicken = next(line for line in res["coverage"] if line["item"] == "chicken-thigh")
    assert chicken["short"] == pytest.approx(660)
    assert "(out: soy-sauce)" in week.recipe_report_text(cat, res)


def test_recipe_check_rule_errors_stop_the_summary(cat, profile):
    recipe = dict(cat["recipes"]["cilantro-chicken"])
    res = week.recipe_report(cat, profile, empty_pantry(), recipe, "cilantro-chicken", D("2026-12-07"))
    assert [e["rule"] for e in res["errors"]] == ["avoid"]
    assert "SUMMARY" not in week.recipe_report_text(cat, res)


def test_brief_says_when_the_pantry_covers_a_food_in_part(cat, profile):
    pantry = empty_pantry()
    add_lot(pantry, "chicken-thigh", 400)
    text = week.brief(cat, profile, pantry, [], D("2026-12-07"), 7)
    teriyaki = text[text.index("### chicken-teriyaki"):].split("###")[1]
    assert ("partly in the pantry: chicken-thigh (lot 1 gives 400 g of 680 g; buy the rest)" in teriyaki)
    assert "to buy: broccoli;" in teriyaki


def test_brief_refuses_a_profile_word_that_matches_nothing(cat, profile):
    profile["allergies"] = ["peanutz"]
    with pytest.raises(week.Refused, match="peanutz"):
        week.brief(cat, profile, empty_pantry(), [], D("2026-12-07"), 7)


def test_recipe_check_days_set_the_priority_window(cat, profile):
    pantry = empty_pantry()
    add_lot(pantry, "eggs", 12, "2026-11-10")
    recipe = cat["recipes"]["spinach-omelette"]
    week_res = week.recipe_report(cat, profile, pantry, recipe, "spinach-omelette", D("2026-12-07"))
    long_res = week.recipe_report(cat, profile, pantry, recipe, "spinach-omelette", D("2026-12-07"), days=14)
    assert week_res["rescues"] == [] and long_res["rescues"] == [1]


def test_recipe_check_reports_profile_words(cat, profile):
    profile["avoid"] = ["unicorn"]
    res = week.recipe_report(cat, profile, empty_pantry(), cat["recipes"]["beef-ragu"], "beef-ragu", D("2026-12-07"))
    assert [e["rule"] for e in res["errors"]] == ["profile"]
