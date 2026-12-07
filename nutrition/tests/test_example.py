"""The example week in examples/: it checks with no errors against the real data, and building it again gives
the files that are in the folder. After a change to the data or the code, rebuild it from nutrition/ with:

    FOND_KITCHEN=examples/kitchen python3 -I scripts/kitchen.py build examples/plans/2026-12-14
"""
import shutil

import pytest
from conftest import ROOT, catalog, pantry_mod, week

EXAMPLE = ROOT / "examples"
PLAN = EXAMPLE / "plans" / "2026-12-14"
pytestmark = pytest.mark.skipif(not (ROOT / "data" / "ingredients.json").exists() or not PLAN.exists(),
                                reason="no real data or no example yet")
OUTPUTS = ("check.txt", "grocery.md", "menu.md", "week.ics")


@pytest.fixture(scope="module")
def rebuilt(tmp_path_factory):
    folder = tmp_path_factory.mktemp("example") / "plans" / "2026-12-14"
    folder.mkdir(parents=True)
    shutil.copy(PLAN / "plan.json", folder / "plan.json")
    cat = catalog.load(ROOT / "data")
    kitchen = EXAMPLE / "kitchen"
    res = week.build(cat, pantry_mod.load_profile(kitchen), pantry_mod.load_pantry(kitchen), folder / "plan.json")
    return folder, res


def test_example_has_no_errors(rebuilt):
    _, res = rebuilt
    assert res["errors"] == []
    assert len(res["days"]) == 7


@pytest.mark.parametrize("name", OUTPUTS)
def test_example_files_are_up_to_date(rebuilt, name):
    folder, _ = rebuilt
    assert (folder / name).read_bytes() == (PLAN / name).read_bytes(), (
        f"examples/plans/2026-12-14/{name} is out of date; rebuild it (see this file's docstring)")
