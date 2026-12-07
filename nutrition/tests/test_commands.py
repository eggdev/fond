"""kitchen.py end to end, as the owner types it: a temporary kitchen (FOND_KITCHEN) and the fixture catalog
(FOND_DATA)."""
import json

import pytest
from conftest import meal, plan


def lots(kitchen):
    return json.loads((kitchen / "pantry.json").read_text())


def log(kitchen):
    path = kitchen / "log.jsonl"
    return [json.loads(line) for line in path.read_text().splitlines()] if path.exists() else []


def write_plan(tmp_path, p):
    folder = tmp_path / "plans" / p["start"]
    folder.mkdir(parents=True)
    (folder / "plan.json").write_text(json.dumps(p))
    return folder


def test_pantry_add_list_and_log(run, kitchen):
    out = run("pantry", "add", "eggs 12", "chicken thighs 1.5 lb", "milk 1 l", "avocado 2",
              "--date", "2026-12-06").stdout
    assert "lot 1: 12 eggs, large in the fridge, use by 2027-01-10" in out
    assert "lot 2: 680 g chicken thighs, boneless skinless in the fridge, use by 2026-12-08" in out
    assert "lot 4: 2 avocado on the counter" in out
    pantry = lots(kitchen)
    assert pantry["next_id"] == 5
    assert pantry["lots"][1]["amount"] == pytest.approx(680.4)
    assert pantry["lots"][2]["amount"] == 1000
    assert [e["event"] for e in log(kitchen)] == ["added"] * 4
    listing = run("pantry", "list", "--on", "2026-12-07").stdout.splitlines()
    assert listing[0] == "Pantry on 2026-12-07: 4 lots"
    assert "chicken thighs" in listing[1] and "use-soon" in listing[1]
    assert "eggs" in listing[-1]
    full = run("pantry", "list", "--all", "--on", "2026-12-07").stdout
    assert "Staples (assumed on hand):" in full and "soy-sauce" in full


def test_pantry_add_options(run, kitchen):
    run("pantry", "add", "greek yogurt", "--date", "2026-12-06", "--opened")
    run("pantry", "add", "milk 1 l", "--date", "2026-12-06", "--use-by", "2026-12-08")
    run("pantry", "add", "chicken thigh 500g", "--date", "2026-12-06", "--storage", "freezer")
    a, b, c = lots(kitchen)["lots"]
    assert a["amount"] == 500 and a["opened"] == "2026-12-06"
    assert b["use_by"] == "2026-12-08"
    assert c["storage"] == "freezer"
    out = run("pantry", "list", "--on", "2026-12-07").stdout
    assert "use by 2026-12-13" in out and "frozen" in out


@pytest.mark.parametrize("args,message", [
    (["pantry", "add", "unobtainium 2"], 'unknown food "unobtainium"'),
    (["pantry", "add", "spinach 2 handfuls"], 'unknown unit "handfuls"'),
    (["pantry", "add", "spinach 1 cup"], "spinach has no g_per_ml"),
    (["pantry", "add", "eggs 12", "--storage", "freezer"], "cannot be kept in the freezer"),
    (["pantry", "add", "eggs 12", "--date", "Monday"], "is not a date"),
    (["pantry", "use", "eggs"], "give a food and an amount"),
    (["pantry", "discard", "9"], "no lot 9"),
    (["pantry", "out", "eggs"], "is not a staple"),
    (["pantry", "move", "1", "garage"], "no lot 1"),
])
def test_pantry_errors_are_clear(run, kitchen, args, message):
    proc = run(*args, code=2)
    assert proc.stderr.startswith("error: ") and message in proc.stderr
    assert not (kitchen / "pantry.json").exists()


def test_pantry_use_discard_open_move_set(run, kitchen):
    run("pantry", "add", "spinach 300g", "--date", "2026-12-01")
    run("pantry", "add", "spinach 300g", "eggs 12", "chicken thighs 680 g", "--date", "2026-12-06")
    out = run("pantry", "use", "spinach", "400", "g", "--date", "2026-12-07").stdout
    assert "took 300 g baby spinach from lot 1 (used up)" in out
    assert "took 100 g baby spinach from lot 2 (left 200 g)" in out
    out = run("pantry", "use", "eggs 20", "--date", "2026-12-07").stdout
    assert "short: the pantry had 12 of the 20" in out
    run("pantry", "add", "eggs 6", "--date", "2026-12-07")
    out = run("pantry", "discard", "2", "50g", "--date", "2026-12-07").stdout
    assert "left 150 g" in out
    run("pantry", "discard", "2", "--date", "2026-12-08")
    events = log(kitchen)
    discards = [e for e in events if e["event"] == "discarded"]
    assert [(d["amount"], d["status"]) for d in discards] == [(50, "fresh"), (150, "fresh")]
    used = [e for e in events if e["event"] == "used"]
    assert used[0]["lots"] == [{"lot": 1, "amount": 300}, {"lot": 2, "amount": 100}]
    out = run("pantry", "move", "4", "freezer", "--date", "2026-12-07").stdout
    assert "is in the freezer; use by 2027-06-05" in out
    out = run("pantry", "move", "4", "fridge", "--date", "2026-12-20").stdout
    assert "use by 2026-12-22" in out
    run("pantry", "open", "5", "--date", "2026-12-08")
    assert run("pantry", "open", "5", code=2).stderr.count("already opened on 2026-12-08")
    out = run("pantry", "set", "5", "4", "--date", "2026-12-09").stdout
    assert "is now 4" in out
    lot5 = next(lot for lot in lots(kitchen)["lots"] if lot["id"] == 5)
    assert lot5["amount"] == 4 and lot5["checked"] == "2026-12-09"


def test_staples_out_and_restock(run, kitchen):
    out = run("pantry", "out", "soy sauce", "salt").stdout
    assert "soy-sauce is marked out" in out
    assert lots(kitchen)["out"] == ["soy-sauce", "salt"]
    run("pantry", "restock", "salt")
    assert lots(kitchen)["out"] == ["soy-sauce"]
    out = run("pantry", "add", "soy sauce").stdout
    assert "marked back in stock" in out
    assert lots(kitchen)["out"] == [] and lots(kitchen)["lots"] == []
    assert "assumed on hand" in run("pantry", "add", "salt").stdout
    assert [e["event"] for e in log(kitchen)] == ["out", "out", "restocked", "restocked"]


def test_pantry_check(run):
    run("pantry", "add", "spinach 300g", "eggs 12", "lemon 2", "--date", "2026-12-01")
    out = run("pantry", "check", "--on", "2026-12-08").stdout.splitlines()
    assert out[0] == "Lots to look at on 2026-12-08: 3"
    assert "baby spinach" in out[1] and "expired (use by 2026-12-06)" in out[1] and "not checked since" in out[1]
    assert "lemon" in out[2] and "use-soon (use by 2026-12-08)" in out[2] and "not checked" not in out[2]
    assert "eggs" in out[3] and "not checked since 2026-12-01" in out[3]


def test_starter(run):
    run("pantry", "add", "eggs 12")
    run("pantry", "out", "salt")
    out = run("starter").stdout
    assert "[on hand] eggs, large: breakfast protein" in out
    assert "[to buy] baby spinach or broccoli" in out
    assert "[to buy] blueberries (optional): for yogurt" in out
    assert "[OUT] salt" in out and "[on hand] soy sauce" in out


def test_targets(run, kitchen):
    out = run("targets").stdout
    assert out.startswith("Daily targets: 2300 kcal, 170 g protein (set in profile.json)")
    profile = json.loads((kitchen / "profile.json").read_text())
    del profile["targets"]
    (kitchen / "profile.json").write_text(json.dumps(profile))
    out = run("targets").stdout
    assert "Daily targets: 2203 kcal, 175 g protein (computed from profile.json body)" in out
    assert "= 1817 kcal" in out and "1817 × 1.35 = 2453 kcal" in out
    profile["body"].update(sex="female", activity=1.2, loss_lb_per_week=2)
    (kitchen / "profile.json").write_text(json.dumps(profile))
    assert "Daily targets: 1651 kcal" in run("targets").stdout
    (kitchen / "profile.json").unlink()
    assert "profile.json is missing" in run("targets", code=2).stderr


def test_brief_command(run):
    run("pantry", "add", "chicken thighs 680g", "--date", "2026-12-06")
    out = run("brief", "--start", "2026-12-07", "--days", "3").stdout
    assert out.startswith("# Brief: 2026-12-07 to 2026-12-09")
    assert "## Gaps" in out
    assert "--days must be" in run("brief", "--days", "0", code=2).stderr


def test_rate(run, kitchen):
    assert run("rate", "beef-ragu", "4", "--note", "rich").stdout == "rated beef-ragu 4\n"
    assert log(kitchen)[-1]["note"] == "rich"
    assert "from 1 to 5" in run("rate", "beef-ragu", "6", code=2).stderr
    assert "Did you mean: beef-ragu" in run("rate", "beef-rgu", "3", code=2).stderr


def test_recipe_check_command(run, tmp_path):
    run("pantry", "add", "chicken thighs 680g", "broccoli 450g", "--date", "2026-12-06")
    out = run("recipe", "check", "lemon-chicken-rice", "--on", "2026-12-07").stdout
    assert out.startswith("ERRORS (0)") and "chicken-thigh 680 g: lot 1 680 g" in out
    proc = run("recipe", "check", "lemon-chicken-rice", "--min-protein", "50", "--kcal", "300-400",
               "--max-minutes", "30", "--uses", "baby spinach", "--meal", "breakfast", code=1)
    assert "ERRORS (5)" in proc.stdout
    recipe = {
        "id": "chef-spinach-eggs", "name": "Spinach eggs", "servings": 1, "minutes": {"active": 5, "total": 8},
        "meals": ["breakfast"], "cuisine": "american", "protein": "eggs", "keeps_days": 1,
        "ingredients": [{"item": "eggs", "amount": 3, "unit": "each"}, {"item": "spinach", "amount": 60, "unit": "g"}],
        "steps": ["Wilt the spinach.", "Scramble in the eggs."], "notes": "", "source": "chef"}
    path = tmp_path / "chef-spinach-eggs.json"
    path.write_text(json.dumps(recipe))
    out = run("recipe", "check", path, "--uses", "spinach", "--meal", "breakfast", "--max-minutes", "10").stdout
    assert out.startswith("ERRORS (0)") and "Per serving:" in out
    recipe["id"] = "other"
    path.write_text(json.dumps(recipe))
    assert 'is not the file name "chef-spinach-eggs"' in run("recipe", "check", path, code=1).stdout
    assert "--kcal takes LO-HI" in run("recipe", "check", "beef-ragu", "--kcal", "500", code=2).stderr
    assert "no recipe file or id" in run("recipe", "check", "nothing-here", code=2).stderr


@pytest.fixture
def plan_dir(tmp_path):
    p = plan([
        meal("2026-12-07", "breakfast", items=[{"item": "eggs", "amount": 3, "unit": "each"}], servings=1),
        meal("2026-12-07", "lunch", items=[{"item": "greek-yogurt", "amount": 300, "unit": "g"}], servings=1),
        meal("2026-12-07", "dinner", recipe="lemon-chicken-rice", cook=4, servings=2, portion=1.5),
        meal("2026-12-08", "breakfast", items=[{"item": "eggs", "amount": 3, "unit": "each"}], servings=1),
        meal("2026-12-08", "lunch", leftovers="2026-12-07 dinner", servings=2),
        meal("2026-12-08", "dinner", recipe="chicken-teriyaki", cook=2, servings=2),
    ], days=2)
    return write_plan(tmp_path, p)


def test_check_and_build_commands(run, kitchen, plan_dir):
    run("pantry", "add", "eggs 12", "--date", "2026-12-06")
    run("pantry", "out", "soy sauce")
    proc = run("check", plan_dir)
    assert "ERRORS (0)" in proc.stdout and "Staples that are out: soy sauce (needed Tue 12-08)" in proc.stdout
    data = json.loads(run("check", plan_dir / "plan.json", "--json").stdout)
    assert data["errors"] == [] and {g["item"] for g in data["grocery"]} >= {"chicken-thigh", "soy-sauce"}
    out = run("build", plan_dir).stdout
    assert "wrote" in out and (plan_dir / "week.ics").exists() and (plan_dir / "menu.md").exists()
    bad = json.loads((plan_dir / "plan.json").read_text())
    bad["meals"][0]["meal"] = "brunch"
    (plan_dir / "plan.json").write_text(json.dumps(bad))
    assert run("check", plan_dir, code=1).stdout.startswith(str(plan_dir / "plan.json"))
    assert "errors; run check" in run("build", plan_dir, code=2).stderr
    assert "is missing" in run("check", plan_dir.parent / "nope", code=2).stderr


def test_shop_then_cook_the_week(run, kitchen, plan_dir):
    run("pantry", "add", "eggs 12", "--date", "2026-12-06")
    run("pantry", "out", "soy sauce")
    out = run("shop", plan_dir, "--date", "2026-12-06").stdout
    assert "restocked soy sauce" in out
    assert "1360 g chicken thighs, boneless skinless in the fridge" in out
    pantry = lots(kitchen)
    assert pantry["out"] == []
    assert sorted(lot["item"] for lot in pantry["lots"]) == ["broccoli", "chicken-thigh", "eggs", "greek-yogurt",
                                                            "lemon"]
    shopped = log(kitchen)[-1]
    assert shopped["event"] == "shopped" and shopped["plan"] == str(plan_dir.resolve())
    assert shopped["restocked"] == ["soy-sauce"]
    assert "already shopped" in run("shop", plan_dir, code=2).stderr

    assert "has not been cooked yet" in run("cook", plan_dir, "2026-12-08", "lunch", code=2).stderr
    out = run("cook", plan_dir, "2026-12-07", "dinner").stdout
    assert "lot " in out and "2 servings of leftovers, use by 2026-12-11" in out
    assert "logged 2026-12-07 dinner: your portion 853 kcal" in out
    assert "already logged" in run("cook", plan_dir, "2026-12-07", "dinner", code=2).stderr
    cooked, ate = log(kitchen)[-2:]
    assert cooked["event"] == "cooked" and cooked["short"] == [] and cooked["leftover_lot"]
    assert ate["event"] == "ate" and ate["portion"] == 1.5 and set(ate["nutrition"]) == {
        "kcal", "protein", "carbs", "fat", "fiber"}
    leftover = cooked["leftover_lot"]
    out = run("cook", plan_dir, "2026-12-08", "lunch").stdout
    assert f"ate 2 servings of leftovers from lot {leftover}" in out
    assert all(lot["id"] != leftover for lot in lots(kitchen)["lots"])
    assert log(kitchen)[-1]["lot"] == leftover

    out = run("cook", plan_dir, "2026-12-07", "breakfast").stdout
    assert "took 3 eggs, large from lot 1" in out
    assert log(kitchen)[-1]["nutrition"]["kcal"] == pytest.approx(214.5)
    assert "the plan has no snack" in run("cook", plan_dir, "2026-12-07", "snack", code=2).stderr
    assert "usage: cook" in run("cook", plan_dir, code=2).stderr


def test_cook_reports_shortfalls_without_failing(run, kitchen, plan_dir):
    out = run("cook", plan_dir, "2026-12-08", "dinner").stdout
    assert "short: 340 g chicken thighs, boneless skinless was not in the pantry" in out
    assert log(kitchen)[0]["short"][0] == {"item": "chicken-thigh", "amount": 340}


def test_cook_opens_lots_and_uses_good_lots_only(run, kitchen, tmp_path):
    run("pantry", "add", "greek yogurt 300g", "--date", "2026-11-01")
    run("pantry", "add", "greek yogurt 500g", "--date", "2026-12-06")
    folder = write_plan(tmp_path, plan([meal("2026-12-07", "dinner", items=[
        {"item": "greek-yogurt", "amount": 200, "unit": "g"}], servings=1)], start="2026-12-07"))
    profile = json.loads((kitchen / "profile.json").read_text())
    profile["plan_meals"] = ["dinner"]
    (kitchen / "profile.json").write_text(json.dumps(profile))
    out = run("cook", folder, "2026-12-07", "dinner").stdout
    assert "from lot 2" in out
    lot2 = next(lot for lot in lots(kitchen)["lots"] if lot["id"] == 2)
    assert lot2["amount"] == 300 and lot2["opened"] == "2026-12-07"


def test_cook_an_out_meal_is_refused(run, kitchen, tmp_path):
    profile = json.loads((kitchen / "profile.json").read_text())
    profile["plan_meals"] = ["dinner"]
    (kitchen / "profile.json").write_text(json.dumps(profile))
    folder = write_plan(tmp_path, plan([meal("2026-12-07", "dinner", out="Friends.")]))
    assert "eaten out" in run("cook", folder, "2026-12-07", "dinner", code=2).stderr


def test_cook_leftovers_from_a_pantry_lot(run, kitchen, tmp_path):
    run("cook", "--recipe", "beef-ragu", "--servings", "6", "--date", "2026-12-06")
    pantry = lots(kitchen)
    leftovers = pantry["lots"][-1]
    assert leftovers["recipe"] == "beef-ragu" and leftovers["servings"] == 4 and leftovers["use_by"] == "2026-12-11"
    profile = json.loads((kitchen / "profile.json").read_text())
    profile["plan_meals"] = ["dinner"]
    (kitchen / "profile.json").write_text(json.dumps(profile))
    folder = write_plan(tmp_path, plan([meal("2026-12-07", "dinner", leftovers=f"lot {leftovers['id']}",
                                             servings=3)]))
    run("check", folder)
    run("cook", folder, "2026-12-07", "dinner")
    assert lots(kitchen)["lots"][-1]["servings"] == 1


def test_cook_free_recipe(run, kitchen):
    run("pantry", "add", "ground beef 1 lb", "--date", "2026-12-06")
    out = run("cook", "--recipe", "beef-tacos", "--servings", "4", "--portion", "1.5", "--date", "2026-12-06").stdout
    assert "took 454 g ground beef" in out and "short: 8 flour tortillas" in out
    assert "2 servings of leftovers" in out
    cooked, ate = log(kitchen)[-2:]
    assert cooked["plan"] is None and cooked["servings"] == 2 and ate["portion"] == 1.5
    assert "--servings N is required" in run("cook", "--recipe", "beef-tacos", code=2).stderr
    assert "unknown recipe" in run("cook", "--recipe", "tacos", "--servings", "2", code=2).stderr


def test_shop_with_freezing_and_late_items(run, kitchen, tmp_path):
    profile = json.loads((kitchen / "profile.json").read_text())
    profile["plan_meals"] = ["dinner"]
    (kitchen / "profile.json").write_text(json.dumps(profile))
    meals = [meal(f"2026-12-{d:02d}", "dinner", out="Out.") for d in range(7, 13)]
    meals.append(meal("2026-12-13", "dinner", recipe="chicken-teriyaki"))
    folder = write_plan(tmp_path, plan(meals, days=7))
    out = run("shop", folder, "--date", "2026-12-06").stdout
    assert "chicken thighs, boneless skinless in the freezer" in out
    assert "not added: 1 × 1 lb bunch broccoli to buy closer to the day" in out
    shopped = log(kitchen)[-1]
    assert shopped["later"] == [{"item": "broccoli", "packs": 1}]
    assert [lot["storage"] for lot in lots(kitchen)["lots"]] == ["freezer"]


def test_shop_refuses_a_plan_with_errors(run, tmp_path):
    folder = write_plan(tmp_path, plan([meal("2026-12-07", "dinner", out="x")]))
    assert "fix it before shopping" in run("shop", folder, code=2).stderr


def set_profile(kitchen, **changes):
    profile = json.loads((kitchen / "profile.json").read_text())
    profile.update(changes)
    (kitchen / "profile.json").write_text(json.dumps(profile))


def snapshot(kitchen):
    return {name: (kitchen / name).read_text() if (kitchen / name).exists() else None
            for name in ("pantry.json", "log.jsonl")}


def test_cook_refuses_a_restricted_meal_and_changes_nothing(run, kitchen, tmp_path):
    set_profile(kitchen, plan_meals=["dinner"], allergies=["peanuts"])
    run("pantry", "add", "peanut butter", "bananas 3", "--date", "2026-12-06")
    before = snapshot(kitchen)
    folder = write_plan(tmp_path, plan([meal("2026-12-07", "dinner", recipe="pb-banana-wrap", servings=1)]))
    proc = run("cook", folder, "2026-12-07", "dinner", code=1)
    assert proc.stderr.startswith("refused: ") and "peanut-butter" in proc.stderr
    proc = run("cook", "--recipe", "pb-banana-wrap", "--servings", "1", code=1)
    assert "allergies" in proc.stderr
    items = write_plan(tmp_path / "x", plan([meal("2026-12-07", "dinner", items=[
        {"item": "peanut-butter", "amount": 30, "unit": "g"}])]))
    assert run("cook", items, "2026-12-07", "dinner", code=1).stderr.startswith("refused: ")
    assert snapshot(kitchen) == before


def test_cook_refuses_leftovers_of_a_restricted_recipe(run, kitchen, tmp_path):
    set_profile(kitchen, plan_meals=["dinner"])
    run("cook", "--recipe", "pb-banana-wrap", "--servings", "3", "--date", "2026-12-06")
    lot = lots(kitchen)["lots"][-1]["id"]
    set_profile(kitchen, allergies=["peanut"])
    folder = write_plan(tmp_path, plan([meal("2026-12-07", "dinner", leftovers=f"lot {lot}", servings=1)]))
    assert "[allergy]" in run("check", folder, code=1).stdout
    before = snapshot(kitchen)
    run("cook", folder, "2026-12-07", "dinner", code=1)
    assert snapshot(kitchen) == before


def test_a_profile_word_that_matches_nothing_stops_cook_and_brief(run, kitchen):
    set_profile(kitchen, allergies=["peanutz"])
    assert "matches no food or tag" in run("cook", "--recipe", "beef-ragu", "--servings", "2", code=1).stderr
    assert "matches no food or tag" in run("brief", code=1).stderr
    assert "[profile]" in run("recipe", "check", "beef-ragu", code=1).stdout


def test_pantry_move_part_of_a_lot(run, kitchen):
    run("pantry", "add", "chicken thighs 680g", "--storage", "freezer", "--date", "2026-11-20")
    out = run("pantry", "move", "1", "fridge", "--amount", "340g", "--date", "2026-12-06").stdout
    assert "lot 2 (chicken thighs, boneless skinless) is in the fridge; use by 2026-12-08" in out
    by_id = {lot["id"]: lot for lot in lots(kitchen)["lots"]}
    assert (by_id[1]["amount"], by_id[1]["storage"]) == (340, "freezer")
    assert (by_id[2]["amount"], by_id[2]["storage"], by_id[2]["thawed"]) == (340, "fridge", True)
    assert "has only 340 g" in run("pantry", "move", "1", "fridge", "--amount", "1 kg", code=2).stderr


def test_pantry_add_to_the_freezer_says_the_printed_date_is_dropped(run, kitchen):
    out = run("pantry", "add", "chicken thighs 680g", "--storage", "freezer", "--use-by", "2026-12-09",
              "--date", "2026-12-07").stdout
    assert "(the printed date does not count in the freezer)" in out
    assert lots(kitchen)["lots"][0]["use_by"] is None


def test_check_after_cooking_skips_what_was_cooked(run, kitchen, tmp_path):
    set_profile(kitchen, plan_meals=["dinner"])
    run("pantry", "add", "chicken thighs 680g", "broccoli 450g", "lemon 2", "--date", "2026-12-06")
    folder = write_plan(tmp_path, plan([meal("2026-12-07", "dinner", recipe="lemon-chicken-rice", cook=4,
                                             servings=2),
                                        meal("2026-12-08", "dinner", leftovers="2026-12-07 dinner", servings=2)],
                                       days=2))
    assert "Grocery list (0 items)" in run("check", folder).stdout
    run("cook", folder, "2026-12-07", "dinner")
    out = run("check", folder).stdout
    assert "ERRORS (0)" in out and "Grocery list (0 items)" in out
    run("cook", folder, "2026-12-08", "dinner")
    assert "ERRORS (0)" in run("check", folder).stdout


def test_cook_logs_the_log_before_the_pantry(kitchen, tmp_path, monkeypatch):
    from conftest import FIXTURE_DATA, load
    kitchen_mod = load("kitchen")
    monkeypatch.setenv("FOND_KITCHEN", str(kitchen))
    monkeypatch.setenv("FOND_DATA", str(FIXTURE_DATA))
    assert kitchen_mod.main(["pantry", "add", "ground beef 1 lb", "--date", "2026-12-06"]) == 0
    before = (kitchen / "pantry.json").read_text()

    def crash(*args):
        raise RuntimeError("disk full")
    monkeypatch.setattr(kitchen_mod.pt, "save_pantry", crash)
    with pytest.raises(RuntimeError):
        kitchen_mod.main(["cook", "--recipe", "beef-ragu", "--servings", "2", "--date", "2026-12-07"])
    assert (kitchen / "pantry.json").read_text() == before
    assert [e["event"] for e in log(kitchen)][-2:] == ["cooked", "ate"]


def test_short_leftovers_log_the_nutrition_of_what_was_eaten(run, kitchen, tmp_path):
    set_profile(kitchen, plan_meals=["dinner"])
    run("cook", "--recipe", "beef-ragu", "--servings", "3", "--date", "2026-12-06")
    lot = lots(kitchen)["lots"][-1]
    assert lot["servings"] == 1
    folder = write_plan(tmp_path, plan([meal("2026-12-07", "dinner", leftovers=f"lot {lot['id']}", servings=2,
                                             portion=2)]))
    out = run("cook", folder, "2026-12-07", "dinner").stdout
    assert "short: lot" in out
    full = log(kitchen)[1]["nutrition"]["kcal"]
    assert log(kitchen)[-1]["nutrition"]["kcal"] == pytest.approx(full, abs=0.2)


def test_cook_a_made_ahead_recipe_takes_food_the_evening_before(run, kitchen, tmp_path):
    set_profile(kitchen, plan_meals=["breakfast"])
    run("pantry", "add", "greek yogurt 500g", "blueberries 170g", "milk 1 l", "--date", "2026-11-22")
    folder = write_plan(tmp_path, plan([meal("2026-12-07", "breakfast", recipe="yogurt-oats", servings=1,
                                             cook=2)]))
    out = run("cook", folder, "2026-12-07", "breakfast").stdout
    assert "took 500 g Greek yogurt" in out and "lot 4: 1 servings of leftovers, use by 2026-12-09" in out
    cooked = log(kitchen)[-2]
    assert cooked["made"] == "2026-12-06" and cooked["date"] == "2026-12-07"


def test_plan_key_is_relative_to_the_nutrition_folder():
    from conftest import ROOT
    assert week_mod().plan_key(ROOT / "plans" / "2026-12-07") == "plans/2026-12-07"
    assert week_mod().plan_key(ROOT / "plans" / "2026-12-07" / "plan.json") == "plans/2026-12-07"


def week_mod():
    from conftest import week
    return week
