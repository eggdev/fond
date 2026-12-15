"""Comprehensive tests for Fond Blueprint v1 engine, HTTP server, and launchd templates."""
from __future__ import annotations

import json
import os
import plistlib
import shutil
import sys
import threading
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

import pytest

SCRIPTS_DIR = Path(__file__).resolve().parent.parent / "scripts"
REPO_ROOT = Path(__file__).resolve().parent.parent.parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

import blueprint as bp  # noqa: E402
import server as bp_server  # noqa: E402


# ---------------------------------------------------------------- fixtures


@pytest.fixture()
def isolated_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> dict[str, Path]:
    """Isolate FOND_BLUEPRINT_DATA, FOND_KITCHEN, and FOND_FITNESS_STATE inside tmp_path."""
    bp_dir = tmp_path / "blueprint_data"
    kitchen_dir = tmp_path / "kitchen"
    fitness_dir = tmp_path / "fitness_state"
    bp_dir.mkdir(parents=True)
    kitchen_dir.mkdir(parents=True)
    fitness_dir.mkdir(parents=True)

    # Copy real household profile.json into isolated kitchen
    src_profile = REPO_ROOT / "nutrition" / "kitchen" / "profile.json"
    shutil.copy2(src_profile, kitchen_dir / "profile.json")
    (kitchen_dir / "pantry.json").write_text(
        json.dumps({"next_id": 1, "lots": [], "out": []}, indent=2) + "\n",
        encoding="utf-8",
    )

    # Copy blueprint.json into isolated blueprint data dir
    src_cfg = REPO_ROOT / "blueprint" / "data" / "blueprint.json"
    shutil.copy2(src_cfg, bp_dir / "blueprint.json")

    monkeypatch.setenv("FOND_BLUEPRINT_DATA", str(bp_dir))
    monkeypatch.setenv("FOND_KITCHEN", str(kitchen_dir))
    monkeypatch.setenv("FOND_FITNESS_STATE", str(fitness_dir))
    monkeypatch.setenv("FOND_BLUEPRINT_QUIET", "1")

    return {
        "root": tmp_path,
        "blueprint": bp_dir,
        "kitchen": kitchen_dir,
        "fitness": fitness_dir,
    }


@pytest.fixture()
def live_server(isolated_env: dict[str, Path]):
    """Run BlueprintHTTPServer on an ephemeral localhost port in a daemon thread."""
    httpd = bp_server.create_server("127.0.0.1", 0, data_dir=isolated_env["blueprint"])
    port = httpd.server_address[1]
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    base_url = f"http://127.0.0.1:{port}"
    try:
        yield base_url, isolated_env
    finally:
        httpd.shutdown()
        httpd.server_close()
        thread.join(timeout=3)


def _http_request(
    url: str,
    method: str = "GET",
    body: dict[str, Any] | None = None,
    extra_headers: dict[str, str] | None = None,
) -> tuple[int, dict[str, str], bytes]:
    data = json.dumps(body).encode("utf-8") if body is not None else None
    headers = {"Accept": "application/json"}
    if data is not None:
        headers["Content-Type"] = "application/json"
    if extra_headers:
        headers.update(extra_headers)
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            return resp.status, dict(resp.headers.items()), resp.read()
    except urllib.error.HTTPError as err:
        return err.code, dict(err.headers.items()), err.read()


def _http_json(
    url: str,
    method: str = "GET",
    body: dict[str, Any] | None = None,
    extra_headers: dict[str, str] | None = None,
) -> tuple[int, Any]:
    status, _, raw = _http_request(url, method=method, body=body, extra_headers=extra_headers)
    return status, json.loads(raw.decode("utf-8"))


# ---------------------------------------------------------------- check-ins & weight trend


def test_checkin_partial_merge_and_five_pillar_score(isolated_env: dict[str, Path]):
    ddir = isolated_env["blueprint"]
    day = "2026-12-15"

    # Empty day starts at 0/5
    s0 = bp.blueprint_summary(ddir, today=day)
    assert s0["today_score"]["score"] == 0
    assert s0["today_score"]["completed"] == 0
    assert s0["today_score"]["total"] == 5

    # Log weight + sleep first
    e1 = bp.log_checkin(ddir, day=day, weight_lb=186.4, sleep_hours=7.5)
    assert e1["weight_lb"] == 186.4
    assert e1["sleep_hours"] == 7.5

    # Tap creatine + steps separately — must NOT wipe weight or sleep!
    e2 = bp.log_checkin(ddir, day=day, creatine=True, steps=9200)
    assert e2["weight_lb"] == 186.4
    assert e2["sleep_hours"] == 7.5
    assert e2["creatine"] is True
    assert e2["steps"] == 9200

    # Complete remaining pillars (calories, protein, workout)
    bp.log_checkin(
        ddir,
        day=day,
        calories_on_target=True,
        protein_on_target=True,
        workout_done=True,
        notes="Felt strong on Lower A",
    )

    entries = bp.read_checkins(ddir)
    assert len(entries) == 1
    assert entries[0]["weight_lb"] == 186.4
    assert entries[0]["notes"] == "Felt strong on Lower A"

    s1 = bp.blueprint_summary(ddir, today=day)
    assert s1["today_score"]["score"] == 5
    assert s1["today_score"]["pct"] == 100
    assert all(p["done"] for p in s1["today_score"]["pillars"])


def test_weight_trend_states(isolated_env: dict[str, Path]):
    cfg = bp.load_config(isolated_env["blueprint"])

    # 1. Collecting (< 2 entries or < 5 day span)
    t_collect = bp.weight_trend(
        [{"date": "2026-12-14", "weight_lb": 185.0}, {"date": "2026-12-16", "weight_lb": 184.5}],
        cfg,
        today="2026-12-16",
    )
    assert t_collect["status"] == "collecting"

    # 2. On track (~0.75% loss/wk: 185.0 -> 183.6)
    on_track_rows = [
        {"date": f"2026-12-{d:02d}", "weight_lb": 185.0} for d in range(1, 8)
    ] + [
        {"date": f"2026-12-{d:02d}", "weight_lb": 183.6} for d in range(8, 15)
    ]
    t_ok = bp.weight_trend(on_track_rows, cfg, today="2026-12-14")
    assert t_ok["status"] == "on_track"
    assert t_ok["avg_7d_lb"] == 183.6
    assert t_ok["prev_7d_lb"] == 185.0
    assert t_ok["weekly_delta_lb"] == -1.4
    assert "sweet spot" in t_ok["advice"]

    # 3. Stalled (< 0.25% loss/wk: 185.0 -> 184.8)
    stalled_rows = [
        {"date": f"2026-12-{d:02d}", "weight_lb": 185.0} for d in range(1, 8)
    ] + [
        {"date": f"2026-12-{d:02d}", "weight_lb": 184.8} for d in range(8, 15)
    ]
    t_stall = bp.weight_trend(stalled_rows, cfg, today="2026-12-14")
    assert t_stall["status"] == "stalled"
    assert "trimming 100-150 kcal" in t_stall["advice"]

    # 4. Too fast (> 1.2% loss/wk: 185.0 -> 182.0 = -1.62%)
    fast_rows = [
        {"date": f"2026-12-{d:02d}", "weight_lb": 185.0} for d in range(1, 8)
    ] + [
        {"date": f"2026-12-{d:02d}", "weight_lb": 182.0} for d in range(8, 15)
    ]
    t_fast = bp.weight_trend(fast_rows, cfg, today="2026-12-14")
    assert t_fast["status"] == "too_fast"
    assert "bump calories +150 kcal" in t_fast["advice"]


# ---------------------------------------------------------------- weekly ballot & voting


def test_next_week_start_rules(isolated_env: dict[str, Path]):
    ddir = isolated_env["blueprint"]
    # 2026-12-14 is Monday; no ballot exists yet -> returns same Monday
    assert bp.next_week_start("2026-12-14", data_dir=ddir) == "2026-12-14"
    # 2026-12-17 is Thursday -> returns next Monday 2026-12-21
    assert bp.next_week_start("2026-12-17", data_dir=ddir) == "2026-12-21"
    # 2026-12-20 is Sunday -> returns next Monday 2026-12-21
    assert bp.next_week_start("2026-12-20", data_dir=ddir) == "2026-12-21"


def test_draft_ballot_is_valid_zero_errors(isolated_env: dict[str, Path]):
    ddir = isolated_env["blueprint"]
    start = "2026-12-21"
    ballot = bp.draft_ballot(start, data_dir=ddir)

    assert ballot["start"] == start
    assert ballot["end"] == "2026-12-27"
    assert ballot["shop"] == "2026-12-20"
    assert ballot["status"] == "draft"
    assert len(ballot["days"]) == 7
    assert ballot["errors"] == []

    # Two-person household weekly macros present
    assert "brendan" in ballot["weekly"]["members"]
    assert "partner" in ballot["weekly"]["members"]
    assert ballot["weekly"]["members"]["brendan"]["avg_protein"] >= 160
    assert ballot["weekly"]["flex_used"] == 1
    assert ballot["weekly"]["flex_allowed"] == 2

    # Verify autopilot breakfasts, flex dinner, leftover lunches, workout badges, alternatives
    breakfasts = [m for d in ballot["days"] for m in d["meals"] if m["meal"] == "breakfast"]
    assert len(breakfasts) == 7
    assert all(b["autopilot"] is True for b in breakfasts)

    lunches = [m for d in ballot["days"] for m in d["meals"] if m["meal"] == "lunch"]
    assert any(l["kind"] == "leftovers" for l in lunches)
    assert any(l["kind"] == "recipe" and l["autopilot"] for l in lunches)

    dinners = [m for d in ballot["days"] for m in d["meals"] if m["meal"] == "dinner"]
    flex_dinners = [d for d in dinners if d["kind"] == "out" and d["flex"]]
    assert len(flex_dinners) == 1

    # Every meal slot has up to 6 ranked alternatives
    for d in ballot["days"]:
        assert d["workout"]["day_id"] is not None
        assert "brendan" in d["totals"]
        assert "partner" in d["totals"]
        for m in d["meals"]:
            assert len(m["alternatives"]) >= 1
            assert len(m["alternatives"]) <= 6

    # Non-flex days should have zero calorie/protein warnings!
    macro_warnings = [w for w in ballot["warnings"] if w["rule"] in ("calories", "protein", "variety", "flex")]
    assert macro_warnings == []


def test_vote_ballot_all_actions_preserve_validity(isolated_env: dict[str, Path]):
    ddir = isolated_env["blueprint"]
    start = "2026-12-21"
    ballot = bp.draft_ballot(start, data_dir=ddir)

    # Find a dinner that feeds next-day leftover lunch (Mon 2026-12-21 dinner -> Tue lunch)
    tue_lunch = next(m for m in ballot["days"][1]["meals"] if m["meal"] == "lunch")
    assert tue_lunch["kind"] == "leftovers"
    assert tue_lunch["leftovers"] == "2026-12-21 dinner"

    # 1. Keep vote
    b1 = bp.vote_ballot(start, "2026-12-21", "dinner", "brendan", "keep", data_dir=ddir)
    mon_din = next(m for m in b1["days"][0]["meals"] if m["meal"] == "dinner")
    assert mon_din["votes"]["brendan"] == "keep"
    assert mon_din["votes"]["partner"] is None
    assert b1["errors"] == []

    # 2. Swap Monday dinner to smash-burger-bowls (keeps 4 days) — must keep Tue leftover lunch valid!
    b2 = bp.vote_ballot(
        start,
        "2026-12-21",
        "dinner",
        "partner",
        "swap",
        recipe_id="smash-burger-bowls",
        data_dir=ddir,
    )
    assert b2["errors"] == []
    mon_din2 = next(m for m in b2["days"][0]["meals"] if m["meal"] == "dinner")
    assert mon_din2["recipe"] == "smash-burger-bowls"
    assert mon_din2["votes"]["partner"] == "keep"
    assert mon_din2["votes"]["brendan"] is None  # reset so partner reviews swap
    assert mon_din2["cook"] > mon_din2["servings"]  # still cooking extra for Tue lunch!

    # 3. Flex Monday dinner — must auto-convert Tue leftover lunch to autopilot lunch with 0 errors!
    b3 = bp.vote_ballot(
        start,
        "2026-12-21",
        "dinner",
        "brendan",
        "flex",
        out_text="Sushi date night",
        data_dir=ddir,
    )
    assert b3["errors"] == []
    mon_din3 = next(m for m in b3["days"][0]["meals"] if m["meal"] == "dinner")
    assert mon_din3["kind"] == "out"
    assert mon_din3["out"] == "Sushi date night"
    assert mon_din3["votes"]["brendan"] == "flex"
    tue_lunch3 = next(m for m in b3["days"][1]["meals"] if m["meal"] == "lunch")
    assert tue_lunch3["kind"] == "recipe"
    assert tue_lunch3["autopilot"] is True

    # 4. Leftovers vote (auto-pick earlier dinner on Wednesday lunch from Tuesday dinner!)
    b4 = bp.vote_ballot(
        start,
        "2026-12-23",
        "lunch",
        "partner",
        "leftovers",
        leftovers_ref=True,
        data_dir=ddir,
    )
    assert b4["errors"] == []
    wed_lunch4 = next(m for m in b4["days"][2]["meals"] if m["meal"] == "lunch")
    assert wed_lunch4["kind"] == "leftovers"
    assert wed_lunch4["leftovers"] == "2026-12-22 dinner"

    # 5. Portion update on Tuesday dinner — must keep cook >= servings + leftover servings!
    b5 = bp.vote_ballot(
        start,
        "2026-12-22",
        "dinner",
        "brendan",
        "portion",
        portions={"brendan": 1.5, "partner": 0.9},
        data_dir=ddir,
    )
    assert b5["errors"] == []
    tue_din5 = next(m for m in b5["days"][1]["meals"] if m["meal"] == "dinner")
    assert tue_din5["servings"] == 2.4
    assert tue_din5["portion"] == 1.5
    assert tue_din5["cook"] >= 2.4 + wed_lunch4["servings"] - 1e-6


def test_cravings_search_and_apply(isolated_env: dict[str, Path]):
    ddir = isolated_env["blueprint"]
    start = "2026-12-21"
    bp.draft_ballot(start, data_dir=ddir)

    assert any(r["id"] == "smash-burger-bowls" for r in bp.search_cravings("burger"))
    assert any(r["id"] == "lean-beef-wholemeal-wraps" for r in bp.search_cravings("wrap"))
    pasta_ids = {r["id"] for r in bp.search_cravings("pasta")}
    assert "creamy-tuscan-chicken-pasta" in pasta_ids
    assert "garlic-butter-shrimp-pasta" in pasta_ids
    taco_ids = {r["id"] for r in bp.search_cravings("taco")}
    assert "shrimp-tacos-lime-slaw" in taco_ids
    assert "spicy-chicken-quesadillas" in taco_ids
    steak_ids = {r["id"] for r in bp.search_cravings("steak")}
    assert "steak-chimichurri-loaded-potatoes" in steak_ids
    assert "sirloin-potatoes-asparagus" in steak_ids
    assert any(r["id"] == "chocolate-peanut-butter-protein-bowl" for r in bp.search_cravings("chocolate"))

    # Add craving and immediately swap into Thursday dinner
    res = bp.add_craving(
        start=start,
        member="partner",
        text="creamy pasta",
        date_str="2026-12-24",
        meal="dinner",
        apply_recipe_id="creamy-tuscan-chicken-pasta",
        data_dir=ddir,
    )
    assert res["craving"]["applied_to"]["recipe"] == "creamy-tuscan-chicken-pasta"
    thu_din = next(m for m in res["ballot"]["days"][3]["meals"] if m["meal"] == "dinner")
    assert thu_din["recipe"] == "creamy-tuscan-chicken-pasta"
    assert res["ballot"]["errors"] == []


def test_finalize_ballot_writes_plan_and_combined_ics(isolated_env: dict[str, Path]):
    ddir = isolated_env["blueprint"]
    start = "2026-12-21"
    bp.draft_ballot(start, data_dir=ddir)

    result = bp.finalize_ballot(start, data_dir=ddir)
    assert result["status"] == "finalized"
    assert result["grocery_count"] > 0

    for key in ("plan", "check", "grocery", "menu", "week_ics", "calendar_ics"):
        p = Path(result["files"][key])
        assert p.is_file(), f"Missing finalized file: {key}"
        assert p.stat().st_size > 0

    # Ensure real nutrition/plans/ was NOT polluted during isolated test!
    assert str(isolated_env["root"]) in result["plan_dir"]

    # Combined calendar.ics has BOTH meals/grocery AND lifting + Zone 2 workouts with player URLs
    cal_text = Path(result["files"]["calendar_ics"]).read_text(encoding="utf-8")
    assert "BEGIN:VCALENDAR" in cal_text
    assert "Grocery shopping" in cal_text
    assert "Cook dinner:" in cal_text
    assert "Lift: Upper A" in cal_text
    assert "Lift: Lower A" in cal_text
    assert "Lift: Upper B" in cal_text
    assert "Lift: Lower B" in cal_text
    assert "Optional Zone 2:" in cal_text
    assert "/player/upper-a.html" in cal_text
    assert "?mode=peloton" in cal_text


def test_cli_and_install_schedule(isolated_env: dict[str, Path], tmp_path: Path, capsys: pytest.CaptureFixture[str]):
    assert bp.main(["checkin", "--weight", "184.2", "--steps", "8800", "--sleep", "7.8", "--creatine", "--json"]) == 0
    out = json.loads(capsys.readouterr().out)
    assert out["weight_lb"] == 184.2
    assert out["creatine"] is True

    assert bp.main(["status", "--json"]) == 0
    status_data = json.loads(capsys.readouterr().out)
    assert status_data["today_checkin"]["steps"] == 8800

    assert bp.main(["draft", "--start", "2026-12-28", "--json"]) == 0
    draft_data = json.loads(capsys.readouterr().out)
    assert draft_data["start"] == "2026-12-28"
    assert draft_data["errors"] == []

    assert bp.main(["finalize", "2026-12-28", "--json"]) == 0
    fin_data = json.loads(capsys.readouterr().out)
    assert fin_data["status"] == "finalized"

    plist_out = tmp_path / "launch_agents"
    assert bp.main(["install-schedule", "--port", "8877", "--out-dir", str(plist_out)]) == 0
    capsys.readouterr()

    srv_plist = plistlib.loads((plist_out / "com.clyde.fond-blueprint-server.plist").read_bytes())
    assert srv_plist["Label"] == "com.clyde.fond-blueprint-server"
    assert "8877" in srv_plist["ProgramArguments"]
    assert srv_plist["KeepAlive"] is True

    draft_plist = plistlib.loads((plist_out / "com.clyde.fond-weekly-draft.plist").read_bytes())
    assert draft_plist["Label"] == "com.clyde.fond-weekly-draft"
    assert draft_plist["StartCalendarInterval"] == {"Weekday": 4, "Hour": 17, "Minute": 0}


# ---------------------------------------------------------------- live HTTP server round-trips


def test_http_server_full_roundtrip(live_server):
    base_url, env = live_server

    # 1. CORS preflight & health
    code, headers, _ = _http_request(f"{base_url}/api/health", method="OPTIONS")
    assert code == 204
    assert headers.get("Access-Control-Allow-Origin") == "*"

    code, health = _http_json(f"{base_url}/api/health")
    assert code == 200
    assert health["ok"] is True

    # 2. Blueprint summary + check-in
    code, bp_before = _http_json(f"{base_url}/api/blueprint?date=2026-12-15")
    assert code == 200
    assert bp_before["today"] == "2026-12-15"
    assert bp_before["today_score"]["score"] == 0

    code, ci_res = _http_json(
        f"{base_url}/api/checkins",
        method="POST",
        body={
            "date": "2026-12-15",
            "weight_lb": 185.2,
            "steps": 10200,
            "sleep_hours": 8.0,
            "creatine": True,
            "workout_done": True,
            "calories_on_target": True,
            "protein_on_target": True,
        },
    )
    assert code == 200
    assert ci_res["checkin"]["weight_lb"] == 185.2
    assert ci_res["blueprint"]["today_score"]["score"] == 5

    # 3. Program + lifts + player HTML cache invalidation on lifts.jsonl change
    code, prog = _http_json(f"{base_url}/api/program")
    assert code == 200
    assert len(prog["days"]) == 7
    assert prog["days"][0]["day_id"] == "upper-a"

    code, hdrs, html_before = _http_request(f"{base_url}/player/upper-a.html")
    assert code == 200
    assert "text/html" in hdrs.get("Content-Type", "")
    assert b"two 25 lb dumbbells" in html_before

    # Log hitting ceiling reps (4x10 @ 25 lb) -> recommended weight bumps to 30 lb!
    time.sleep(0.05)  # ensure distinct filesystem mtime
    code, lift_res = _http_json(
        f"{base_url}/api/lifts",
        method="POST",
        body={
            "exercise_id": "dumbbell-floor-press",
            "weight_lb": 25,
            "reps": "10,10,10,10",
            "date": "2026-12-15",
        },
    )
    assert code == 200
    assert lift_res["progression"]["status"] == "ready_to_increase"
    assert lift_res["progression"]["recommended_weight_lb"] == 30

    # Ensure lifts.jsonl mtime is strictly newer than cached HTML for reliable invalidation
    lifts_file = env["fitness"] / "lifts.jsonl"
    cached_html = env["blueprint"] / "cache" / "player" / "brendan__shred-upper-lower-4day" / "upper-a.html"
    future_t = max(time.time(), cached_html.stat().st_mtime) + 2.0
    os.utime(lifts_file, (future_t, future_t))

    code, _, html_after = _http_request(f"{base_url}/player/upper-a.html")
    assert code == 200
    assert b"two 30 lb dumbbells" in html_after

    # Peloton mode query param
    code, _, peloton_html = _http_request(f"{base_url}/player/zone2-a.html?mode=peloton")
    assert code == 200
    assert b'class="peloton-mode"' in peloton_html

    # 4. Ballot auto-draft, vote, craving, grocery-check, finalize
    code, ballot = _http_json(f"{base_url}/api/ballot?start=2026-12-21")
    assert code == 200
    assert ballot["start"] == "2026-12-21"
    assert ballot["errors"] == []

    code, voted = _http_json(
        f"{base_url}/api/ballot/2026-12-21/vote",
        method="POST",
        body={
            "date": "2026-12-21",
            "meal": "dinner",
            "member": "brendan",
            "action": "keep",
        },
    )
    assert code == 200
    mon_din = next(m for m in voted["days"][0]["meals"] if m["meal"] == "dinner")
    assert mon_din["votes"]["brendan"] == "keep"

    code, crv = _http_json(
        f"{base_url}/api/ballot/2026-12-21/craving",
        method="POST",
        body={
            "member": "partner",
            "text": "smash burger",
            "date": "2026-12-22",
            "meal": "dinner",
            "apply_recipe_id": "smash-burger-bowls",
        },
    )
    assert code == 200
    assert any(m["id"] == "smash-burger-bowls" for m in crv["matches"])
    tue_din = next(m for m in crv["ballot"]["days"][1]["meals"] if m["meal"] == "dinner")
    assert tue_din["recipe"] == "smash-burger-bowls"

    first_grocery = ballot["grocery_preview"][0]["item"]
    code, gcheck = _http_json(
        f"{base_url}/api/ballot/2026-12-21/grocery-check",
        method="POST",
        body={"item": first_grocery, "checked": True},
    )
    assert code == 200
    assert gcheck["checked"] is True
    matched_g = next(g for g in gcheck["grocery_preview"] if g["item"] == first_grocery)
    assert matched_g["checked"] is True

    # Re-fetch ballot and confirm grocery checkbox persisted
    code, ballot_reloaded = _http_json(f"{base_url}/api/ballot?start=2026-12-21")
    assert code == 200
    assert next(g for g in ballot_reloaded["grocery_preview"] if g["item"] == first_grocery)["checked"] is True

    # Calendar works even BEFORE finalize
    code, cal_hdrs, cal_draft = _http_request(f"{base_url}/calendar.ics")
    assert code == 200
    assert "text/calendar" in cal_hdrs.get("Content-Type", "")
    assert b"BEGIN:VCALENDAR" in cal_draft
    assert b"Lift: Upper A" in cal_draft

    # Finalize ballot via HTTP
    code, fin = _http_json(f"{base_url}/api/ballot/2026-12-21/finalize", method="POST", body={})
    assert code == 200
    assert fin["status"] == "finalized"

    # Calendar serves finalized combined ICS
    code, _, cal_final = _http_request(f"{base_url}/calendar.ics")
    assert code == 200
    assert b"Smash burger bowls" in cal_final
    assert b"Lift: Lower B" in cal_final
    assert b"\r\n" in cal_final

    # 5. Recipes endpoint
    code, rec_res = _http_json(f"{base_url}/api/recipes?q=burger")
    assert code == 200
    assert rec_res["count"] >= 1
    assert rec_res["recipes"][0]["id"] == "smash-burger-bowls"

    # 6. Pantry GET + L1 intake preview & apply
    code, pantry_before = _http_json(f"{base_url}/api/pantry")
    assert code == 200
    assert pantry_before["summary"]["total"] == 0

    code, preview = _http_json(
        f"{base_url}/api/pantry/intake",
        method="POST",
        body={"text": "chicken breast 2 lb, greek yogurt 32 oz, spinach 5 oz", "apply": False},
    )
    assert code == 200
    assert preview["applied"] is False
    assert preview["resolved_count"] == 3
    assert preview["pantry"]["summary"]["total"] == 0

    code, applied = _http_json(
        f"{base_url}/api/pantry/intake",
        method="POST",
        body={"text": "chicken breast 2 lb, greek yogurt 32 oz, spinach 5 oz", "apply": True},
    )
    assert code == 200
    assert applied["applied"] is True
    assert applied["pantry"]["summary"]["total"] == 3

    # 7. Static files & path traversal protection
    code, _, idx_bytes = _http_request(f"{base_url}/")
    assert code == 200
    assert b"<!DOCTYPE html>" in idx_bytes or b"<html" in idx_bytes

    code, _, _ = _http_request(f"{base_url}/../scripts/server.py")
    assert code in (403, 404)


# ---------------------------------------------------------------- first-class profiles


def test_legacy_wife_ballot_reconciles_cleanly(isolated_env: dict[str, Path]):
    ddir = isolated_env["blueprint"]
    start = "2026-12-21"
    ballot = bp.draft_ballot(start, data_dir=ddir)

    # Simulate an older saved ballot with legacy "wife" keys in votes, portions, and members
    ballot["members"] = [
        {"id": "brendan", "name": "Brendan", "role": "owner", "portion": 1.25},
        {"id": "wife", "name": "Wife", "role": "partner", "portion": 0.85},
    ]
    for day in ballot["days"]:
        for slot in day["meals"]:
            slot["votes"] = {"brendan": "keep", "wife": "keep"}
            if isinstance(slot.get("portions"), dict):
                slot["portions"] = {"brendan": slot["portions"]["brendan"], "wife": slot["portions"]["partner"]}
    bp.save_ballot(ballot, data_dir=ddir)

    # Enriching and voting must handle legacy "wife" without crashing or producing week.check errors
    reloaded = bp.enrich_ballot(bp.load_ballot(start, ddir), data_dir=ddir)
    assert reloaded["errors"] == []
    assert [m["id"] for m in reloaded["members"]] == ["brendan", "partner"]
    mon_din = next(m for m in reloaded["days"][0]["meals"] if m["meal"] == "dinner")
    assert mon_din["votes"]["partner"] == "keep"
    assert "wife" not in mon_din["votes"]
    assert "partner" in mon_din["portions"]
    assert "wife" not in mon_din["portions"]


def test_profiles_crud_nutrition_sync_and_isolation(live_server):
    base_url, env = live_server

    # 1. HEAD /api/health returns 200 with empty body and updated CORS headers
    code, hdrs, raw = _http_request(f"{base_url}/api/health", method="HEAD")
    assert code == 200
    assert raw == b""
    assert "X-Fond-Profile" in hdrs.get("Access-Control-Allow-Headers", "")
    assert "PATCH" in hdrs.get("Access-Control-Allow-Methods", "")
    assert "DELETE" in hdrs.get("Access-Control-Allow-Methods", "")

    # 2. GET /api/profiles bootstraps Brendan + Partner and lists both fitness programs
    code, p_list = _http_json(f"{base_url}/api/profiles")
    assert code == 200
    assert [p["id"] for p in p_list["profiles"]] == ["brendan", "partner"]
    assert p_list["profiles"][0]["setup_complete"] is True
    assert p_list["profiles"][0]["fitness"]["program_id"] == "shred-upper-lower-4day"
    assert p_list["profiles"][1]["setup_complete"] is False
    assert p_list["profiles"][1]["fitness"]["program_id"] == "pilates-sculpt-peloton-4day"
    prog_ids = {p["id"] for p in p_list["programs"]}
    assert {"shred-upper-lower-4day", "pilates-sculpt-peloton-4day"}.issubset(prog_ids)

    # Draft an active ballot so we can verify profile CRUD updates ballot members dynamically
    code, ballot0 = _http_json(f"{base_url}/api/ballot?start=2026-12-21")
    assert code == 200
    assert [m["id"] for m in ballot0["members"]] == ["brendan", "partner"]
    assert all("avatar_color" in m and "initials" in m for m in ballot0["members"])

    # 3. PATCH /api/profiles/partner renames to Sarah, sets setup_complete, syncs kitchen/profile.json
    code, patched = _http_json(
        f"{base_url}/api/profiles/partner",
        method="PATCH",
        body={
            "name": "Sarah",
            "avatar_color": "#7c3aed",
            "training_kcal": 1850,
            "rest_kcal": 1700,
            "protein": 130,
            "avoid": ["pork", "shellfish"],
        },
    )
    assert code == 200
    assert patched["ok"] is True
    assert patched["profile"]["name"] == "Sarah"
    assert patched["profile"]["initials"] == "S"
    assert patched["profile"]["avatar_color"] == "#7c3aed"
    assert patched["profile"]["setup_complete"] is True

    kprof = json.loads((env["kitchen"] / "profile.json").read_text(encoding="utf-8"))
    assert kprof["people"] == 2
    assert "shellfish" in kprof["avoid"]
    sarah_k = next(m for m in kprof["members"] if m["id"] == "partner")
    assert sarah_k["name"] == "Sarah"
    assert sarah_k["training_day_targets"]["kcal"] == 1850
    assert sarah_k["training_day_targets"]["protein"] == 130

    # 4. POST /api/profiles adds a 3rd household member -> synced to kitchen & active ballot!
    code, created = _http_json(
        f"{base_url}/api/profiles",
        method="POST",
        body={
            "name": "Alex Rivera",
            "kcal": 2100,
            "protein": 155,
            "portion": 1.0,
            "program_id": "pilates-sculpt-peloton-4day",
            "steps_daily": 9000,
            "avoid": "pork",
        },
    )
    assert code == 200
    assert created["ok"] is True
    assert created["profile"]["id"] == "alex-rivera"
    assert created["profile"]["initials"] == "AR"
    assert len(created["profiles"]) == 3

    kprof3 = json.loads((env["kitchen"] / "profile.json").read_text(encoding="utf-8"))
    assert kprof3["people"] == 3
    assert any(m["id"] == "alex-rivera" for m in kprof3["members"])

    # Active ballot now includes alex-rivera in members, totals, and weekly macros
    code, ballot3 = _http_json(f"{base_url}/api/ballot?start=2026-12-21")
    assert code == 200
    assert [m["id"] for m in ballot3["members"]] == ["brendan", "partner", "alex-rivera"]
    assert "alex-rivera" in ballot3["weekly"]["members"]
    assert "alex-rivera" in ballot3["days"][0]["totals"]

    # Re-drafting after Sarah added "shellfish" avoid produces 0 errors and zero shellfish recipes
    code, redrafted = _http_json(
        f"{base_url}/api/ballot/draft",
        method="POST",
        body={"start": "2026-12-21", "force": True},
    )
    assert code == 200
    assert redrafted["errors"] == []
    assert [m["id"] for m in redrafted["members"]] == ["brendan", "partner", "alex-rivera"]
    assert all(
        m.get("protein_source") != "shrimp"
        for d in redrafted["days"]
        for m in d["meals"]
    )

    # 5. Per-profile isolated check-ins (?profile= vs X-Fond-Profile header)
    code, ci_b = _http_json(
        f"{base_url}/api/checkins?profile=brendan",
        method="POST",
        body={"date": "2026-12-15", "weight_lb": 186.0, "steps": 10000, "creatine": True},
    )
    assert code == 200
    assert ci_b["blueprint"]["profile_id"] == "brendan"

    code, ci_p = _http_json(
        f"{base_url}/api/checkins",
        method="POST",
        body={"date": "2026-12-15", "weight_lb": 131.5, "steps": 9200, "sleep_hours": 8.0},
        extra_headers={"X-Fond-Profile": "partner"},
    )
    assert code == 200
    assert ci_p["blueprint"]["profile_id"] == "partner"
    assert ci_p["blueprint"]["today_checkin"]["weight_lb"] == 131.5

    # Verify check-in files are strictly isolated
    assert (env["blueprint"] / "checkins.jsonl").is_file()
    assert (env["blueprint"] / "checkins" / "partner.jsonl").is_file()

    code, bp_b = _http_json(f"{base_url}/api/blueprint?date=2026-12-15&profile=brendan")
    code2, bp_p = _http_json(f"{base_url}/api/blueprint?date=2026-12-15&profile=partner")
    assert code == 200 and code2 == 200
    assert bp_b["today_checkin"]["weight_lb"] == 186.0
    assert bp_p["today_checkin"]["weight_lb"] == 131.5
    assert bp_b["today_workout"]["day_id"] == "lower-a"
    assert bp_p["today_workout"]["day_id"] == "pilates-core"
    assert "brendan" in bp_p["today_targets"] and "partner" in bp_p["today_targets"]

    # 6. Per-profile isolated programs, lift logs, and player HTML
    code, prog_b = _http_json(f"{base_url}/api/program?profile=brendan")
    code2, prog_p = _http_json(f"{base_url}/api/program?profile=partner")
    assert code == 200 and code2 == 200
    assert prog_b["program_id"] == "shred-upper-lower-4day"
    assert prog_p["program_id"] == "pilates-sculpt-peloton-4day"
    assert prog_p["days"][0]["day_id"] == "sculpt-lower"
    assert prog_p["days"][0]["player_url"] == "/player/sculpt-lower.html?profile=partner&program=pilates-sculpt-peloton-4day"
    assert prog_p["days"][0]["peloton_url"] == "/player/sculpt-lower.html?profile=partner&program=pilates-sculpt-peloton-4day&mode=peloton"

    code, lift_p = _http_json(
        f"{base_url}/api/lifts?profile=partner",
        method="POST",
        body={"exercise_id": "goblet-squat", "weight_lb": 15, "reps": "15,15,15", "date": "2026-12-15"},
    )
    assert code == 200
    assert lift_p["progression"]["status"] == "ready_to_increase"
    assert lift_p["progression"]["recommended_weight_lb"] == 20
    assert (env["fitness"] / "profiles" / "partner" / "lifts.jsonl").is_file()

    # Brendan's goblet-squat must still be untouched ("new", default 35 lb)
    code, prog_b2 = _http_json(f"{base_url}/api/program?profile=brendan")
    assert prog_b2["progression"]["goblet-squat"]["status"] == "new"
    assert prog_b2["progression"]["goblet-squat"]["recommended_weight_lb"] == 35

    # Partner player HTML reflects partner's bumped load (20 lb) and Pilates program!
    code, _, p_html = _http_request(
        f"{base_url}/player/sculpt-lower.html?profile=partner&program=pilates-sculpt-peloton-4day"
    )
    assert code == 200
    assert b"one 20 lb dumbbell" in p_html

    # 7. DELETE profile + refuse deleting last remaining profile + 404 on unknown profile
    code, del_res = _http_json(f"{base_url}/api/profiles/alex-rivera", method="DELETE")
    assert code == 200
    assert del_res["ok"] is True
    assert [p["id"] for p in del_res["profiles"]] == ["brendan", "partner"]

    kprof2 = json.loads((env["kitchen"] / "profile.json").read_text(encoding="utf-8"))
    assert kprof2["people"] == 2

    code, _ = _http_json(f"{base_url}/api/profiles/partner", method="DELETE")
    assert code == 200
    code, err_last = _http_json(f"{base_url}/api/profiles/brendan", method="DELETE")
    assert code == 400
    assert "last" in err_last["error"].lower()

    code, _ = _http_json(f"{base_url}/api/blueprint?profile=nonexistent")
    assert code == 404
    code, _ = _http_json(f"{base_url}/api/profiles/nonexistent", method="PATCH", body={"name": "X"})
    assert code == 404
    code, _ = _http_json(f"{base_url}/api/profiles/nonexistent", method="DELETE")
    assert code == 404

