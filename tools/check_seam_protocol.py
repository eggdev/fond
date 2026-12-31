#!/usr/bin/env python3
"""BloodSpark-inspired mechanical monorepo seam & quality verification gate.

Zero-dependency Python 3.12 CLI and importable module enforcing four deterministic
rules on unified diffs + commit/PR messages:

  - H-SEAM-01 (blocking): upstream contract/schema/optional-prop changes under
    packages/ (or shared/, domain/, api/) must touch at least one downstream
    consumer under features/ or apps/ (unless Seam-Exempt: <reason> or
    single-package repo layout).
  - H-TEST-01 (blocking): query/filter/parser/SQL/FTS logic changes in non-test
    .ts/.py files must add/update a *.test.* or *.spec.* file (unless
    Test-Exempt: <reason>).
  - H-EFF-01 (blocking): added non-test, non-comment TS/JS code lines must not
    introduce `: any`, `as any`, `@ts-ignore`, bare `@ts-expect-error`, or
    empty/swallowing `catch` blocks.
  - H-UI-01 (advisory + required verifier; blocking on `routine:`): diffs
    touching *.tsx or files importing `effect/ui` emit the exact `emil_judge`
    command in `required_verifiers` and block if commit messages attempt to
    bypass design review with `routine:`.
"""

from __future__ import annotations

import argparse
from dataclasses import dataclass, field
import json
from pathlib import Path
import re
import subprocess
import sys
from typing import Any


EMIL_JUDGE_CMD_PREFIX = "~/models/agent-lab/.venv/bin/python -m emil.emil_judge"

RULES: dict[str, dict[str, str]] = {
    "H-SEAM-01": {
        "name": "cross_package_seam_propagation",
        "default_severity": "blocking",
        "summary": "Upstream contract/optional-prop changes require downstream consumer wiring.",
    },
    "H-TEST-01": {
        "name": "query_filter_parser_test_coverage",
        "default_severity": "blocking",
        "summary": "Query/filter/parser/SQL/FTS changes require unit or boundary test updates.",
    },
    "H-EFF-01": {
        "name": "effect_typescript_safety_escape",
        "default_severity": "blocking",
        "summary": "Disallows : any, as any, @ts-ignore, bare @ts-expect-error, and swallowed catch blocks.",
    },
    "H-UI-01": {
        "name": "ui_surface_emil_verification",
        "default_severity": "advisory",
        "summary": "UI surface changes require emil_judge verification and cannot use routine: bypass.",
    },
}

_TS_JS_EXTS = {".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs"}
_TS_EXTS = {".ts", ".tsx", ".mts", ".cts"}
_QUERY_SOURCE_EXTS = {".ts", ".mts", ".cts", ".py"}
_CODE_EXTS = _TS_JS_EXTS | {".py"}

_HUNK_HEADER_RE = re.compile(r"^@@\s+-(\d+)(?:,(\d+))?\s+\+(\d+)(?:,(\d+))?\s+@@")

# Escape hatch trailers (modeled on BloodSpark's ADR-Exempt: <reason>).
_SEAM_EXEMPT_RE = re.compile(r"(?im)^\s*Seam-Exempt\s*:\s*(.+?)\s*$")
_TEST_EXEMPT_RE = re.compile(r"(?im)^\s*Test-Exempt\s*:\s*(.+?)\s*$")
_ROUTINE_BYPASS_RE = re.compile(r"(?im)^\s*routine(?:\([^)\n]*\))?\s*:")

# H-SEAM-01 contract & optional-prop patterns.
_SEAM_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("exported_type", re.compile(r"\bexport\s+(?:declare\s+)?(?:type|interface|enum)\s+[A-Za-z_$][\w$]*")),
    ("exported_schema", re.compile(r"\bexport\s+(?:const|let)\s+[A-Za-z_$][\w$]*[^;\n]*\bSchema\.")),
    (
        "effect_schema",
        re.compile(
            r"\bSchema\.(?:Struct|Class|TaggedStruct|TaggedError|TaggedClass|Union|optional|optionalKey)\s*\("
        ),
    ),
    ("effect_rpc", re.compile(r"\b(?:Rpc\.(?:make|group)|RpcGroup|HttpApiEndpoint|HttpApiGroup)\b")),
    (
        "route_search_params",
        re.compile(
            r"\b(?:searchParams|SearchParams|RouteParams|querySchema|filterSchema|searchSchema|defineRoute|createRoute)\b"
        ),
    ),
    ("optional_prop", re.compile(r"^\s*(?:readonly\s+)?[A-Za-z_$][\w$]*\s*\?\s*:")),
    ("optional_key", re.compile(r"\b(?:Schema\.)?optional(?:Key)?\s*\(")),
]

# H-TEST-01 query / filter / parser / SQL / FTS patterns.
_STRONG_QUERY_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("sql_clause", re.compile(r"\b(?:SELECT\b.+\bFROM|WHERE|ILIKE|LIKE|ORDER\s+BY|GROUP\s+BY)\b")),
    ("sql_template", re.compile(r"\bsql\s*(?:`|\.(?:raw|unsafe|literal)\s*\(|\()")),
    ("fts_logic", re.compile(r"\bfts(?:5|Tokens|Query|Match|Search|_?\w*)\b", re.IGNORECASE)),
    ("regexp_logic", re.compile(r"\bnew\s+RegExp\s*\(|\bre\.(?:compile|search|match|sub|findall)\s*\(")),
    (
        "parser_filter_fn",
        re.compile(
            r"\b(?:function\s+(?:parse|filter|search|query|buildWhere|buildQuery|match)\w*"
            r"|def\s+(?:parse|filter|search|query|build_where|build_query|match)_\w*"
            r"|(?:const|let)\s+(?:parse|filter|search|buildWhere|buildQuery|applyFilter|ftsTokens)\w*\s*=)"
        ),
    ),
]
_CONTEXT_QUERY_PATH_RE = re.compile(
    r"(?:^|/)(?:query|queries|filter|filters|parser|parsers|parse|repo|repos|search|sql|fts|db|places|matcher)[^/]*$",
    re.IGNORECASE,
)
_CONTEXT_QUERY_LINE_RE = re.compile(
    r"\b(?:sql|fts|like|where|regexp|filter|parse|search)\b",
    re.IGNORECASE,
)

# H-EFF-01 type-safety & swallowed-catch patterns.
_TS_IGNORE_RE = re.compile(r"(?://|/\*)\s*@ts-ignore\b")
_TS_EXPECT_ERROR_LINE_RE = re.compile(r"//\s*@ts-expect-error(?P<rest>.*)$")
_TS_EXPECT_ERROR_BLOCK_RE = re.compile(r"/\*\s*@ts-expect-error(?P<rest>.*?)\*/")
_COLON_ANY_RE = re.compile(r":\s*any\b")
_AS_ANY_RE = re.compile(r"\bas\s+any\b")
_INLINE_EMPTY_CATCH_RE = re.compile(r"\bcatch\s*(?:\([^)]*\))?\s*\{\s*\}")
_PROMISE_EMPTY_CATCH_RE = re.compile(r"\.\s*catch\s*\(\s*(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>\s*\{\s*\}\s*\)")
_CATCH_OPEN_RE = re.compile(r"\bcatch\s*(?:\([^)]*\))?\s*\{\s*$")
_CLOSING_BRACE_ONLY_RE = re.compile(r"^\s*\}\s*;?\s*$")

# H-UI-01 Effect UI import detection.
_EFFECT_UI_IMPORT_RE = re.compile(r"""['"]effect/ui(?:/[^'"]*)?['"]""")

# Test file classification.
_TEST_FILE_RE = re.compile(
    r"(?:^|/)__(?:tests|mocks)__/|"
    r"\.(?:test|spec)\.[A-Za-z0-9]+$|"
    r"(?:^|/)test_[^/]+\.py$|"
    r"_test\.(?:py|ts|tsx|js|jsx)$",
    re.IGNORECASE,
)


@dataclass
class DiffHunk:
    old_start: int
    new_start: int
    lines: list[tuple[str, int | None, str]] = field(default_factory=list)


@dataclass
class FileDiff:
    path: str
    status: str = "modified"
    hunks: list[DiffHunk] = field(default_factory=list)
    added_lines: list[tuple[int, str]] = field(default_factory=list)
    removed_lines: list[tuple[int, str]] = field(default_factory=list)
    context_lines: list[tuple[int, str]] = field(default_factory=list)


def _normalize_diff_path(raw: str) -> str:
    cleaned = raw.strip()
    if "\t" in cleaned:
        cleaned = cleaned.split("\t", 1)[0].strip()
    if cleaned.startswith('"') and cleaned.endswith('"'):
        cleaned = cleaned[1:-1]
    if cleaned.startswith(("a/", "b/")):
        cleaned = cleaned[2:]
    return cleaned.lstrip("./")


def parse_diff(diff_text: str) -> list[FileDiff]:
    """Parse a unified git diff into per-file hunks and tracked line numbers."""
    files: list[FileDiff] = []
    current: FileDiff | None = None
    current_hunk: DiffHunk | None = None
    old_path: str | None = None
    old_line = 0
    new_line = 0

    for raw_line in diff_text.splitlines():
        if raw_line.startswith("diff --git "):
            current = None
            current_hunk = None
            old_path = None
            parts = raw_line.split()
            if len(parts) >= 4:
                b_path = _normalize_diff_path(parts[3])
                current = FileDiff(path=b_path)
                files.append(current)
            continue

        if raw_line.startswith("--- "):
            raw_old = raw_line[4:].strip()
            old_path = None if raw_old == "/dev/null" else _normalize_diff_path(raw_old)
            if current is not None and raw_old == "/dev/null":
                current.status = "added"
            continue

        if raw_line.startswith("+++ "):
            raw_new = raw_line[4:].strip()
            if raw_new == "/dev/null":
                if current is None and old_path:
                    current = FileDiff(path=old_path, status="deleted")
                    files.append(current)
                elif current is not None:
                    current.status = "deleted"
                    if old_path:
                        current.path = old_path
            else:
                new_path = _normalize_diff_path(raw_new)
                if current is None:
                    status = "added" if old_path is None else "modified"
                    current = FileDiff(path=new_path, status=status)
                    files.append(current)
                else:
                    current.path = new_path
                    if old_path is None:
                        current.status = "added"
            current_hunk = None
            continue

        if raw_line.startswith("@@ "):
            m = _HUNK_HEADER_RE.match(raw_line)
            if m and current is not None:
                old_line = int(m.group(1))
                new_line = int(m.group(3))
                current_hunk = DiffHunk(old_start=old_line, new_start=new_line)
                current.hunks.append(current_hunk)
            continue

        if current is None or current_hunk is None:
            continue

        if raw_line.startswith("+"):
            text = raw_line[1:]
            current.added_lines.append((new_line, text))
            current_hunk.lines.append(("+", new_line, text))
            new_line += 1
        elif raw_line.startswith("-"):
            text = raw_line[1:]
            current.removed_lines.append((old_line, text))
            current_hunk.lines.append(("-", old_line, text))
            old_line += 1
        elif raw_line.startswith(" "):
            text = raw_line[1:]
            current.context_lines.append((new_line, text))
            current_hunk.lines.append((" ", new_line, text))
            old_line += 1
            new_line += 1

    return files


def parse_trailers(commit_messages: str) -> dict[str, str]:
    """Extract BloodSpark-style exemption trailers from commit messages or PR body."""
    exemptions: dict[str, str] = {}
    for key, pattern in (("seam_exempt", _SEAM_EXEMPT_RE), ("test_exempt", _TEST_EXEMPT_RE)):
        match = pattern.search(commit_messages or "")
        if match:
            reason = match.group(1).strip()
            if len(reason) >= 3 and re.search(r"[A-Za-z0-9]", reason):
                exemptions[key] = reason
    return exemptions


def _is_test_file(path: str) -> bool:
    return bool(_TEST_FILE_RE.search(path))


def _file_ext(path: str) -> str:
    return Path(path).suffix.lower()


def _path_segments(path: str) -> tuple[str, ...]:
    return tuple(part for part in path.replace("\\", "/").split("/") if part)


def _classify_layer(path: str) -> str:
    if _is_test_file(path):
        return "tests"
    segs = _path_segments(path)
    if not segs:
        return "other"
    first = segs[0].lower()
    if first in {"apps", "features", "packages", "shared", "domain", "api"}:
        return first
    if first == "src" and len(segs) >= 2:
        second = segs[1].lower()
        if second in {"apps", "features", "shared", "domain", "api"}:
            return second
        return "src"
    if first in {"docs", "doc"} or path.lower().endswith(".md"):
        return "docs"
    return "other"


def _is_downstream_consumer(path: str) -> bool:
    if _is_test_file(path) or _file_ext(path) not in _CODE_EXTS:
        return False
    segs = [s.lower() for s in _path_segments(path)]
    if not segs:
        return False
    if segs[0] in {"apps", "features"}:
        return True
    if segs[0] == "src" and len(segs) >= 2 and segs[1] in {"apps", "features"}:
        return True
    return False


def _is_upstream_contract_file(path: str) -> bool:
    if _is_test_file(path) or _is_downstream_consumer(path):
        return False
    if _file_ext(path) not in _CODE_EXTS:
        return False
    segs = [s.lower() for s in _path_segments(path)]
    if not segs:
        return False
    if segs[0] in {"packages", "shared", "domain", "api"}:
        return True
    if segs[0] == "src" and len(segs) >= 2 and segs[1] in {"shared", "domain", "api"}:
        return True
    return False


def _upstream_package_bucket(path: str) -> str:
    segs = _path_segments(path)
    if len(segs) >= 2 and segs[0].lower() == "packages":
        return f"packages/{segs[1]}"
    if segs:
        return segs[0]
    return ""


def _strip_comments_and_strings(line: str, *, mask_strings: bool = True, is_python: bool = False) -> str:
    """Strip single-line comments, inline block comments, and optionally string contents."""
    out: list[str] = []
    i = 0
    n = len(line)
    in_quote: str | None = None
    while i < n:
        ch = line[i]
        nxt = line[i + 1] if i + 1 < n else ""
        if in_quote is not None:
            if ch == "\\" and i + 1 < n:
                if not mask_strings:
                    out.append(ch)
                    out.append(nxt)
                i += 2
                continue
            if ch == in_quote:
                in_quote = None
                out.append(ch)
            elif not mask_strings:
                out.append(ch)
            i += 1
            continue

        if is_python and ch == "#":
            break
        if not is_python and ch == "/" and nxt == "/":
            break
        if not is_python and ch == "/" and nxt == "*":
            end = line.find("*/", i + 2)
            if end == -1:
                break
            out.append(" ")
            i = end + 2
            continue
        if ch in {"'", '"', "`"}:
            in_quote = ch
            out.append(ch)
            i += 1
            continue

        out.append(ch)
        i += 1
    return "".join(out)


def _is_comment_only_line(line: str, *, is_python: bool = False) -> bool:
    stripped = line.strip()
    if not stripped:
        return True
    if is_python:
        return stripped.startswith("#")
    if stripped.startswith(("//", "/*", "*/", "*")):
        return True
    return not _strip_comments_and_strings(line, mask_strings=False, is_python=False).strip()


def _detect_repo_has_downstream_layers(repo_root: Path | None) -> bool | None:
    if repo_root is None or not repo_root.is_dir():
        return None
    candidates = (
        repo_root / "apps",
        repo_root / "features",
        repo_root / "src" / "apps",
        repo_root / "src" / "features",
    )
    return any(path.is_dir() for path in candidates)


def _check_h_seam_01(
    files: list[FileDiff],
    exemptions: dict[str, str],
    repo_has_downstream_layers: bool | None,
) -> list[dict[str, Any]]:
    upstream_hits: list[tuple[str, int | None, str, str]] = []
    upstream_buckets: set[str] = set()

    for fdiff in files:
        if not _is_upstream_contract_file(fdiff.path):
            continue
        is_py = _file_ext(fdiff.path) == ".py"
        lines_to_scan: list[tuple[int | None, str]] = [
            (ln, text) for ln, text in fdiff.added_lines
        ] + [(None, text) for _, text in fdiff.removed_lines]
        for ln, raw_text in lines_to_scan:
            if _is_comment_only_line(raw_text, is_python=is_py):
                continue
            code = _strip_comments_and_strings(raw_text, mask_strings=True, is_python=is_py)
            for kind, pattern in _SEAM_PATTERNS:
                if pattern.search(code):
                    upstream_hits.append((fdiff.path, ln, kind, raw_text.strip()[:140]))
                    upstream_buckets.add(_upstream_package_bucket(fdiff.path))
                    break

    if not upstream_hits:
        return []

    if "seam_exempt" in exemptions:
        return []

    downstream_files = [f.path for f in files if _is_downstream_consumer(f.path)]
    if downstream_files:
        return []

    # Respect single-package repo layout when known to lack apps/ and features/.
    if repo_has_downstream_layers is False and len(upstream_buckets) <= 1:
        return []

    first_file, first_line, _, _ = upstream_hits[0]
    evidence = [f"{path}:{ln or '?'}: [{kind}] {snippet}" for path, ln, kind, snippet in upstream_hits[:8]]
    return [
        {
            "rule_id": "H-SEAM-01",
            "severity": "blocking",
            "file": first_file,
            "line": first_line,
            "message": (
                f"Upstream contract/optional-prop change in {first_file} without updating any "
                "downstream consumer under features/ or apps/."
            ),
            "evidence": evidence,
            "remediation": (
                "Wire the new/updated contract through downstream consumers in features/ or apps/ "
                "(e.g. route/screen wrappers and prop mappers), or add a justified "
                "`Seam-Exempt: <reason>` trailer if no consumer update is applicable."
            ),
        }
    ]


def _check_h_test_01(files: list[FileDiff], exemptions: dict[str, str]) -> list[dict[str, Any]]:
    query_hits: list[tuple[str, int | None, str, str]] = []

    for fdiff in files:
        if _is_test_file(fdiff.path) or fdiff.path.endswith(".d.ts"):
            continue
        ext = _file_ext(fdiff.path)
        if ext not in _CODE_EXTS:
            continue
        is_py = ext == ".py"
        in_query_source = ext in _QUERY_SOURCE_EXTS
        path_is_query_like = bool(_CONTEXT_QUERY_PATH_RE.search(fdiff.path))

        changed_lines: list[tuple[int | None, str]] = [
            (ln, text) for ln, text in fdiff.added_lines
        ] + [(None, text) for _, text in fdiff.removed_lines]

        for ln, raw_text in changed_lines:
            if _is_comment_only_line(raw_text, is_python=is_py):
                continue
            # Keep string literals unmasked for SQL/LIKE/WHERE queries inside SQL strings,
            # while stripping comments so comment prose does not false-trigger.
            no_comments = _strip_comments_and_strings(raw_text, mask_strings=False, is_python=is_py)
            matched_kind: str | None = None
            for kind, pattern in _STRONG_QUERY_PATTERNS:
                if pattern.search(no_comments):
                    matched_kind = kind
                    break
            if matched_kind is None and in_query_source and path_is_query_like:
                code_only = _strip_comments_and_strings(raw_text, mask_strings=True, is_python=is_py)
                if _CONTEXT_QUERY_LINE_RE.search(code_only):
                    matched_kind = "query_module_logic"

            if matched_kind is not None:
                query_hits.append((fdiff.path, ln, matched_kind, raw_text.strip()[:140]))

    if not query_hits:
        return []

    if "test_exempt" in exemptions:
        return []

    test_files_touched = [f.path for f in files if _is_test_file(f.path)]
    if test_files_touched:
        return []

    first_file, first_line, _, _ = query_hits[0]
    evidence = [f"{path}:{ln or '?'}: [{kind}] {snippet}" for path, ln, kind, snippet in query_hits[:8]]
    return [
        {
            "rule_id": "H-TEST-01",
            "severity": "blocking",
            "file": first_file,
            "line": first_line,
            "message": (
                f"Query/filter/parser/SQL/FTS logic modified in {first_file} without adding or "
                "updating any *.test.* or *.spec.* file."
            ),
            "evidence": evidence,
            "remediation": (
                "Add or update a *.test.* / *.spec.* file with positive, negative, and adversarial "
                "boundary cases (e.g. falsy 0 bounds, symbol tokens like C++/C#, LIKE collisions "
                "like 'Remote, Canada'), or add `Test-Exempt: <reason>` if behavior is unchanged."
            ),
        }
    ]


def _has_expect_error_reason(rest: str) -> bool:
    cleaned = re.sub(r"^[\s:\-–—]+", "", rest).strip()
    return len(cleaned) >= 3 and bool(re.search(r"[A-Za-z0-9]", cleaned))


def _extract_js_comments(line: str) -> str:
    """Return only comment segments outside quoted string literals on a TS/JS line."""
    comments: list[str] = []
    i = 0
    n = len(line)
    in_quote: str | None = None
    while i < n:
        ch = line[i]
        nxt = line[i + 1] if i + 1 < n else ""
        if in_quote is not None:
            if ch == "\\" and i + 1 < n:
                i += 2
                continue
            if ch == in_quote:
                in_quote = None
            i += 1
            continue
        if ch in {"'", '"', "`"}:
            in_quote = ch
            i += 1
            continue
        if ch == "/" and nxt == "/":
            comments.append(line[i:])
            break
        if ch == "/" and nxt == "*":
            end = line.find("*/", i + 2)
            if end == -1:
                comments.append(line[i:])
                break
            comments.append(line[i : end + 2])
            i = end + 2
            continue
        i += 1
    return "\n".join(comments)


def _check_h_eff_01(files: list[FileDiff]) -> list[dict[str, Any]]:
    violations: list[tuple[str, int, str, str]] = []

    for fdiff in files:
        if _is_test_file(fdiff.path) or fdiff.path.endswith(".d.ts"):
            continue
        if _file_ext(fdiff.path) not in _TS_JS_EXTS:
            continue

        for hunk in fdiff.hunks:
            hunk_len = len(hunk.lines)
            for idx, (prefix, line_no, raw_text) in enumerate(hunk.lines):
                if prefix != "+" or line_no is None:
                    continue

                # 1. Directive comments (@ts-ignore / bare @ts-expect-error) outside string literals.
                comment_text = _extract_js_comments(raw_text)
                if comment_text:
                    if _TS_IGNORE_RE.search(comment_text):
                        violations.append((fdiff.path, line_no, "ts_ignore", raw_text.strip()[:140]))
                        continue

                    exp_line = _TS_EXPECT_ERROR_LINE_RE.search(comment_text)
                    if exp_line:
                        if not _has_expect_error_reason(exp_line.group("rest")):
                            violations.append((fdiff.path, line_no, "bare_ts_expect_error", raw_text.strip()[:140]))
                        continue

                    exp_block = _TS_EXPECT_ERROR_BLOCK_RE.search(comment_text)
                    if exp_block:
                        if not _has_expect_error_reason(exp_block.group("rest")):
                            violations.append((fdiff.path, line_no, "bare_ts_expect_error", raw_text.strip()[:140]))
                        continue

                if _is_comment_only_line(raw_text, is_python=False):
                    continue

                code = _strip_comments_and_strings(raw_text, mask_strings=True, is_python=False)

                # 2. `: any` and `as any`.
                if _COLON_ANY_RE.search(code):
                    violations.append((fdiff.path, line_no, "colon_any", raw_text.strip()[:140]))
                if _AS_ANY_RE.search(code):
                    violations.append((fdiff.path, line_no, "as_any", raw_text.strip()[:140]))

                # 3. Single-line empty/swallowing catch blocks.
                if _INLINE_EMPTY_CATCH_RE.search(code) or _PROMISE_EMPTY_CATCH_RE.search(code):
                    violations.append((fdiff.path, line_no, "swallowed_catch", raw_text.strip()[:140]))
                    continue

                # 4. Multi-line empty/comment-only catch blocks within added lines of the hunk.
                if _CATCH_OPEN_RE.search(code):
                    j = idx + 1
                    saw_non_empty = False
                    closed_empty = False
                    while j < hunk_len:
                        n_prefix, _, n_text = hunk.lines[j]
                        if n_prefix == "-":
                            j += 1
                            continue
                        if _CLOSING_BRACE_ONLY_RE.match(
                            _strip_comments_and_strings(n_text, mask_strings=True, is_python=False)
                        ):
                            closed_empty = True
                            break
                        if not _is_comment_only_line(n_text, is_python=False):
                            saw_non_empty = True
                            break
                        j += 1
                    if closed_empty and not saw_non_empty:
                        violations.append((fdiff.path, line_no, "swallowed_catch", raw_text.strip()[:140]))

    if not violations:
        return []

    first_file, first_line, _, _ = violations[0]
    kinds = sorted({k for _, _, k, _ in violations})
    evidence = [f"{path}:{ln}: [{kind}] {snippet}" for path, ln, kind, snippet in violations[:10]]
    return [
        {
            "rule_id": "H-EFF-01",
            "severity": "blocking",
            "file": first_file,
            "line": first_line,
            "message": (
                f"Type-safety or error-handling escape ({', '.join(kinds)}) introduced in "
                f"{first_file}:{first_line}."
            ),
            "evidence": evidence,
            "remediation": (
                "Replace `: any` / `as any` with concrete types or Effect Schema decoding, "
                "remove type suppression comments, and "
                "handle or propagate errors explicitly instead of empty catch blocks."
            ),
        }
    ]


def _file_imports_effect_ui(fdiff: FileDiff, repo_root: Path | None) -> bool:
    for _, text in fdiff.added_lines:
        if _EFFECT_UI_IMPORT_RE.search(text):
            return True
    for _, text in fdiff.context_lines:
        if _EFFECT_UI_IMPORT_RE.search(text):
            return True
    if repo_root is not None and fdiff.status != "deleted":
        disk_path = repo_root / fdiff.path
        if disk_path.is_file():
            try:
                content = disk_path.read_text(encoding="utf-8", errors="replace")
            except OSError:
                return False
            if _EFFECT_UI_IMPORT_RE.search(content):
                return True
    return False


def _check_h_ui_01(
    files: list[FileDiff],
    commit_messages: str,
    repo_root: Path | None,
) -> tuple[list[dict[str, Any]], list[str]]:
    ui_files: list[str] = []
    for fdiff in files:
        if _is_test_file(fdiff.path) or fdiff.status == "deleted":
            continue
        ext = _file_ext(fdiff.path)
        if ext == ".tsx":
            ui_files.append(fdiff.path)
        elif ext in _TS_JS_EXTS and _file_imports_effect_ui(fdiff, repo_root):
            ui_files.append(fdiff.path)

    if not ui_files:
        return [], []

    required_verifiers = [f"{EMIL_JUDGE_CMD_PREFIX} --ts {path} --json" for path in ui_files]
    is_routine_bypass = bool(_ROUTINE_BYPASS_RE.search(commit_messages or ""))

    if is_routine_bypass:
        finding = {
            "rule_id": "H-UI-01",
            "severity": "blocking",
            "file": ui_files[0],
            "line": None,
            "message": (
                f"Commit/PR uses `routine:` bypass prefix on UI-touching diff ({', '.join(ui_files)}). "
                "UI surfaces cannot skip design and progressive-disclosure review."
            ),
            "evidence": [f"ui_file: {p}" for p in ui_files] + ["commit_prefix: routine:"],
            "remediation": (
                "Remove the `routine:` prefix, inspect desktop + mobile (390x844) layout for "
                f"progressive disclosure, and run: {required_verifiers[0]}"
            ),
        }
    else:
        finding = {
            "rule_id": "H-UI-01",
            "severity": "advisory",
            "file": ui_files[0],
            "line": None,
            "message": (
                f"UI surface touched ({', '.join(ui_files)}). Run Emil UI verification and "
                "check progressive disclosure on desktop + mobile (390x844)."
            ),
            "evidence": [f"ui_file: {p}" for p in ui_files],
            "remediation": f"Run required verifier(s): {'; '.join(required_verifiers)}",
        }

    return [finding], required_verifiers


def evaluate_diff(
    diff_text: str,
    commit_messages: str = "",
    *,
    repo_has_downstream_layers: bool | None = None,
    repo_root: str | Path | None = None,
) -> dict[str, Any]:
    """Evaluate a unified diff and commit/PR messages against all four seam protocol rules."""
    resolved_root = Path(repo_root).resolve() if repo_root is not None else None
    if repo_has_downstream_layers is None and resolved_root is not None:
        repo_has_downstream_layers = _detect_repo_has_downstream_layers(resolved_root)

    files = parse_diff(diff_text)
    exemptions = parse_trailers(commit_messages)

    changed_files = [f.path for f in files]
    layer_order = ["packages", "shared", "domain", "api", "features", "apps", "src", "tests", "docs", "other"]
    present_layers = {_classify_layer(p) for p in changed_files}
    changed_layers = [layer for layer in layer_order if layer in present_layers]

    findings: list[dict[str, Any]] = []
    findings.extend(_check_h_seam_01(files, exemptions, repo_has_downstream_layers))
    findings.extend(_check_h_test_01(files, exemptions))
    findings.extend(_check_h_eff_01(files))
    ui_findings, required_verifiers = _check_h_ui_01(files, commit_messages, resolved_root)
    findings.extend(ui_findings)

    blocking_count = sum(1 for f in findings if f["severity"] == "blocking")
    advisory_count = sum(1 for f in findings if f["severity"] == "advisory")

    return {
        "passed": blocking_count == 0,
        "findings": findings,
        "required_verifiers": required_verifiers,
        "changed_layers": changed_layers,
        "changed_files": changed_files,
        "exemptions": exemptions,
        "summary": {
            "blocking": blocking_count,
            "advisory": advisory_count,
            "total": len(findings),
        },
    }


def _git_out(repo: Path, args: list[str]) -> str:
    proc = subprocess.run(
        ["git", "-C", str(repo), *args],
        text=True,
        capture_output=True,
        check=False,
    )
    if proc.returncode != 0:
        raise RuntimeError(proc.stderr.strip() or f"git {' '.join(args)} exited with {proc.returncode}")
    return proc.stdout


def _resolve_base_ref(repo: Path, base: str | None) -> str:
    if base:
        return base
    for candidate in ("origin/main", "main", "origin/master", "master", "HEAD~1"):
        proc = subprocess.run(
            ["git", "-C", str(repo), "rev-parse", "--verify", "--quiet", candidate],
            text=True,
            capture_output=True,
            check=False,
        )
        if proc.returncode == 0:
            return candidate
    raise RuntimeError("Could not resolve a default base ref; pass --base <git-ref> explicitly.")


def evaluate_repo(
    repo: str | Path,
    *,
    base: str | None = None,
    working_tree: bool = False,
    extra_commit_messages: str = "",
    repo_has_downstream_layers: bool | None = None,
) -> dict[str, Any]:
    """Inspect a git repository (branch merge-base..HEAD or working tree) and run the gate."""
    repo_path = Path(repo).resolve()
    commit_messages_parts: list[str] = []

    if working_tree:
        diff_text = _git_out(repo_path, ["diff", "--unified=3", "HEAD"])
    else:
        resolved_base = _resolve_base_ref(repo_path, base)
        merge_base = _git_out(repo_path, ["merge-base", resolved_base, "HEAD"]).strip()
        diff_text = _git_out(repo_path, ["diff", "--unified=3", f"{merge_base}...HEAD"])
        git_log = _git_out(repo_path, ["log", "--format=%B", f"{merge_base}..HEAD"])
        if git_log.strip():
            commit_messages_parts.append(git_log.strip())

    if extra_commit_messages.strip():
        commit_messages_parts.append(extra_commit_messages.strip())

    return evaluate_diff(
        diff_text,
        "\n\n".join(commit_messages_parts),
        repo_has_downstream_layers=repo_has_downstream_layers,
        repo_root=repo_path,
    )


def format_report(report: dict[str, Any]) -> str:
    """Format a human-readable summary of a seam protocol report."""
    status = "PASS" if report["passed"] else "FAIL"
    layers = ", ".join(report["changed_layers"]) or "none"
    lines = [
        f"Seam Protocol Gate: {status} "
        f"(blocking={report['summary']['blocking']}, advisory={report['summary']['advisory']}, layers=[{layers}])"
    ]
    for finding in report["findings"]:
        loc = finding["file"]
        if finding.get("line"):
            loc = f"{loc}:{finding['line']}"
        lines.append(f"- [{finding['severity'].upper()}] {finding['rule_id']} ({loc}): {finding['message']}")
        for ev in finding.get("evidence", [])[:4]:
            lines.append(f"    evidence: {ev}")
        lines.append(f"    fix: {finding['remediation']}")
    if report["required_verifiers"]:
        lines.append("Required verifiers:")
        for cmd in report["required_verifiers"]:
            lines.append(f"  - {cmd}")
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="BloodSpark-inspired monorepo seam & quality verification gate.")
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--repo", type=Path, help="Git repository path to inspect.")
    source.add_argument("--diff-file", type=Path, help="Path to a unified diff / patch file.")

    parser.add_argument("--base", default=None, help="Base git ref for merge-base diff (used with --repo).")
    parser.add_argument(
        "--working-tree",
        action="store_true",
        help="Inspect working-tree diff against HEAD instead of merge-base...HEAD (used with --repo).",
    )
    parser.add_argument(
        "--commit-message",
        default="",
        help="Commit message or PR body text (appended to git log when --repo is used).",
    )
    parser.add_argument(
        "--commit-messages-file",
        type=Path,
        default=None,
        help="File containing commit messages or PR body text.",
    )
    layout = parser.add_mutually_exclusive_group()
    layout.add_argument(
        "--has-downstream-layers",
        action="store_true",
        help="Hint that the repository has downstream apps/ or features/ layers.",
    )
    layout.add_argument(
        "--single-package-repo",
        action="store_true",
        help="Hint that the repository is single-package with no apps/ or features/ layout.",
    )
    parser.add_argument("--json", action="store_true", help="Emit structured JSON report.")

    args = parser.parse_args(argv)

    layout_hint: bool | None = None
    if args.has_downstream_layers:
        layout_hint = True
    elif args.single_package_repo:
        layout_hint = False

    msg_parts: list[str] = []
    if args.commit_message:
        msg_parts.append(args.commit_message)
    if args.commit_messages_file is not None:
        msg_parts.append(args.commit_messages_file.read_text(encoding="utf-8"))
    extra_messages = "\n\n".join(msg_parts)

    if args.repo is not None:
        report = evaluate_repo(
            args.repo,
            base=args.base,
            working_tree=args.working_tree,
            extra_commit_messages=extra_messages,
            repo_has_downstream_layers=layout_hint,
        )
    else:
        diff_text = args.diff_file.read_text(encoding="utf-8")
        report = evaluate_diff(
            diff_text,
            extra_messages,
            repo_has_downstream_layers=layout_hint,
        )

    if args.json:
        print(json.dumps(report, indent=2, ensure_ascii=False))
    else:
        print(format_report(report))

    return 0 if report["passed"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
