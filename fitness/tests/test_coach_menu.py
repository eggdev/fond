"""Tests for the coach's tools: scripts/coach_menu.py (the menu, --show, --history, --transitions), and the
coach's instruction files prompts/coach.md and .claude/commands/coach.md.

Run with:  uv run --with pytest --with jsonschema pytest tests/

The menu must offer only exercises the profile allows, filter and sort as its help says, and never print a field
whose name ends in _source. The history reads sessions/<YYYY-MM-DD>-<name>/plan.json, newest first.
"""
import importlib.util
import json
import re
import shutil
import sys
from pathlib import Path

import pytest
from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS = ROOT / "scripts"
PLANS = ROOT / "examples" / "plans"
EXAMPLE_PROFILE = ROOT / "profile" / "equipment.example.json"
PLAN_SCHEMA = json.loads((ROOT / "schema" / "session_plan.schema.json").read_text())
sys.path.insert(0, str(SCRIPTS))


def load(name):
    spec = importlib.util.spec_from_file_location(name, SCRIPTS / f"{name}.py")
    module = importlib.util.module_from_spec(spec)
    sys.modules[name] = module
    spec.loader.exec_module(module)
    return module


sr = load("session_rules")
cm = load("coach_menu")


@pytest.fixture(scope="module")
def data():
    return sr.Data()


@pytest.fixture(scope="module")
def counts(data):
    return sr.load_profile(EXAMPLE_PROFILE, data)[0]


@pytest.fixture
def no_sessions(tmp_path):
    return tmp_path / "no-sessions"


def menu(capsys, *args, sessions=None):
    """Run the menu with the example profile and --json; return the rows."""
    argv = ["--profile", str(EXAMPLE_PROFILE), "--json", "--limit", "2000", *args]
    if sessions is not None:
        argv += ["--sessions", str(sessions)]
    assert cm.main(argv) == 0
    return json.loads(capsys.readouterr().out)


# ---------------------------------------------------------------- the menu

def test_menu_offers_only_available_exercises(data, counts, capsys):
    counts_as = sr.counts_as_rule(data.rules)
    rows = menu(capsys)
    ids = [r["id"] for r in rows]
    expected = {i for i, e in data.exercises.items() if sr.first_allowed_option(e, counts, counts_as)[0]}
    assert set(ids) == expected
    assert len(ids) == len(set(ids))


def test_menu_sort_order(data, capsys):
    """Animated first (done, then approximate), then confidence high to low, then use count, then id."""
    rows = menu(capsys, "--fits", "circuit")
    keys = [cm.sort_key(data.exercises[r["id"]]) for r in rows]
    assert keys == sorted(keys)
    statuses = [r["animation"] for r in rows]
    assert statuses.index("none") > statuses.index("done")


@pytest.mark.parametrize("args, test", [
    (["--fits", "flow"], lambda e: "flow" in e["fits"]),
    (["--region", "upper,core"], lambda e: e["region"] in ("upper", "core")),
    (["--area", "hamstrings"], lambda e: "hamstrings" in e["targets"]["primary"]),
    (["--area", "hamstrings", "--secondary"],
     lambda e: "hamstrings" in e["targets"]["primary"] + e["targets"]["secondary"]),
    (["--pattern", "hinge"], lambda e: "hinge" in e["patterns"]),
    (["--pattern", "hinge", "--main-pattern"], lambda e: e["patterns"][0] == "hinge"),
    (["--kind", "stretch"], lambda e: e["kind"] == "stretch"),
    (["--position", "supine"], lambda e: e["position"] == "supine"),
    (["--end-position", "standing"], lambda e: e["end_position"] == "standing"),
    (["--side-mode", "alternating"], lambda e: e["side_mode"] == "alternating"),
    (["--max-intensity", "1"], lambda e: e["intensity"] == 1),
    (["--max-skill", "1"], lambda e: e["skill"] == 1),
    (["--max-impact", "none"], lambda e: e["impact"] == "none"),
    (["--max-impact", "low"], lambda e: e["impact"] in ("none", "low")),
    (["--min-confidence", "high"], lambda e: e["confidence"] == "high"),
    (["--animated"], lambda e: e["animation"]["status"] in ("done", "approximate")),
    (["--no-equipment"], lambda e: e["equipment"] == []),
    (["--search", "lunge"], lambda e: "lunge" in " ".join([e["id"], e["name"]] + e["aliases"]).lower()),
])
def test_each_filter(args, test, data, capsys):
    rows = menu(capsys, *args)
    assert rows, f"{args} found nothing"
    assert all(test(data.exercises[r["id"]]) for r in rows), args


def test_filters_combine(data, capsys):
    rows = menu(capsys, "--fits", "cool_down", "--area", "hips", "--animated", "--max-skill", "1")
    for r in rows:
        e = data.exercises[r["id"]]
        assert "cool_down" in e["fits"] and "hips" in e["targets"]["primary"] and e["skill"] == 1
        assert e["animation"]["status"] != "none"


def test_uses_matches_the_items_that_count_as_it(data, counts, capsys):
    """A dumbbell also satisfies any_weight, so --uses dumbbell finds an any_weight exercise."""
    rows = menu(capsys, "--uses", "dumbbell")
    ids = {r["id"] for r in rows}
    any_weight_only = [i for i, e in data.exercises.items()
                       if e["equipment"] and all([n["item"] for n in o] == ["any_weight"] for o in e["equipment"])]
    assert any_weight_only and set(any_weight_only) <= ids
    both = {r["id"] for r in menu(capsys, "--uses", "dumbbell,band")}
    assert ids < both


def test_without_treats_an_item_as_not_owned(capsys):
    profile = json.loads(EXAMPLE_PROFILE.read_text())
    assert profile["items"].get("dumbbell", {}).get("count", 0) > 0
    every = {r["id"] for r in menu(capsys)}
    without = {r["id"] for r in menu(capsys, "--without", "dumbbell")}
    assert "dumbbell-curl" in every and "dumbbell-curl" not in without
    assert "squat" in without and without < every


def test_menu_line_holds_what_a_coach_needs(data, counts):
    counts_as = sr.counts_as_rule(data.rules)
    line = cm.menu_line(data.exercises["reverse-lunge"], counts, counts_as)
    parts = line.split(" | ")
    assert parts[0] == "reverse-lunge" and parts[1] == "Reverse Lunge"
    assert parts[2] == "lunge" and parts[4].startswith("fits:") and "ci" in parts[4]
    assert parts[6] == "either" and parts[7].startswith("reps ")
    assert len(parts) == len(cm.MENU_HEADER.split(" | "))


def test_menu_shows_fits(data, capsys):
    rows = menu(capsys, "--search", "goblet-squat")
    row = next(r for r in rows if r["id"] == "goblet-squat")
    assert row["fits"] == data.exercises["goblet-squat"]["fits"]


def test_equipment_column_shows_the_option_the_profile_satisfies(data, counts):
    """goblet-squat: [0] dumbbell, [1] kettlebell. With --uses kettlebell the line shows the kettlebell option and
    its equipment_option value, and says the description is written for option 0."""
    counts_as = sr.counts_as_rule(data.rules)
    e = data.exercises["goblet-squat"]
    assert cm.equipment_text(e, counts, counts_as) == ("dumbbell [equipment_option 0] or kettlebell "
                                                       "[equipment_option 1] (description written for: dumbbell)")
    text = cm.equipment_text(e, counts, counts_as, uses=["kettlebell"])
    assert text == "kettlebell [equipment_option 1] (description written for: dumbbell)"
    assert cm.equipment_text(data.exercises["squat"], counts, counts_as) == "-"


def test_equipment_option_not_first_is_explained(data, capsys):
    """The single-arm dumbbell row's usual way needs a bench; a profile without one gets option 1 and a NOTE."""
    e = data.exercises["single-arm-dumbbell-row"]
    assert [n["item"] for n in e["equipment"][0]] == ["dumbbell", "bench"] and len(e["equipment"]) > 1
    no_bench = {"dumbbell": 2}
    counts_as = sr.counts_as_rule(data.rules)
    assert "equipment_option 1" in cm.equipment_text(e, no_bench, counts_as)
    note = cm.equipment_note(e, cm.allowed_options(e, no_bench, counts_as))
    assert "does not allow" in note and "load_note" in note
    assert cm.equipment_note(data.exercises["squat"], []) is None


def test_unknown_word_is_refused(capsys):
    assert cm.main(["--profile", str(EXAMPLE_PROFILE), "--area", "hipz"]) == 2
    assert "not a known word" in capsys.readouterr().err


def test_limit_and_text_output(capsys):
    assert cm.main(["--profile", str(EXAMPLE_PROFILE), "--fits", "warm_up", "--limit", "3"]) == 0
    out = capsys.readouterr().out.splitlines()
    assert "showing 3" in out[0] and out[1] == cm.MENU_HEADER and len(out) == 5


# ---------------------------------------------------------------- --show

def test_show_prints_the_full_details(data, capsys):
    assert cm.main(["--profile", str(EXAMPLE_PROFILE), "--show", "reverse-lunge", "goblet-squat"]) == 0
    out = capsys.readouterr().out
    e = data.exercises["reverse-lunge"]
    assert e["description"] in out
    assert all(c in out for c in e["cues"])
    assert "side mode: either" in out and "per side" in out
    assert "rep_s 3" in out and "setup_s 0" in out
    assert "substitutes the profile allows:" in out
    assert "_source" not in out


def test_show_json_has_no_source_fields_and_correct_set_time(data, counts, capsys):
    assert cm.main(["--profile", str(EXAMPLE_PROFILE), "--show", "side-plank", "--json"]) == 0
    text = capsys.readouterr().out
    assert "_source" not in text
    [d] = json.loads(text)
    hold = next(m for m in d["dose_modes"] if m["mode"] == "hold")
    low, high = data.exercises["side-plank"]["typical"]["hold_s"]
    assert hold["set_seconds"] == [2 * low, 2 * high], "a one-sided hold counts both sides"
    assert d["allowed_sides"] == ["each"]


def test_show_unknown_id(capsys):
    assert cm.main(["--profile", str(EXAMPLE_PROFILE), "--show", "lunge-thing"]) == 1
    assert "no exercise with the id" in capsys.readouterr().err


def test_strip_source():
    value = {"a": 1, "text_source": "x", "b": [{"c_source": 2, "d": 3}]}
    assert cm.strip_source(value) == {"a": 1, "b": [{"d": 3}]}


def test_transitions_lists_only_natural_changes(data, capsys):
    assert cm.main(["--profile", str(EXAMPLE_PROFILE), "--transitions"]) == 0
    lines = capsys.readouterr().out.splitlines()[1:]
    assert len(lines) == len(data.transitions)
    standing = next(line for line in lines if line.startswith("standing:"))
    assert "plank 2" in standing and "supine" not in standing


# ---------------------------------------------------------------- history

def make_session(root: Path, name: str, example: str, finished: bool = True) -> Path:
    """A session folder; a finished one also holds session.json, as the converter writes it."""
    folder = root / name
    folder.mkdir(parents=True)
    shutil.copy(PLANS / "pass" / f"{example}.json", folder / "plan.json")
    if finished:
        (folder / "session.json").write_text("{}")
    return folder


def test_history_newest_first(tmp_path, capsys):
    make_session(tmp_path, "2026-11-01-flow", "mat-flow-30min")
    make_session(tmp_path, "2026-11-03-circuits", "dumbbell-circuits-40min")
    (tmp_path / "2026-11-04-empty").mkdir()                     # no plan.json: not a session
    make_session(tmp_path, "notes", "hip-mobility-25min")          # not a session folder name
    result = menu(capsys, "--history", "5", sessions=tmp_path)
    rows = result["sessions"]
    assert [r["date"] for r in rows] == ["2026-11-03", "2026-11-01"]
    first = rows[0]
    assert [b["kind"] for b in first["blocks"]] == ["warm_up", "circuit", "circuit", "cool_down"]
    assert "goblet-squat" in first["blocks"][1]["exercise_ids"]
    assert first["ok"] is True and first["total_s"] > 0
    assert set(first["main_working_s_by_region"]) <= {"upper", "lower", "core"}
    assert first["main_working_s_by_pattern"]
    assert len(menu(capsys, "--history", "1", sessions=tmp_path)["sessions"]) == 1


def test_history_text(tmp_path, capsys):
    make_session(tmp_path, "2026-11-03-circuits", "dumbbell-circuits-40min")
    assert cm.main(["--profile", str(EXAMPLE_PROFILE), "--history", "--sessions", str(tmp_path)]) == 0
    out = capsys.readouterr().out
    assert out.startswith("2026-11-03  Two dumbbell circuits")
    assert "main part working time by region:" in out and "by main pattern:" in out


def test_history_when_empty(no_sessions, capsys):
    assert cm.main(["--profile", str(EXAMPLE_PROFILE), "--history", "--sessions", str(no_sessions)]) == 0
    assert "no finished sessions yet" in capsys.readouterr().out


def test_history_reports_a_broken_plan(tmp_path, capsys):
    folder = tmp_path / "2026-11-05-broken"
    folder.mkdir()
    (folder / "plan.json").write_text("{ not json")
    (folder / "session.json").write_text("{}")
    rows = menu(capsys, "--history", sessions=tmp_path)["sessions"]
    assert "cannot read the plan" in rows[0]["error"]


def test_not_used_in_last(tmp_path, capsys):
    make_session(tmp_path, "2026-11-01-flow", "mat-flow-30min")
    make_session(tmp_path, "2026-11-03-circuits", "dumbbell-circuits-40min")
    all_ids = {r["id"] for r in menu(capsys, sessions=tmp_path)}
    last_one = {r["id"] for r in menu(capsys, "--not-used-in-last", "1", sessions=tmp_path)}
    last_two = {r["id"] for r in menu(capsys, "--not-used-in-last", "2", sessions=tmp_path)}
    circuits = json.loads((PLANS / "pass" / "dumbbell-circuits-40min.json").read_text())
    used = {i["exercise_id"] for b in circuits["blocks"] for i in b["items"]}
    assert "goblet-squat" in all_ids and not used & last_one
    assert last_two < last_one < all_ids


def test_not_used_in_last_also_drops_close_relatives(data, tmp_path, capsys):
    """russian-kettlebell-swing must not pass after kettlebell-swing: a used exercise's related ids are left out."""
    folder = tmp_path / "2026-11-10-swings"
    folder.mkdir()
    plan = json.loads((PLANS / "pass" / "strength-and-conditioning-45min.json").read_text())
    (folder / "plan.json").write_text(json.dumps(plan))
    (folder / "session.json").write_text("{}")
    related = set(data.exercises["kettlebell-swing"]["related"])
    assert "russian-kettlebell-swing" in related or "kettlebell-swing" in data.exercises["russian-kettlebell-swing"]["related"]
    left = {r["id"] for r in menu(capsys, "--not-used-in-last", "1", sessions=tmp_path)}
    assert "kettlebell-swing" not in left and "russian-kettlebell-swing" not in left


def test_unfinished_sessions_do_not_count(tmp_path, capsys):
    """A folder with a plan but no session.json (a run still fixing it, or one that failed) never counts."""
    make_session(tmp_path, "2026-11-01-flow", "mat-flow-30min")
    make_session(tmp_path, "2026-11-03-circuits", "dumbbell-circuits-40min", finished=False)
    result = menu(capsys, "--history", sessions=tmp_path)
    assert [r["date"] for r in result["sessions"]] == ["2026-11-01"]
    assert result["not_finished"] == [str(tmp_path / "2026-11-03-circuits")]
    left = {r["id"] for r in menu(capsys, "--not-used-in-last", "1", sessions=tmp_path)}
    assert "dumbbell-hammer-curl" in left, "the unfinished circuits plan does not hide its exercises"
    assert cm.main(["--profile", str(EXAMPLE_PROFILE), "--history", "--sessions", str(tmp_path)]) == 0
    assert "not finished, not counted" in capsys.readouterr().out


# ---------------------------------------------------------------- the instruction files

def test_coach_prompt_names_real_tools_and_ids(data):
    text = (ROOT / "prompts" / "coach.md").read_text()
    for script in re.findall(r"scripts/([a-z_]+\.py)", text):
        assert (SCRIPTS / script).exists(), script
    for eid in re.findall(r'"exercise_id": "([a-z0-9-]+)"', text):
        assert eid in data.exercises, eid
    for option in re.findall(r"`(--[a-z-]+)", text):
        if option in ("--history", "--show", "--words", "--transitions", "--name", "--out", "--html"):
            continue
        assert option in cm.build_parser().format_help(), option


def test_coach_prompt_example_plan_follows_the_schema():
    text = (ROOT / "prompts" / "coach.md").read_text()
    block = re.search(r"```json\n(.*?)```", text, re.S).group(1)
    plan = json.loads(block)
    assert not list(Draft202012Validator(PLAN_SCHEMA).iter_errors(plan))


def test_slash_command_points_to_the_prompt():
    # The command lives at the repository root, one folder above fitness/.
    text = (ROOT.parent / ".claude" / "commands" / "coach.md").read_text()
    assert "fitness/prompts/coach.md" in text and "$ARGUMENTS" in text


def test_coach_trials_pass_with_the_owners_profile(data):
    """examples/coach-trials/ holds sessions made by following prompts/coach.md for the owner's profile. They must
    keep passing the checker, and each has its built page."""
    owner = ROOT / "profile" / "equipment.json"
    if not owner.exists():
        pytest.skip("no owner profile")
    counts = sr.load_profile(owner, data)[0]
    vs = sys.modules.get("validate_session") or load("validate_session")
    folders = sorted((ROOT / "examples" / "coach-trials").glob("*/plan.json"))
    assert folders
    for plan_path in folders:
        result = vs.check_plan(json.loads(plan_path.read_text()), data, counts)
        assert result["ok"], (plan_path, result["errors"])
        assert (plan_path.parent / "session.html").exists()


def test_sessions_folder_holds_no_shared_draft():
    assert not list((ROOT / "sessions").glob("*.json")) if (ROOT / "sessions").exists() else True


def test_history_shows_a_ride(tmp_path, capsys):
    """A ride block counts as bike-erg work: its areas, its pattern and its exercise id; the history also shows its
    length and its style."""
    make_session(tmp_path, "2026-11-12-ride", "ride-and-kettlebells-45min")
    owner = ROOT / "profile" / "equipment.json"
    profile = owner if owner.exists() else EXAMPLE_PROFILE
    argv = ["--profile", str(profile), "--sessions", str(tmp_path), "--history"]
    assert cm.main(argv + ["--json"]) == 0
    [row] = json.loads(capsys.readouterr().out)["sessions"]
    ride = row["blocks"][0]
    assert ride["kind"] == "ride" and ride["exercise_ids"] == ["bike-erg"]
    assert ride["seconds"] == 1190 and ride["style"] == "intervals" and ride["hard_s"] == 360
    if profile == owner:
        assert row["main_working_s_by_pattern"]["machine_cardio"] == 1190
        assert row["main_working_s_by_region"]["lower"] > 1190
    assert cm.main(argv) == 0
    out = capsys.readouterr().out
    assert '  ride "Peloton: 20 minute intervals": bike-erg | ride 19:50, intervals, hard or all out 6:00' in out


def test_not_used_in_last_counts_a_ride_as_bike_erg(data, tmp_path):
    make_session(tmp_path, "2026-11-12-ride", "peloton-ride-30min")
    used = cm.used_ids(tmp_path, 1, data)
    assert {"bike-erg", "bike"} <= used, "the ride's exercise and its close relatives"
