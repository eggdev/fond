#!/usr/bin/env python3
"""Fond Blueprint v1 — Tailnet HTTP JSON API & static web UI server.

    python3 -I blueprint/scripts/server.py [--host 0.0.0.0] [--port 8765]

Standard library only (ThreadingHTTPServer). Serves:
  - /api/*           JSON endpoints (Blueprint cockpit, check-ins, program/lifts, meal ballot, recipes, pantry)
  - /player/<id>.html Live follow-along workout player (cached with automatic mtime invalidation on lifts.jsonl)
  - /calendar.ics    Combined household meals + workouts ICS subscription feed
  - /*               Static files from blueprint/web/
"""
from __future__ import annotations

import argparse
import json
import mimetypes
import os
import re
import sys
import threading
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, unquote, urlparse

_SCRIPTS_DIR = Path(__file__).resolve().parent
if str(_SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(_SCRIPTS_DIR))

import blueprint as bp  # noqa: E402
import catalog  # noqa: E402
import program as fitness_program  # noqa: E402

WEB_DIR = bp.BLUEPRINT_ROOT / "web"

_BALLOT_ROUTE_RE = re.compile(r"^/api/ballot/([0-9]{4}-[0-9]{2}-[0-9]{2})/(vote|craving|finalize|grocery-check)$")
_PROFILE_ROUTE_RE = re.compile(r"^/api/profiles/([a-zA-Z0-9_-]+)$")
_PLAYER_ROUTE_RE = re.compile(r"^/player/([a-z0-9-]+)\.html$")

_PLAYER_LOCK = threading.Lock()


def _parse_intake_lines(body: dict[str, Any]) -> list[str]:
    if isinstance(body.get("lines"), list):
        return [str(x) for x in body["lines"] if str(x).strip()]
    text = str(body.get("text") or "").strip()
    if not text:
        return []
    raw_lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    # Support comma-separated quick adds like "chicken breast 2 lb, greek yogurt 32 oz, spinach 5 oz"
    if len(raw_lines) == 1 and "," in raw_lines[0] and not raw_lines[0].endswith(":"):
        return [part.strip() for part in raw_lines[0].split(",") if part.strip()]
    return raw_lines


def _build_or_get_player_html(
    day_id: str,
    data_dir: Path,
    peloton_mode: bool = False,
    profile_id: str | None = None,
    program_id: str | None = None,
) -> str:
    """Return follow-along workout HTML for `(profile_id, program_id, day_id)`, rebuilding on source mtime changes."""
    prof = bp.resolve_profile(data_dir, profile_id)
    pid = prof["id"]
    resolved_prog_id = (
        str(program_id).strip()
        if program_id and str(program_id).strip()
        else (prof.get("fitness", {}).get("program_id") or fitness_program.DEFAULT_PROGRAM_ID)
    )
    prog = fitness_program.load_program(resolved_prog_id)
    if day_id not in prog.get("days", {}):
        raise FileNotFoundError(f"Unknown workout day_id {day_id!r} for program {resolved_prog_id!r}")

    state_dir = bp.profile_fitness_state_dir(data_dir, pid)
    cache_key = f"{pid}__{prog['id']}"
    cache_root = data_dir / "cache" / "player" / cache_key
    day_out_dir = cache_root / day_id
    cached_html = cache_root / f"{day_id}.html"

    lifts_file = fitness_program.lifts_path(state_dir)
    prog_file = fitness_program.PROGRAMS_DIR / (
        resolved_prog_id if resolved_prog_id.endswith(".json") else f"{resolved_prog_id}.json"
    )
    source_mtimes = [
        p.stat().st_mtime for p in (lifts_file, prog_file) if p.is_file()
    ]
    latest_source_mtime = max(source_mtimes) if source_mtimes else 0.0

    with _PLAYER_LOCK:
        needs_build = not cached_html.is_file()
        if not needs_build and latest_source_mtime > cached_html.stat().st_mtime:
            needs_build = True
        if needs_build:
            cache_root.mkdir(parents=True, exist_ok=True)
            result = fitness_program.build_day_session(
                day_id,
                out_dir=day_out_dir,
                state_dir=state_dir,
                program_id=resolved_prog_id,
                peloton_mode=False,
            )
            html_text = Path(result["html_path"]).read_text(encoding="utf-8")
            bp.write_atomic(cached_html, html_text)
        else:
            html_text = cached_html.read_text(encoding="utf-8")

    if peloton_mode:
        html_text = fitness_program.inject_peloton_mode(html_text, peloton_mode=True)
    return html_text


class BlueprintHTTPServer(ThreadingHTTPServer):
    allow_reuse_address = True
    daemon_threads = True

    def __init__(
        self,
        server_address: tuple[str, int],
        handler_cls: type[BaseHTTPRequestHandler],
        data_dir: Path | str | None = None,
        web_dir: Path | str | None = None,
    ) -> None:
        self.data_dir = bp.default_data_dir(data_dir)
        self.web_dir = Path(web_dir) if web_dir is not None else WEB_DIR
        super().__init__(server_address, handler_cls)


class BlueprintHandler(BaseHTTPRequestHandler):
    server: BlueprintHTTPServer

    def address_string(self) -> str:
        # Never do blocking reverse DNS lookups (Tailnet CGNAT IPs time out in getfqdn).
        return self.client_address[0]

    def log_message(self, format: str, *args: Any) -> None:
        if os.environ.get("FOND_BLUEPRINT_QUIET") == "1":
            return
        super().log_message(format, *args)

    # ---- response helpers

    def _send_cors_headers(self) -> None:
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, X-Fond-Profile, Authorization, X-Requested-With")

    def _extract_profile_id(
        self,
        qs: dict[str, list[str]],
        body: dict[str, Any] | None = None,
    ) -> str | None:
        q_val = qs.get("profile", [None])[0]
        if q_val and str(q_val).strip():
            return str(q_val).strip()
        if isinstance(body, dict):
            b_val = body.get("profile_id") or body.get("profile")
            if b_val and str(b_val).strip():
                return str(b_val).strip()
        h_val = self.headers.get("X-Fond-Profile")
        if h_val and str(h_val).strip():
            return str(h_val).strip()
        return None

    def _send_bytes(
        self,
        data: bytes,
        status: int = HTTPStatus.OK,
        content_type: str = "application/octet-stream",
        extra_headers: dict[str, str] | None = None,
    ) -> None:
        self.send_response(status)
        self._send_cors_headers()
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        if extra_headers:
            for k, v in extra_headers.items():
                self.send_header(k, v)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(data)

    def _send_json(self, payload: Any, status: int = HTTPStatus.OK) -> None:
        raw = (json.dumps(payload, ensure_ascii=False) + "\n").encode("utf-8")
        self._send_bytes(raw, status=status, content_type="application/json; charset=utf-8")

    def _send_error_json(self, message: str, status: int = HTTPStatus.BAD_REQUEST) -> None:
        self._send_json({"error": message}, status=status)

    def _read_json_body(self) -> dict[str, Any]:
        raw_len = self.headers.get("Content-Length")
        if not raw_len:
            return {}
        try:
            length = int(raw_len)
        except ValueError as exc:
            raise ValueError("Invalid Content-Length header") from exc
        if length <= 0:
            return {}
        if length > 2 * 1024 * 1024:
            raise ValueError("Request body too large")
        raw = self.rfile.read(length)
        if not raw.strip():
            return {}
        try:
            parsed = json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError) as exc:
            raise ValueError(f"Invalid JSON body: {exc}") from exc
        if not isinstance(parsed, dict):
            raise ValueError("JSON body must be an object")
        return parsed

    # ---- HTTP verbs

    def do_OPTIONS(self) -> None:  # noqa: N802
        self.send_response(HTTPStatus.NO_CONTENT)
        self._send_cors_headers()
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_HEAD(self) -> None:  # noqa: N802
        self.do_GET()

    def do_GET(self) -> None:  # noqa: N802
        parsed = urlparse(self.path)
        path = unquote(parsed.path)
        qs = parse_qs(parsed.query)
        ddir = self.server.data_dir

        try:
            if path == "/api/health":
                cfg = bp.load_config(ddir)
                self._send_json(
                    {
                        "ok": True,
                        "service": "fond-blueprint",
                        "timestamp": bp._utc_now(),
                        "tailnet_host": cfg.get("server", {}).get("tailnet_host"),
                        "port": cfg.get("server", {}).get("port"),
                    }
                )
                return

            if path == "/api/profiles":
                self._send_json(
                    {
                        "profiles": bp.load_profiles(ddir),
                        "programs": fitness_program.list_programs(),
                    }
                )
                return

            if path == "/api/blueprint":
                day_arg = qs.get("date", [None])[0]
                profile_id = self._extract_profile_id(qs)
                self._send_json(bp.blueprint_summary(data_dir=ddir, today=day_arg, profile_id=profile_id))
                return

            if path == "/api/program":
                profile_id = self._extract_profile_id(qs)
                self._send_json(bp.program_for_profile(data_dir=ddir, profile_id=profile_id))
                return

            if path == "/api/ballot":
                start_arg = qs.get("start", [None])[0]
                if start_arg:
                    if bp.ballot_path(start_arg, ddir).is_file():
                        ballot = bp.enrich_ballot(bp.load_ballot(start_arg, ddir), data_dir=ddir)
                    else:
                        ballot = bp.draft_ballot(start_date=start_arg, data_dir=ddir)
                else:
                    active = bp.find_active_ballot(ddir)
                    if active is not None:
                        ballot = bp.enrich_ballot(active, data_dir=ddir)
                    else:
                        ballot = bp.draft_ballot(data_dir=ddir)
                self._send_json(ballot)
                return

            if path == "/api/recipes":
                q = qs.get("q", [""])[0]
                meal = qs.get("meal", [None])[0]
                protein = qs.get("protein", [None])[0]
                max_min_raw = qs.get("max_minutes", [None])[0]
                max_min = int(max_min_raw) if max_min_raw not in (None, "") else None
                matches = bp.search_cravings(
                    query=q,
                    meal=meal or None,
                    protein=protein or None,
                    max_minutes=max_min,
                    data_dir=ddir,
                )
                self._send_json({"recipes": matches, "count": len(matches)})
                return

            if path == "/api/pantry":
                self._send_json(bp.pantry_snapshot())
                return

            if path == "/calendar.ics":
                start_arg = qs.get("start", [None])[0]
                profile_id = self._extract_profile_id(qs)
                ics_text = bp.generate_calendar_ics(data_dir=ddir, start=start_arg, profile_id=profile_id)
                self._send_bytes(
                    ics_text.encode("utf-8"),
                    status=HTTPStatus.OK,
                    content_type="text/calendar; charset=utf-8",
                    extra_headers={"Content-Disposition": 'inline; filename="fond-blueprint.ics"'},
                )
                return

            m_player = _PLAYER_ROUTE_RE.match(path)
            if m_player:
                day_id = m_player.group(1)
                peloton_mode = qs.get("mode", [""])[0].lower() == "peloton"
                profile_id = self._extract_profile_id(qs)
                program_id = qs.get("program", [None])[0]
                html_text = _build_or_get_player_html(
                    day_id,
                    ddir,
                    peloton_mode=peloton_mode,
                    profile_id=profile_id,
                    program_id=program_id,
                )
                self._send_bytes(
                    html_text.encode("utf-8"),
                    status=HTTPStatus.OK,
                    content_type="text/html; charset=utf-8",
                )
                return

            if path in ("/proto/pantry", "/proto/pantry/"):
                proto_file = self.server.web_dir / "proto-pantry.html"
                if not proto_file.is_file():
                    self._send_error_json("Pantry prototype not found", status=HTTPStatus.NOT_FOUND)
                    return
                self._send_bytes(
                    proto_file.read_bytes(),
                    status=HTTPStatus.OK,
                    content_type="text/html; charset=utf-8",
                )
                return

            if path.startswith("/api/"):
                self._send_error_json(f"Unknown API endpoint: {path}", status=HTTPStatus.NOT_FOUND)
                return

            self._serve_static(path)
        except (FileNotFoundError, bp.ProfileNotFoundError) as exc:
            self._send_error_json(str(exc), status=HTTPStatus.NOT_FOUND)
        except (ValueError, KeyError, catalog.InputError, catalog.Refused) as exc:
            self._send_error_json(str(exc), status=HTTPStatus.BAD_REQUEST)
        except Exception as exc:  # pragma: no cover - safety net for HTTP handler
            self._send_error_json(f"Internal server error: {exc}", status=HTTPStatus.INTERNAL_SERVER_ERROR)

    def do_POST(self) -> None:  # noqa: N802
        parsed = urlparse(self.path)
        path = unquote(parsed.path)
        qs = parse_qs(parsed.query)
        ddir = self.server.data_dir

        try:
            body = self._read_json_body()

            if path == "/api/profiles":
                prof = bp.create_profile(data_dir=ddir, payload=body)
                self._send_json(
                    {
                        "ok": True,
                        "profile": prof,
                        "profiles": bp.load_profiles(ddir),
                    }
                )
                return

            m_prof = _PROFILE_ROUTE_RE.match(path)
            if m_prof:
                pid = m_prof.group(1)
                prof = bp.update_profile(data_dir=ddir, profile_id=pid, payload=body)
                self._send_json(
                    {
                        "ok": True,
                        "profile": prof,
                        "profiles": bp.load_profiles(ddir),
                    }
                )
                return

            if path == "/api/checkins":
                day_val = body.get("date") or body.get("day")
                profile_id = self._extract_profile_id(qs, body)
                clean_fields = {k: v for k, v in body.items() if k not in ("profile_id", "profile")}
                entry = bp.log_checkin(data_dir=ddir, day=day_val, profile_id=profile_id, **clean_fields)
                summary = bp.blueprint_summary(data_dir=ddir, today=day_val, profile_id=profile_id)
                self._send_json({"checkin": entry, "blueprint": summary})
                return

            if path == "/api/lifts":
                exercise_id = body.get("exercise_id")
                weight = body.get("weight_lb") if "weight_lb" in body else body.get("weight")
                reps = body.get("reps")
                if exercise_id is None or weight is None or reps is None:
                    raise ValueError("exercise_id, weight_lb, and reps are required")
                profile_id = self._extract_profile_id(qs, body)
                prof = bp.resolve_profile(ddir, profile_id)
                state_dir = bp.profile_fitness_state_dir(ddir, prof["id"])
                entry = fitness_program.log_lift(
                    state_dir,
                    str(exercise_id),
                    float(weight),
                    reps,
                    day=body.get("date") or body.get("day"),
                    rpe=body.get("rpe"),
                    note=body.get("note"),
                )
                prog_id = prof.get("fitness", {}).get("program_id") or fitness_program.DEFAULT_PROGRAM_ID
                prog = fitness_program.load_program(prog_id)
                lifts = fitness_program.read_lifts(state_dir)
                progression = fitness_program.exercise_progression(prog, lifts, str(exercise_id))
                self._send_json(
                    {
                        "logged": entry,
                        "progression": progression,
                        "program": bp.program_for_profile(data_dir=ddir, profile_id=prof["id"]),
                    }
                )
                return

            if path == "/api/ballot/draft":
                start_val = body.get("start")
                force = bool(body.get("force", False))
                ballot = bp.draft_ballot(start_date=start_val, data_dir=ddir, force=force)
                self._send_json(ballot)
                return

            m_ballot = _BALLOT_ROUTE_RE.match(path)
            if m_ballot:
                start_str, sub_action = m_ballot.group(1), m_ballot.group(2)

                if sub_action == "vote":
                    date_str = body.get("date")
                    meal = body.get("meal")
                    member = body.get("member") or "brendan"
                    action = body.get("action")
                    if not date_str or not meal or not action:
                        raise ValueError("date, meal, and action are required")
                    updated = bp.vote_ballot(
                        start=start_str,
                        date_str=str(date_str),
                        meal=str(meal),
                        member=str(member),
                        action=str(action),
                        recipe_id=body.get("recipe_id") or body.get("recipe"),
                        out_text=body.get("out") or body.get("out_text"),
                        leftovers_ref=body.get("leftovers_ref") if "leftovers_ref" in body else body.get("leftovers"),
                        portions=body.get("portions"),
                        data_dir=ddir,
                    )
                    self._send_json(updated)
                    return

                if sub_action == "craving":
                    member = body.get("member") or "brendan"
                    text = body.get("text") or body.get("query") or ""
                    result = bp.add_craving(
                        start=start_str,
                        member=str(member),
                        text=str(text),
                        date_str=body.get("date"),
                        meal=body.get("meal"),
                        apply_recipe_id=body.get("apply_recipe_id") or body.get("recipe_id"),
                        data_dir=ddir,
                    )
                    self._send_json(result)
                    return

                if sub_action == "finalize":
                    result = bp.finalize_ballot(start=start_str, data_dir=ddir)
                    self._send_json(result)
                    return

                if sub_action == "grocery-check":
                    item_key = body.get("key") or body.get("item")
                    if not item_key:
                        raise ValueError("item or key is required")
                    checked = bool(body.get("checked", True))
                    updated = bp.toggle_grocery_check(
                        start=start_str,
                        item_key=str(item_key),
                        checked=checked,
                        data_dir=ddir,
                    )
                    self._send_json(
                        {
                            "item": str(item_key),
                            "checked": checked,
                            "grocery_preview": updated["grocery_preview"],
                            "ballot": updated,
                        }
                    )
                    return

            if path == "/api/pantry/intake":
                lines = _parse_intake_lines(body)
                if not lines:
                    raise ValueError("text or lines is required")
                apply_flag = bool(body.get("apply", True))
                storage = body.get("default_storage") or body.get("storage") or None
                day_val = body.get("date")
                res = bp.apply_pantry_intake(
                    raw_lines=lines,
                    apply=apply_flag,
                    default_storage=storage,
                    day=day_val,
                )
                self._send_json(res)
                return

            self._send_error_json(f"Unknown API endpoint: {path}", status=HTTPStatus.NOT_FOUND)
        except (FileNotFoundError, bp.ProfileNotFoundError) as exc:
            self._send_error_json(str(exc), status=HTTPStatus.NOT_FOUND)
        except (ValueError, KeyError, catalog.InputError, catalog.Refused) as exc:
            self._send_error_json(str(exc), status=HTTPStatus.BAD_REQUEST)
        except Exception as exc:  # pragma: no cover - safety net for HTTP handler
            self._send_error_json(f"Internal server error: {exc}", status=HTTPStatus.INTERNAL_SERVER_ERROR)

    def do_PATCH(self) -> None:  # noqa: N802
        parsed = urlparse(self.path)
        path = unquote(parsed.path)
        ddir = self.server.data_dir

        try:
            body = self._read_json_body()
            m_prof = _PROFILE_ROUTE_RE.match(path)
            if m_prof:
                pid = m_prof.group(1)
                prof = bp.update_profile(data_dir=ddir, profile_id=pid, payload=body)
                self._send_json(
                    {
                        "ok": True,
                        "profile": prof,
                        "profiles": bp.load_profiles(ddir),
                    }
                )
                return

            self._send_error_json(f"Unknown API endpoint: {path}", status=HTTPStatus.NOT_FOUND)
        except (FileNotFoundError, bp.ProfileNotFoundError) as exc:
            self._send_error_json(str(exc), status=HTTPStatus.NOT_FOUND)
        except (ValueError, KeyError, catalog.InputError, catalog.Refused) as exc:
            self._send_error_json(str(exc), status=HTTPStatus.BAD_REQUEST)
        except Exception as exc:  # pragma: no cover - safety net for HTTP handler
            self._send_error_json(f"Internal server error: {exc}", status=HTTPStatus.INTERNAL_SERVER_ERROR)

    def do_DELETE(self) -> None:  # noqa: N802
        parsed = urlparse(self.path)
        path = unquote(parsed.path)
        ddir = self.server.data_dir

        try:
            m_prof = _PROFILE_ROUTE_RE.match(path)
            if m_prof:
                pid = m_prof.group(1)
                remaining = bp.delete_profile(data_dir=ddir, profile_id=pid)
                self._send_json({"ok": True, "profiles": remaining})
                return

            self._send_error_json(f"Unknown API endpoint: {path}", status=HTTPStatus.NOT_FOUND)
        except (FileNotFoundError, bp.ProfileNotFoundError) as exc:
            self._send_error_json(str(exc), status=HTTPStatus.NOT_FOUND)
        except (ValueError, KeyError, catalog.InputError, catalog.Refused) as exc:
            self._send_error_json(str(exc), status=HTTPStatus.BAD_REQUEST)
        except Exception as exc:  # pragma: no cover - safety net for HTTP handler
            self._send_error_json(f"Internal server error: {exc}", status=HTTPStatus.INTERNAL_SERVER_ERROR)

    def _serve_static(self, raw_path: str) -> None:
        web_root = self.server.web_dir.resolve()
        if not web_root.is_dir():
            self._send_error_json("Web UI directory not found", status=HTTPStatus.NOT_FOUND)
            return

        rel = raw_path.lstrip("/") or "index.html"
        # Reject null bytes and obvious traversal segments immediately
        if "\x00" in rel or ".." in Path(rel).parts:
            self._send_error_json("Forbidden path", status=HTTPStatus.FORBIDDEN)
            return

        candidate = (web_root / rel).resolve()
        try:
            candidate.relative_to(web_root)
        except ValueError:
            self._send_error_json("Forbidden path", status=HTTPStatus.FORBIDDEN)
            return

        if candidate.is_dir():
            candidate = (candidate / "index.html").resolve()
            try:
                candidate.relative_to(web_root)
            except ValueError:
                self._send_error_json("Forbidden path", status=HTTPStatus.FORBIDDEN)
                return

        if not candidate.is_file():
            self._send_error_json(f"Not found: {raw_path}", status=HTTPStatus.NOT_FOUND)
            return

        ctype, _ = mimetypes.guess_type(str(candidate))
        if not ctype:
            ctype = "application/octet-stream"
        elif ctype.startswith("text/") or ctype in ("application/javascript", "application/json", "image/svg+xml"):
            ctype = f"{ctype}; charset=utf-8"
        self._send_bytes(candidate.read_bytes(), status=HTTPStatus.OK, content_type=ctype)


def create_server(
    host: str = "0.0.0.0",
    port: int = 8765,
    data_dir: Path | str | None = None,
    web_dir: Path | str | None = None,
) -> BlueprintHTTPServer:
    return BlueprintHTTPServer((host, int(port)), BlueprintHandler, data_dir=data_dir, web_dir=web_dir)


def main(argv: list[str] | None = None) -> int:
    cfg = bp.load_config()
    srv_cfg = cfg.get("server", {})
    parser = argparse.ArgumentParser(description="Fond Blueprint Tailnet HTTP JSON & Web UI Server.")
    parser.add_argument("--host", default=os.environ.get("FOND_BLUEPRINT_HOST", srv_cfg.get("host", "0.0.0.0")))
    parser.add_argument("--port", type=int, default=int(os.environ.get("FOND_BLUEPRINT_PORT", srv_cfg.get("port", 8765))))
    parser.add_argument("--data-dir", help="Override FOND_BLUEPRINT_DATA directory.")
    args = parser.parse_args(argv)

    httpd = create_server(args.host, args.port, data_dir=args.data_dir)
    actual_host, actual_port = httpd.server_address[:2]
    tailnet_url = srv_cfg.get("tailnet_url") or f"http://{srv_cfg.get('tailnet_host', 'dev-hub.taild8ff28.ts.net')}:{actual_port}"
    print(
        f"Fond Blueprint server listening on http://{actual_host}:{actual_port} "
        f"(Tailnet: {tailnet_url})",
        flush=True,
    )
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down Fond Blueprint server.", flush=True)
    finally:
        httpd.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
