"""build: check.txt, grocery.md, menu.md and week.ics (RFC 5545)."""
import json
import re

import pytest
from conftest import add_lot, catalog, empty_pantry, meal, plan, week


def unfold(text):
    return text.replace("\r\n ", "")


def events(text):
    found = []
    for block in re.findall(r"BEGIN:VEVENT\r\n(.*?)END:VEVENT", unfold(text), re.S):
        fields = {}
        for line in block.split("\r\n"):
            if line:
                key, _, value = line.partition(":")
                fields[key] = value
        found.append(fields)
    return found


@pytest.fixture
def week_plan(tmp_path):
    p = plan([
        meal("2026-12-07", "breakfast", recipe="spinach-omelette", servings=1),
        meal("2026-12-07", "lunch", items=[{"item": "greek-yogurt", "amount": 200, "unit": "g"},
                                           {"item": "blueberries", "amount": 75, "unit": "g"}], servings=1),
        meal("2026-12-07", "dinner", recipe="lemon-chicken-rice", cook=4, servings=2, portion=1.5,
             why="Uses the chicken before Tuesday."),
        meal("2026-12-08", "breakfast", items=[{"item": "eggs", "amount": 3, "unit": "each"}], servings=1),
        meal("2026-12-08", "lunch", leftovers="2026-12-07 dinner", servings=2),
        meal("2026-12-08", "dinner", recipe="beef-tacos", cook=4, servings=4),
        meal("2026-12-09", "breakfast", items=[{"item": "eggs", "amount": 3, "unit": "each"}], servings=1),
        meal("2026-12-09", "lunch", out="Lunch with Sam; tacos, maybe"),
        meal("2026-12-09", "dinner", recipe="chicken-teriyaki", cook=2, servings=2),
    ], days=3, notes="Chicken first.")
    folder = tmp_path / "plans" / "2026-12-07"
    folder.mkdir(parents=True)
    (folder / "plan.json").write_text(json.dumps(p))
    return folder


@pytest.fixture
def built(cat, profile, week_plan):
    pantry = empty_pantry()
    add_lot(pantry, "chicken-thigh", 680, storage="freezer")
    add_lot(pantry, "eggs", 12)
    week.build(cat, profile, pantry, week_plan)
    return week_plan


def test_build_writes_the_four_files(built):
    assert sorted(p.name for p in built.iterdir()) == ["check.txt", "grocery.md", "menu.md", "plan.json",
                                                         "week.ics"]
    assert "ERRORS (0)" in (built / "check.txt").read_text()


def test_build_refuses_a_plan_with_errors(cat, profile, week_plan):
    p = json.loads((week_plan / "plan.json").read_text())
    p["meals"].pop(0)
    (week_plan / "plan.json").write_text(json.dumps(p))
    with pytest.raises(catalog.InputError, match=r"(?s)1 errors; run check.*missing meal"):
        week.build(cat, profile, empty_pantry(), week_plan / "plan.json")
    assert not (week_plan / "grocery.md").exists()


def test_grocery_md_has_checkboxes_by_section(built):
    text = (built / "grocery.md").read_text()
    assert text.startswith("# Grocery list: 2026-12-07 to 2026-12-09\n\nShop on Sunday 2026-12-06.")
    sections = re.findall(r"^## (.+)$", text, re.M)
    assert sections == ["Produce", "Meat and seafood", "Dairy and eggs", "Bakery"]
    assert "- [ ] chicken thighs, boneless skinless: 1 × 1.5 lb pack (680 g), first needed Wed 12-09" in text
    assert "- [ ] lemon: 3 × 1 lemon, first needed Mon 12-07" in text
    assert all(line.startswith("- [ ] ") for line in text.splitlines() if line.startswith("- "))


def test_menu_md(built, cat):
    text = (built / "menu.md").read_text()
    assert "## Monday 2026-12-07" in text and "## Wednesday 2026-12-09" in text
    assert "### Dinner, 18:30: Lemon chicken thighs with broccoli and rice" in text
    assert ("Cook 4 servings: 2 now, 2 for leftovers (good until Fri 12-11). 45 minutes, 20 active. "
            "Start at 17:45.") in text
    assert "Why: Uses the chicken before Tuesday." in text
    assert "- 680 g chicken thighs, boneless skinless" in text
    assert "- 1 1/2 cups white rice, uncooked" in text
    assert "- 2 × lemon" in text
    assert "1. Step one of lemon chicken thighs with broccoli and rice." in text
    assert "Your portion (1.5 of 2 servings): 853 kcal" in text
    assert "### Lunch, 12:30: leftovers of 2026-12-07 dinner: Lemon chicken" in text
    assert "### Lunch, 12:30: out: Lunch with Sam; tacos, maybe" in text
    assert ("Thaw on Sun 12-06 evening: move 680 g chicken thighs, boneless skinless from lot 1 to the fridge: "
            "`pantry move 1 fridge`.") in text
    assert "cilantro" not in text
    assert re.search(r"Day total: \d+ kcal .*% of kcal", text)


def test_ics_is_crlf_folded_and_escaped(built):
    raw = (built / "week.ics").read_bytes()
    assert raw.startswith(b"BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:")
    assert raw.endswith(b"END:VCALENDAR\r\n")
    assert b"\n" not in raw.replace(b"\r\n", b"")
    for line in raw.split(b"\r\n"):
        assert len(line) <= 75, line
    text = raw.decode()
    assert any(line.startswith(" ") for line in text.split("\r\n"))
    found = events(text)
    out_lunch = [e for e in found if "Sam" in e.get("SUMMARY", "")]
    assert out_lunch == []
    tacos = next(e for e in found if e["SUMMARY"] == "Cook dinner: Beef tacos with avocado")
    assert "\\n" in tacos["DESCRIPTION"] and "\n" not in tacos["DESCRIPTION"]
    shop = next(e for e in found if e["SUMMARY"].startswith("Grocery shopping"))
    assert "chicken thighs\\, boneless skinless" in shop["DESCRIPTION"]


def test_ics_events_and_times(built):
    found = events((built / "week.ics").read_bytes().decode())
    by_uid = {e["UID"]: e for e in found}
    assert len(by_uid) == len(found)
    shop = by_uid["2026-12-07-shop@fond-nutrition"]
    assert (shop["DTSTART"], shop["DTEND"]) == ("20261206T100000", "20261206T110000")
    dinner = by_uid["2026-12-07-2026-12-07-dinner@fond-nutrition"]
    assert (dinner["DTSTART"], dinner["DTEND"]) == ("20261207T174500", "20261207T183000")
    assert "Ingredients:" in dinner["DESCRIPTION"] and "Steps:" in dinner["DESCRIPTION"]
    lunch = by_uid["2026-12-07-2026-12-08-lunch@fond-nutrition"]
    assert (lunch["DTSTART"], lunch["DTEND"]) == ("20261208T123000", "20261208T124500")
    thaw = by_uid["2026-12-07-2026-12-09-dinner-thaw@fond-nutrition"]
    assert (thaw["DTSTART"], thaw["DTEND"]) == ("20261208T200000", "20261208T201500")
    for e in found:
        assert not e["DTSTART"].endswith("Z") and e["DTSTAMP"] == "20261206T000000Z"
    assert by_uid["2026-12-07-2026-12-07-dinner-thaw@fond-nutrition"]["DTSTART"] == "20261206T200000"
    assert len(found) == 1 + 8 + 2


def test_ics_uids_are_stable(cat, profile, week_plan):
    week.build(cat, profile, empty_pantry(), week_plan)
    first = (week_plan / "week.ics").read_bytes()
    week.build(cat, profile, empty_pantry(), week_plan)
    assert (week_plan / "week.ics").read_bytes() == first


def test_ics_escape():
    assert week.ics_escape("a,b;c\\d\ne") == r"a\,b\;c\\d\ne"


def test_ics_fold_at_75_octets_without_splitting_characters():
    line = "DESCRIPTION:" + "é" * 100
    folded = week.ics_fold(line)
    parts = folded.encode().split(b"\r\n")
    assert all(len(p) <= 75 for p in parts)
    assert all(p.startswith(b" ") for p in parts[1:])
    assert folded.replace("\r\n ", "") == line
    assert week.ics_fold("SHORT:x") == "SHORT:x"
    exact = "X:" + "a" * 73
    assert week.ics_fold(exact) == exact
    assert week.ics_fold(exact + "b") == exact + "\r\n b"


def test_made_ahead_recipe_gets_an_evening_prep_event(cat, profile, tmp_path):
    profile["plan_meals"] = ["breakfast"]
    p = plan([meal("2026-12-07", "breakfast", recipe="yogurt-oats", servings=1)])
    (tmp_path / "plan.json").write_text(json.dumps(p))
    week.build(cat, profile, empty_pantry(), tmp_path / "plan.json")
    found = {e["UID"]: e for e in events((tmp_path / "week.ics").read_bytes().decode())}
    prep = found["2026-12-07-2026-12-07-breakfast-prep@fond-nutrition"]
    assert (prep["DTSTART"], prep["DTEND"]) == ("20261206T200000", "20261206T200500")
    assert "Steps:" in prep["DESCRIPTION"]
    eat = found["2026-12-07-2026-12-07-breakfast@fond-nutrition"]
    assert (eat["DTSTART"], eat["DTEND"]) == ("20261207T073000", "20261207T074500")
    menu = (tmp_path / "menu.md").read_text()
    assert "Make it ahead, the evening before: 5 minutes of work, 480 minutes in all." in menu


def test_items_meal_name_and_thaw_for_a_made_ahead_recipe(cat, profile, tmp_path):
    profile["plan_meals"] = ["breakfast", "lunch"]
    pantry = empty_pantry()
    add_lot(pantry, "blueberries", 340, storage="freezer")
    p = plan([meal("2026-12-07", "breakfast", recipe="yogurt-oats", servings=1),
              meal("2026-12-07", "lunch", name="Yogurt and berries", servings=1,
                   items=[{"item": "greek-yogurt", "amount": 200, "unit": "g"}])])
    (tmp_path / "plan.json").write_text(json.dumps(p))
    week.build(cat, profile, pantry, tmp_path / "plan.json")
    found = {e["UID"]: e for e in events((tmp_path / "week.ics").read_bytes().decode())}
    assert found["2026-12-07-2026-12-07-breakfast-thaw@fond-nutrition"]["DTSTART"] == "20261205T200000"
    assert found["2026-12-07-2026-12-07-lunch@fond-nutrition"]["SUMMARY"] == "Lunch: Yogurt and berries"
    menu = (tmp_path / "menu.md").read_text()
    assert "### Lunch, 12:30: Yogurt and berries" in menu
    assert ("Thaw on Sat 12-05 evening: move 75 g blueberries from lot 1 to the fridge: "
            "`pantry move 1 fridge --amount 75g`.") in menu


def test_one_piece_names():
    assert week.one_piece("lemons") == "lemon"
    assert week.one_piece("eggs, large") == "egg, large"
    assert week.one_piece("light tuna, canned in water") == "light tuna, canned in water"


def test_name_is_only_for_items_meals(cat, profile):
    profile["plan_meals"] = ["dinner"]
    res = week.check(cat, profile, empty_pantry(), plan([meal("2026-12-07", "dinner", out="x", name="Out")]))
    assert "name is only for an items meal" in res["errors"][0]["message"]
