"""Tests for Fond Blueprint v1 nutrition upgrades (Slice B):
- Two-person household profiles (`members`, per-meal `portions`, `member_days`, `weekly`, combined restrictions)
- Training-day vs. rest-day macro flexing (`training_days`, `day_targets`)
- Autopilot daily meals (`autopilot`, entry `"autopilot": true` skipping duplicate/streak variety warnings)
- 80/20 weekly flex budget (`flex_budget`, entry `"flex": true` / `"out"`)
- 10 craving-first high-protein recipes (38 total recipes passing validation, zero pork)
"""
import copy
import json
import os
import subprocess
import sys

import pytest
from conftest import D, ROOT, SCRIPTS, catalog, empty_pantry, meal, pantry_mod, plan, rules, texts, week

REAL_DATA = ROOT / "data"

NEW_RECIPES = [
    "lean-beef-wholemeal-wraps",
    "smash-burger-bowls",
    "hot-honey-crispy-chicken-sandwiches",
    "spicy-chicken-quesadillas",
    "creamy-tuscan-chicken-pasta",
    "steak-chimichurri-loaded-potatoes",
    "buffalo-chicken-rice-bowls",
    "garlic-butter-shrimp-pasta",
    "cottage-cheese-protein-pancakes",
    "chocolate-peanut-butter-protein-bowl",
]


@pytest.fixture(scope="module")
def real_cat():
    return catalog.load(REAL_DATA)


@pytest.fixture
def household_profile(profile):
    p = copy.deepcopy(profile)
    p["people"] = 2
    p["plan_meals"] = ["dinner"]
    p["avoid"] = ["pork"]
    p["allergies"] = []
    p["targets"] = {"kcal": 2250, "protein": 175}
    p["training_days"] = ["monday", "tuesday", "thursday", "friday"]
    p["members"] = [
        {
            "id": "brendan",
            "name": "Brendan",
            "role": "owner",
            "targets": {"kcal": 2250, "protein": 175, "carbs": 215, "fat": 70},
            "training_day_targets": {"kcal": 2400, "protein": 175, "carbs": 255, "fat": 70},
            "rest_day_targets": {"kcal": 2100, "protein": 175, "carbs": 180, "fat": 70},
            "portion": 1.25,
            "avoid": ["pork"],
            "allergies": [],
        },
        {
            "id": "wife",
            "name": "Wife",
            "role": "partner",
            "targets": {"kcal": 1700, "protein": 120, "carbs": 175, "fat": 55},
            "training_day_targets": {"kcal": 1750, "protein": 120, "carbs": 190, "fat": 55},
            "rest_day_targets": {"kcal": 1650, "protein": 120, "carbs": 165, "fat": 55},
            "portion": 0.85,
            "avoid": ["pork"],
            "allergies": [],
        },
    ]
    p["autopilot"] = {
        "breakfast": ["yogurt-oats"],
        "lunch": ["chicken-teriyaki"],
    }
    p["flex_budget"] = {"weekly_flex_meals": 2, "weekly_kcal_buffer": 500, "rule": "80/20"}
    return p


def warnings_of(res, rule):
    return [w for w in res["warnings"] if w["rule"] == rule]


# ---- Two-person household & per-member nutrition -----------------------------------------------------------

def test_two_person_portions_and_member_days(cat, household_profile):
    p = plan([
        meal("2026-12-07", "dinner", recipe="lemon-chicken-rice", cook=4, servings=2.1,
             portions={"brendan": 1.25, "wife": 0.85}),
        meal("2026-12-08", "dinner", leftovers="2026-12-07 dinner", servings=1.9, portion=1.1),
    ], days=2)
    res = week.check(cat, household_profile, empty_pantry(), p)
    assert res["errors"] == []

    srv = catalog.recipe_serving(cat, cat["recipes"]["lemon-chicken-rice"])
    # Day 1 uses explicit portions map: owner gets 1.25, wife gets 0.85
    assert res["days"][0]["kcal"] == pytest.approx(srv["kcal"] * 1.25)
    assert res["member_days"]["brendan"][0]["kcal"] == pytest.approx(srv["kcal"] * 1.25)
    assert res["member_days"]["wife"][0]["kcal"] == pytest.approx(srv["kcal"] * 0.85)
    assert res["member_days"]["brendan"][0]["day_type"] == "training"
    assert res["member_days"]["brendan"][0]["target"]["kcal"] == 2400
    assert res["member_days"]["wife"][0]["target"]["kcal"] == 1750

    # Day 2 omits portions map: owner uses entry['portion']=1.1, wife falls back to profile default portion=0.85
    assert res["member_days"]["brendan"][1]["kcal"] == pytest.approx(srv["kcal"] * 1.1)
    assert res["member_days"]["wife"][1]["kcal"] == pytest.approx(srv["kcal"] * 0.85)

    # Weekly averages populated for owner and each member
    assert res["weekly"]["owner"]["avg_kcal"] == pytest.approx(srv["kcal"] * (1.25 + 1.1) / 2, abs=0.2)
    assert res["weekly"]["members"]["wife"]["avg_kcal"] == pytest.approx(srv["kcal"] * 0.85, abs=0.2)
    assert res["weekly"]["flex_used"] == 0
    assert res["weekly"]["flex_allowed"] == 2


def test_portions_validation_errors(cat, household_profile):
    bad_sum = plan([meal("2026-12-07", "dinner", recipe="lemon-chicken-rice", servings=2,
                         portions={"brendan": 1.5, "wife": 1.0})])
    res = week.check(cat, household_profile, empty_pantry(), bad_sum)
    assert any("sum of portions" in t for t in texts(res))

    bad_member = plan([meal("2026-12-07", "dinner", recipe="lemon-chicken-rice", servings=2,
                            portions={"brendan": 1.0, "guest": 1.0})])
    res2 = week.check(cat, household_profile, empty_pantry(), bad_member)
    assert any('unknown member "guest"' in t for t in texts(res2))

    bad_val = plan([meal("2026-12-07", "dinner", recipe="lemon-chicken-rice", servings=2,
                         portions={"brendan": -1})])
    res3 = week.check(cat, household_profile, empty_pantry(), bad_val)
    assert any("portions.brendan must be" in t for t in texts(res3))


def test_member_allergy_and_avoid_enforced_on_shared_meals(cat, household_profile):
    household_profile["members"][1]["allergies"] = ["peanut"]
    household_profile["members"][1]["avoid"] = ["cilantro"]

    allergies, avoid = catalog.household_restrictions(household_profile)
    assert "peanut" in allergies
    assert "cilantro" in avoid and "pork" in avoid

    # Shared recipe containing wife's allergen is refused
    res_allergy = week.check(cat, household_profile, empty_pantry(),
                             plan([meal("2026-12-07", "dinner", recipe="pb-banana-wrap", servings=2)]))
    assert "allergy" in rules(res_allergy)

    # Shared recipe containing wife's avoided food is refused
    res_avoid = week.check(cat, household_profile, empty_pantry(),
                           plan([meal("2026-12-07", "dinner", recipe="cilantro-chicken", servings=2)]))
    assert "avoid" in rules(res_avoid)

    # Misspelled member allergy word fails profile_problems
    household_profile["members"][1]["allergies"] = ["peanutz"]
    res_bad_word = week.check(cat, household_profile, empty_pantry(),
                              plan([meal("2026-12-07", "dinner", out="Out.")]))
    assert "profile" in rules(res_bad_word)
    assert any("member 'wife'" in t and "peanutz" in t for t in texts(res_bad_word))


# ---- Training-day vs rest-day macro flexing ---------------------------------------------------------------

def test_training_day_vs_rest_day_targets(cat, household_profile):
    # 2026-12-07 is Monday (training day), 2026-12-09 is Wednesday (rest day)
    mon = week.day_targets(household_profile, D("2026-12-07"))
    wed = week.day_targets(household_profile, D("2026-12-09"))
    assert mon["day_type"] == "training" and mon["kcal"] == 2400 and mon["protein"] == 175 and mon["carbs"] == 255
    assert wed["day_type"] == "rest" and wed["kcal"] == 2100 and wed["protein"] == 175 and wed["carbs"] == 180

    wife_mon = week.day_targets(household_profile, D("2026-12-07"), member_id="wife")
    wife_wed = week.day_targets(household_profile, D("2026-12-09"), member_id="wife")
    assert wife_mon["kcal"] == 1750 and wife_mon["day_type"] == "training"
    assert wife_wed["kcal"] == 1650 and wife_wed["day_type"] == "rest"

    # 2050 kcal is within ±10% of rest-day 2100 (1890..2310), but BELOW ±10% of training-day 2400 (2160..2640)
    # Build two identical 2050-kcal, ~180g-protein days on Monday (training) and Wednesday (rest)
    household_profile["plan_meals"] = ["dinner"]
    # lemon-chicken-rice serving is ~568.5 kcal, ~42g P -> 3.6 servings = ~2047 kcal, ~151g P; add greek yogurt for protein
    items = [
        {"item": "chicken-thigh", "amount": 750, "unit": "g"},  # 907.5 kcal, 147.5g P
        {"item": "white-rice", "amount": 250, "unit": "g"},     # 912.5 kcal, 17.8g P
        {"item": "greek-yogurt", "amount": 350, "unit": "g"},   # 206.5 kcal, 35.7g P -> total ~2026.5 kcal, 201g P
    ]
    p = plan([
        meal("2026-12-07", "dinner", items=items, servings=1, portion=1),  # Monday (training -> 2400 target -> warns!)
        meal("2026-12-08", "dinner", out="Out."),                          # Tuesday (out -> skipped)
        meal("2026-12-09", "dinner", items=items, servings=1, portion=1),  # Wednesday (rest -> 2100 target -> passes!)
    ], days=3)
    res = week.check(cat, household_profile, empty_pantry(), p)
    assert res["errors"] == []
    cal_warnings = [w["where"] for w in warnings_of(res, "calories")]
    assert cal_warnings == ["2026-12-07"]
    assert warnings_of(res, "protein") == []


# ---- Autopilot meals skip variety warnings ----------------------------------------------------------------

def test_autopilot_recipes_skip_duplicate_and_protein_streak_warnings(cat, household_profile):
    household_profile["plan_meals"] = ["lunch", "dinner"]
    # chicken-teriyaki is in autopilot["lunch"] -> repeating it 3 days in a row should NOT trigger duplicate or chicken streak warnings!
    p = plan([
        meal("2026-12-07", "lunch", recipe="chicken-teriyaki", servings=2),
        meal("2026-12-07", "dinner", recipe="beef-tacos", servings=2),
        meal("2026-12-08", "lunch", recipe="chicken-teriyaki", servings=2),
        meal("2026-12-08", "dinner", recipe="beef-ragu", servings=2),
        meal("2026-12-09", "lunch", recipe="chicken-teriyaki", servings=2),
        meal("2026-12-09", "dinner", recipe="spinach-omelette", servings=2),
    ], days=3)
    res = week.check(cat, household_profile, empty_pantry(), p)
    assert res["errors"] == []
    assert warnings_of(res, "variety") == []

    # Entry-level autopilot: true also suppresses duplicate warnings for a recipe not listed in profile["autopilot"]
    p2 = plan([
        meal("2026-12-07", "lunch", recipe="beef-tacos", servings=2, autopilot=True),
        meal("2026-12-07", "dinner", recipe="lemon-chicken-rice", servings=2),
        meal("2026-12-08", "lunch", recipe="beef-tacos", servings=2, autopilot=True),
        meal("2026-12-08", "dinner", recipe="beef-ragu", servings=2),
        meal("2026-12-09", "lunch", recipe="beef-tacos", servings=2, autopilot=True),
        meal("2026-12-09", "dinner", recipe="spinach-omelette", servings=2),
    ], days=3)
    res2 = week.check(cat, household_profile, empty_pantry(), p2)
    assert res2["errors"] == []
    assert warnings_of(res2, "variety") == []

    # Non-autopilot duplicate still warns!
    p3 = plan([
        meal("2026-12-07", "lunch", recipe="chicken-teriyaki", servings=2),
        meal("2026-12-07", "dinner", recipe="beef-tacos", servings=2),
        meal("2026-12-08", "lunch", recipe="chicken-teriyaki", servings=2),
        meal("2026-12-08", "dinner", recipe="beef-tacos", servings=2),
    ], days=2)
    res3 = week.check(cat, household_profile, empty_pantry(), p3)
    variety_msgs = [w["message"] for w in warnings_of(res3, "variety")]
    assert any("beef-tacos is cooked 2 times" in m for m in variety_msgs)
    assert not any("chicken-teriyaki" in m for m in variety_msgs)


def test_autopilot_supports_flat_list(household_profile):
    household_profile["autopilot"] = ["yogurt-oats", "chicken-teriyaki"]
    assert week.autopilot_recipes(household_profile) == {"yogurt-oats", "chicken-teriyaki"}


# ---- 80/20 Flex budget ------------------------------------------------------------------------------------

def test_flex_budget_skips_daily_kcal_warning_and_enforces_weekly_limit(cat, household_profile):
    # Within budget (1 flex + 1 out = 2 <= 2): no daily kcal warning on flex day, no flex warning
    p_ok = plan([
        meal("2026-12-07", "dinner", recipe="lemon-chicken-rice", servings=2, flex=True),
        meal("2026-12-08", "dinner", out="Date night."),
    ], days=2)
    res_ok = week.check(cat, household_profile, empty_pantry(), p_ok)
    assert res_ok["errors"] == []
    assert warnings_of(res_ok, "calories") == []
    assert warnings_of(res_ok, "flex") == []
    assert res_ok["days"][0]["flex"] is True
    assert res_ok["weekly"]["flex_used"] == 2
    assert res_ok["weekly"]["flex_allowed"] == 2

    # Exceeding budget (2 flex + 1 out = 3 > 2): single flex warning emitted
    p_over = plan([
        meal("2026-12-07", "dinner", recipe="lemon-chicken-rice", servings=2, flex=True),
        meal("2026-12-08", "dinner", recipe="beef-tacos", servings=2, flex=True),
        meal("2026-12-09", "dinner", out="Takeout."),
    ], days=3)
    res_over = week.check(cat, household_profile, empty_pantry(), p_over)
    assert res_over["errors"] == []
    assert warnings_of(res_over, "calories") == []
    flex_w = warnings_of(res_over, "flex")
    assert len(flex_w) == 1
    assert "3 flex/out meals planned, exceeding weekly_flex_meals (2)" in flex_w[0]["message"]
    assert res_over["weekly"]["flex_used"] == 3


# ---- Real profile.json + CLI targets/brief + all 38 recipes -----------------------------------------------

def test_real_profile_and_cli_targets_and_brief(tmp_path):
    kitchen = tmp_path / "kitchen"
    kitchen.mkdir()
    (kitchen / "profile.json").write_text((ROOT / "kitchen" / "profile.json").read_text())
    env = {**os.environ, "FOND_KITCHEN": str(kitchen), "FOND_DATA": str(REAL_DATA)}

    proc_targets = subprocess.run(
        [sys.executable, "-I", str(SCRIPTS / "kitchen.py"), "targets"],
        capture_output=True, text=True, env=env, cwd=tmp_path,
    )
    assert proc_targets.returncode == 0, proc_targets.stderr
    assert "Daily targets: 2250 kcal, 175 g protein" in proc_targets.stdout
    assert "Brendan (brendan, owner" in proc_targets.stdout
    assert "training day: 2400 kcal, 175 g protein" in proc_targets.stdout
    assert "Partner (partner, member" in proc_targets.stdout
    assert "Flex budget (80/20): up to 2 flex/out meals per week" in proc_targets.stdout

    proc_brief = subprocess.run(
        [sys.executable, "-I", str(SCRIPTS / "kitchen.py"), "brief", "--start", "2026-12-14", "--days", "7"],
        capture_output=True, text=True, env=env, cwd=tmp_path,
    )
    assert proc_brief.returncode == 0, proc_brief.stderr
    assert "Household members:" in proc_brief.stdout
    assert "Training days: Monday, Tuesday, Thursday, Friday." in proc_brief.stdout
    assert "Autopilot recipes" in proc_brief.stdout
    assert "lean-beef-wholemeal-wraps" in proc_brief.stdout
    assert "Flex budget (80/20):" in proc_brief.stdout


def test_all_38_recipes_valid_and_ten_new_recipes_high_protein_no_pork(real_cat):
    real_profile = pantry_mod.load_profile(ROOT / "kitchen")
    assert len(real_cat["recipes"]) == 38
    assert catalog.profile_problems(real_cat, real_profile) == []

    # All 38 recipes pass structural recipe_problems
    for rid, recipe in real_cat["recipes"].items():
        assert catalog.recipe_problems(real_cat, recipe, None, rid) == [], rid

    # All 10 new craving-first recipes pass against the real household profile (no pork!) and hit protein targets
    for rid in NEW_RECIPES:
        assert rid in real_cat["recipes"], f"missing recipe {rid}"
        recipe = real_cat["recipes"][rid]
        assert recipe["source"] == "fond"
        assert recipe["protein"] != "pork"
        assert catalog.recipe_problems(real_cat, recipe, real_profile, rid) == [], rid
        res = week.recipe_report(real_cat, real_profile, empty_pantry(), recipe, rid, D("2026-12-14"))
        assert res["errors"] == [], res["errors"]
        srv = res["serving"]
        if rid in ("cottage-cheese-protein-pancakes", "chocolate-peanut-butter-protein-bowl"):
            assert 35 <= srv["protein"] <= 46, (rid, srv["protein"])
        else:
            assert 42 <= srv["protein"] <= 62, (rid, srv["protein"])
