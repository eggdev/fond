"""Tests for v2 features: food concept graph, household resolution matrix (defaults.json),
approximate level tracking, kitchen equipment & capabilities, and L1 intake resolver."""
import json
import os
import subprocess
import sys
from datetime import date

import pytest
from conftest import ROOT, SCRIPTS, catalog, load, pantry_mod, week

intake = load("intake")
REAL_DATA = ROOT / "data"


@pytest.fixture(scope="module")
def real_cat():
    return catalog.load(REAL_DATA)


@pytest.fixture
def real_kitchen(tmp_path):
    folder = tmp_path / "kitchen"
    folder.mkdir()
    (folder / "profile.json").write_text((ROOT / "kitchen" / "profile.json").read_text())
    return folder


@pytest.fixture
def run_real(real_kitchen, tmp_path):
    def go(*args, stdin=None, ok=True, code=None):
        env = {**os.environ, "FOND_KITCHEN": str(real_kitchen), "FOND_DATA": str(REAL_DATA)}
        proc = subprocess.run(
            [sys.executable, "-I", str(SCRIPTS / "kitchen.py"), *map(str, args)],
            input=stdin, capture_output=True, text=True, env=env, cwd=tmp_path,
        )
        expected = code if code is not None else (0 if ok else None)
        if expected is not None:
            assert proc.returncode == expected, proc.stdout + proc.stderr
        return proc
    return go


# ---- Food concepts & household defaults matrix -----------------------------------------------------------

def test_concept_default_and_household_override_precedence(real_cat):
    # Global default: "chicken" -> chicken-breast
    d_global = catalog.resolve_detail(real_cat, "chicken")
    assert d_global["item"] == "chicken-breast"
    assert d_global["how"] == "concept_default"
    assert d_global["concept"] == "chicken"
    assert "chicken-thigh" in d_global["alternatives"]

    # Household override: "chicken" -> chicken-thigh
    defaults = {"food": {"chicken": "chicken-thigh"}}
    d_override = catalog.resolve_detail(real_cat, "chicken", defaults=defaults)
    assert d_override["item"] == "chicken-thigh"
    assert d_override["how"] == "household_default"

    # Explicit mention still wins over household default!
    d_explicit = catalog.resolve_detail(real_cat, "chicken breast", defaults=defaults)
    assert d_explicit["item"] == "chicken-breast"
    assert d_explicit["how"] == "explicit"


def test_defaults_cli_set_unset_storage_pack_and_pantry_integration(run_real, real_kitchen):
    run_real("defaults", "set", "chicken", "chicken-thigh")
    run_real("defaults", "storage", "whole-wheat-bread", "freezer")
    run_real("defaults", "pack", "chicken-thigh", "2 lb")

    out = run_real("defaults", "list").stdout
    assert "chicken" in out and "chicken-thigh" in out
    assert "whole-wheat-bread" in out and "freezer" in out

    # Adding generic "chicken" uses thigh + 2 lb pack override; "chicken breast" stays explicit breast
    r = run_real("pantry", "add", "chicken", "chicken breast 1 lb", "bread", "--date", "2026-12-07")
    assert "chicken thighs" in r.stdout and "907 g" in r.stdout
    assert "chicken breasts" in r.stdout and "454 g" in r.stdout
    assert "whole wheat bread in the freezer" in r.stdout

    run_real("defaults", "unset", "chicken")
    r2 = run_real("pantry", "add", "chicken", "--date", "2026-12-07")
    assert "chicken breasts" in r2.stdout


def test_habit_promotion_suggestion_after_three_explicit_choices(real_cat):
    defaults = {"version": 1, "food": {}, "storage": {}, "buy": {}, "history": {}}
    assert pantry_mod.record_choice(real_cat, defaults, "chicken", "chicken-thigh") is None
    assert pantry_mod.record_choice(real_cat, defaults, "chicken", "chicken-thigh") is None
    tip = pantry_mod.record_choice(real_cat, defaults, "chicken", "chicken-thigh")
    assert tip is not None and "defaults set chicken chicken-thigh" in tip


# ---- Approximate level tracking --------------------------------------------------------------------------

def test_pantry_add_and_set_approximate_levels(run_real, real_kitchen):
    r = run_real("pantry", "add", "greek yogurt half", "spinach low", "--date", "2026-12-07")
    assert "~454 g (half)" in r.stdout
    assert "~36 g (low)" in r.stdout

    pantry = pantry_mod.load_pantry(real_kitchen)
    assert pantry["lots"][0]["level"] == "half"
    assert pantry["lots"][0]["precision"] == "estimated"
    assert pantry["lots"][0]["opened"] == "2026-12-07"

    # Update via pantry set with level word, then overwrite with exact amount
    r2 = run_real("pantry", "set", "1", "low", "--date", "2026-12-07")
    assert "~227 g (low)" in r2.stdout
    r3 = run_real("pantry", "set", "1", "500 g", "--date", "2026-12-07")
    assert "500 g" in r3.stdout and "(low)" not in r3.stdout
    pantry = pantry_mod.load_pantry(real_kitchen)
    assert "level" not in pantry["lots"][0]
    assert "precision" not in pantry["lots"][0]


# ---- Kitchen equipment & capability rules ----------------------------------------------------------------

def test_equipment_presets_add_remove_and_substitutes(real_cat, run_real, real_kitchen):
    run_real("equipment", "preset", "minimal")
    eq = pantry_mod.load_equipment(real_kitchen)
    owned = pantry_mod.owned_equipment(real_cat, eq)
    assert "oven" in owned and "blender" not in owned and "muffin-tin" not in owned

    # Recipe needing blender warns when blender is missing
    r = run_real("recipe", "check", "banana-peanut-butter-protein-shake", "--on", "2026-12-07")
    assert "WARNINGS (1)" in r.stdout and "blender" in r.stdout

    # Adding immersion blender satisfies blender via `satisfies`!
    run_real("equipment", "add", "immersion blender")
    r2 = run_real("recipe", "check", "banana-peanut-butter-protein-shake", "--on", "2026-12-07")
    assert "WARNINGS" not in r2.stdout

    # Removing skillet while owning cast iron still satisfies skillet; removing both triggers warning
    run_real("equipment", "add", "cast iron")
    run_real("equipment", "remove", "skillet")
    eq2 = pantry_mod.load_equipment(real_kitchen)
    assert catalog.missing_equipment(real_cat, real_cat["recipes"]["shrimp-tacos-lime-slaw"],
                                     pantry_mod.owned_equipment(real_cat, eq2)) == []


def test_brief_surfaces_equipment_and_missing_gear(real_cat, run_real):
    run_real("equipment", "preset", "minimal")
    out = run_real("brief", "--start", "2026-12-08", "--days", "3").stdout
    assert "Equipment (preset minimal" in out
    assert "Missing equipment: blender" in out
    assert "Missing equipment: muffin-tin" in out


# ---- L1 intake resolver ----------------------------------------------------------------------------------

def test_intake_parses_messy_shopping_list_and_headers(real_cat):
    defaults = {"food": {"chicken": "chicken-thigh"}, "storage": {"whole-wheat-bread": "freezer"}, "buy": {}, "history": {}}
    raw = [
        "# Weekly Groceries",
        "- [x] 2 lbs chicken $9.98",
        "- [x] 1.5 lb chicken breast",
        "- [x] 680g salmon",
        "- [x] a dozen eggs",
        "- [x] half dozen eggs",
        "- [x] 2 bags baby spinach",
        "- [x] 1 gallon milk",
        "- [x] KS organic blueberries $4.99",
        "- [x] bread",
        "Freezer:",
        "- chicken",
        "- frozen broccoli",
        "## Existing fridge:",
        "- half tub greek yogurt",
        "- opened salsa",
        "- out of soy sauce",
        "- mystery unicorn snack",
    ]
    entries = intake.parse_entries(real_cat, raw, defaults=defaults)
    by_raw = {e["raw"]: e for e in entries}

    assert by_raw["- [x] 2 lbs chicken $9.98"]["item"] == "chicken-thigh"
    assert by_raw["- [x] 2 lbs chicken $9.98"]["amount"] == pytest.approx(907.2, abs=0.5)
    assert by_raw["- [x] 2 lbs chicken $9.98"]["how"] == "household_default"

    assert by_raw["- [x] 1.5 lb chicken breast"]["item"] == "chicken-breast"
    assert by_raw["- [x] 680g salmon"]["amount"] == pytest.approx(680.0)
    assert by_raw["- [x] a dozen eggs"]["amount"] == 12.0
    assert by_raw["- [x] half dozen eggs"]["amount"] == 6.0
    assert by_raw["- [x] 2 bags baby spinach"]["amount"] == pytest.approx(284.0)
    assert by_raw["- [x] 1 gallon milk"]["amount"] == pytest.approx(3785.4, abs=0.5)
    assert by_raw["- [x] KS organic blueberries $4.99"]["item"] == "blueberries"
    assert by_raw["- [x] bread"]["storage"] == "freezer"

    # Under Freezer: header
    assert by_raw["- chicken"]["item"] == "chicken-thigh"
    assert by_raw["- chicken"]["storage"] == "freezer"
    assert by_raw["- frozen broccoli"]["item"] == "frozen-broccoli"
    assert by_raw["- frozen broccoli"]["storage"] == "freezer"

    # Under Existing fridge: header + auto-refrigeration of opened salsa
    assert by_raw["- half tub greek yogurt"]["level"] == "half"
    assert by_raw["- half tub greek yogurt"]["opened"] is True
    assert by_raw["- opened salsa"]["storage"] == "fridge"
    assert by_raw["- opened salsa"]["opened"] is True
    assert by_raw["- out of soy sauce"]["action"] == "out"
    assert by_raw["- mystery unicorn snack"]["status"] == "unresolved"


def test_intake_auto_refrigerates_opened_salsa_even_without_header(real_cat):
    rec = intake.resolve_line(real_cat, "opened salsa")
    assert rec["status"] == "resolved"
    assert rec["item"] == "salsa"
    assert rec["storage"] == "fridge"
    assert rec["opened"] is True
    assert any("refrigerate after opening" in a for a in rec["assumptions"])


def test_intake_cli_dry_run_and_apply(run_real, real_kitchen):
    text = "- 2 lbs chicken\n- dozen eggs\n- half tub greek yogurt\n- out of salt\n- dragonfruit puree\n"

    # Dry run changes nothing
    preview = run_real("intake", "--stdin", "--json", stdin=text)
    payload = json.loads(preview.stdout)
    assert payload["applied"] is False
    assert len(payload["entries"]) == 5
    assert pantry_mod.load_pantry(real_kitchen)["lots"] == []

    # Apply writes resolved lots, marks staple out, skips unresolved cleanly
    applied = run_real("intake", "--stdin", "--apply", "--date", "2026-12-07", stdin=text)
    assert "lot 1:" in applied.stdout
    assert "marked out: salt" in applied.stdout
    assert "Unresolved (1, skipped):" in applied.stdout

    pantry = pantry_mod.load_pantry(real_kitchen)
    assert len(pantry["lots"]) == 3
    assert "salt" in pantry["out"]
    log = pantry_mod.read_log(real_kitchen)
    assert any(ev["event"] == "added" and ev.get("source") == "intake" for ev in log)
    assert any(ev["event"] == "out" and ev["item"] == "salt" for ev in log)
