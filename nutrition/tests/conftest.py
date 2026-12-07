"""Shared helpers for the nutrition tests. The tests use the small catalog in tests/fixtures/data, never the
real data/ (test_data.py checks that), and a fresh kitchen folder in a temporary directory."""
import copy
import importlib.util
import json
import os
import subprocess
import sys
from datetime import date
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS = ROOT / "scripts"
FIXTURES = Path(__file__).resolve().parent / "fixtures"
FIXTURE_DATA = FIXTURES / "data"
sys.path.insert(0, str(SCRIPTS))


def load(name):
    if name in sys.modules:
        return sys.modules[name]
    spec = importlib.util.spec_from_file_location(name, SCRIPTS / f"{name}.py")
    module = importlib.util.module_from_spec(spec)
    sys.modules[name] = module
    spec.loader.exec_module(module)
    return module


catalog = load("catalog")
pantry_mod = load("pantry")
week = load("week")

D = date.fromisoformat


@pytest.fixture(scope="session")
def base_cat():
    return catalog.load(FIXTURE_DATA)


@pytest.fixture
def cat(base_cat):
    return copy.deepcopy(base_cat)


@pytest.fixture
def profile():
    return json.loads((FIXTURES / "profile.json").read_text())


def empty_pantry():
    return {"next_id": 1, "lots": [], "out": []}


def add_lot(pantry, item, amount, day="2026-12-06", **fields):
    return pantry_mod.new_lot(pantry, D(day), item=item, amount=amount, **fields)


def meal(day, which, **fields):
    return {"date": day, "meal": which, **fields}


def snack_day(day, kcal_heavy=False):
    """A breakfast and a lunch of plain items for one day (one serving, for the owner)."""
    return [meal(day, "breakfast", items=[{"item": "eggs", "amount": 2, "unit": "each"}], servings=1),
            meal(day, "lunch", items=[{"item": "greek-yogurt", "amount": 200, "unit": "g"}], servings=1)]


def plan(meals, start="2026-12-07", days=1, shop="2026-12-06", **extra):
    return {"start": start, "days": days, "shop": shop, "meals": meals, **extra}


def rules(res, kind="errors"):
    return [i["rule"] for i in res[kind]]


def texts(res, kind="errors"):
    return [week.issue_text(i) for i in res[kind]]


@pytest.fixture
def kitchen(tmp_path):
    folder = tmp_path / "kitchen"
    folder.mkdir()
    (folder / "profile.json").write_text((FIXTURES / "profile.json").read_text())
    return folder


@pytest.fixture
def run(kitchen, tmp_path):
    """Run kitchen.py as the owner would, with the fixture catalog and the temporary kitchen."""
    def go(*args, ok=True, code=None):
        env = {**os.environ, "FOND_KITCHEN": str(kitchen), "FOND_DATA": str(FIXTURE_DATA)}
        proc = subprocess.run([sys.executable, "-I", str(SCRIPTS / "kitchen.py"), *map(str, args)],
                              capture_output=True, text=True, env=env, cwd=tmp_path)
        expected = code if code is not None else (0 if ok else None)
        if expected is not None:
            assert proc.returncode == expected, proc.stdout + proc.stderr
        return proc
    return go
