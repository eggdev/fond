#!/usr/bin/env python3
"""Make a complete raw copy of a public Notion page tree.

The script asks Notion's own data endpoint (www.notion.so/api/v3) for records,
the same way the public web page does. It needs no login and sends no cookies.
It walks down from the root page: every block, every database (collection),
every view, every database row and everything below the rows. It also follows
links to other Notion pages, but only into the workspaces ("spaces") that the
tree itself uses.

Every response is cached in OUT/_cache/ as it arrives, so a rerun does not ask
again for what it has, and an interrupted run continues where it stopped. A
request that failed (network error, server error) is asked again on the next
run; --refresh starts with an empty cache.

Run:  python3 -I scripts/fetch_notion_source.py ROOT_PAGE_ID --out DIR [--refresh]

Writes into DIR:
  blocks.jsonl            one block record per line, sorted by id
  collections.json        database records, sorted by id
  collection_views.json   view records, sorted by id
  queries/<id>.json       the ordered row ids of each database, and its groups
  manifest.json           what was fetched, counts, and what could not be fetched
"""
import argparse
import json
import re
import sys
import time
import urllib.error
import urllib.request
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

API = "https://www.notion.so/api/v3/"
# A generic browser user agent. Nothing that identifies the owner or the project.
HEADERS = {"content-type": "application/json", "user-agent": "Mozilla/5.0"}
PAUSE_S = 0.3
BATCH = 80
MAX_TRIES = 6
# High enough for any database in this source; the script checks the count.
ROW_LIMIT = 10000
TABLES = ("block", "collection", "collection_view")
HEX32_RE = re.compile(r"[0-9a-f]{32}$")


def dashed(raw: str) -> str:
    """Notion ids appear with and without dashes; use the dashed form everywhere."""
    hex_id = raw.replace("-", "").lower()
    return f"{hex_id[:8]}-{hex_id[8:12]}-{hex_id[12:16]}-{hex_id[16:20]}-{hex_id[20:]}"


def now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def post(name: str, body: dict) -> dict:
    """One request, with a pause before it and backoff on errors and on HTTP 429."""
    data = json.dumps(body).encode()
    for attempt in range(MAX_TRIES):
        time.sleep(PAUSE_S)
        request = urllib.request.Request(API + name, data=data, headers=HEADERS)
        try:
            with urllib.request.urlopen(request, timeout=60) as response:
                return json.load(response)
        except urllib.error.HTTPError as error:
            # Other 4xx answers mean the request itself is wrong; retrying will not help.
            if error.code != 429 and error.code < 500:
                raise
            wait = float(error.headers.get("retry-after") or 2 ** attempt * 2)
        except (urllib.error.URLError, TimeoutError, ConnectionError) as error:
            wait = 2 ** attempt * 2
            print(f"  network error {error}; retry in {wait:.0f} s", file=sys.stderr)
        if attempt == MAX_TRIES - 1:
            raise RuntimeError(f"{name} failed after {MAX_TRIES} tries")
        time.sleep(wait)
    raise AssertionError("unreachable")


def unwrap(raw: dict) -> tuple[dict | None, str | None]:
    """Records come as {value: {value: record, role}} or {value: record, role}."""
    outer = raw.get("value")
    if isinstance(outer, dict) and "value" in outer and "id" not in outer:
        return outer.get("value"), outer.get("role")
    return outer, raw.get("role")


class Cache:
    """Append-only JSON lines files. A partial last line (from a crash) is skipped."""

    def __init__(self, directory: Path, refresh: bool):
        directory.mkdir(parents=True, exist_ok=True)
        self.records_path = directory / "records.jsonl"
        self.queries_path = directory / "queries.jsonl"
        if refresh:
            for path in (self.records_path, self.queries_path):
                path.unlink(missing_ok=True)
        self.records = {}  # (table, id, space) -> entry
        self.queries = {}  # (collection id, view id, kind) -> entry
        for line in self._lines(self.records_path):
            self.records[(line["table"], line["id"], line["space_tried"])] = line
        for line in self._lines(self.queries_path):
            self.queries[(line["collection_id"], line["view_id"], line["kind"])] = line

    @staticmethod
    def _lines(path: Path):
        if not path.exists():
            return
        for text in path.read_text().splitlines():
            try:
                yield json.loads(text)
            except json.JSONDecodeError:
                continue

    def add_record(self, entry: dict) -> None:
        self.records[(entry["table"], entry["id"], entry["space_tried"])] = entry
        with self.records_path.open("a") as file:
            file.write(json.dumps(entry, ensure_ascii=False) + "\n")

    def add_query(self, entry: dict) -> None:
        self.queries[(entry["collection_id"], entry["view_id"], entry["kind"])] = entry
        with self.queries_path.open("a") as file:
            file.write(json.dumps(entry, ensure_ascii=False) + "\n")


def fetch_records(cache: Cache, wanted: list[tuple[str, str, str]]) -> None:
    """Fetch (table, id, space) pointers that are not in the cache, BATCH at a time."""
    # A cached network error is asked again; a cached "no record" answer is kept until --refresh.
    todo = [key for key in wanted if key not in cache.records or cache.records[key]["error"]]
    for start in range(0, len(todo), BATCH):
        chunk = todo[start:start + BATCH]
        print(f"  fetching {len(chunk)} records ({start + len(chunk)} of {len(todo)})")
        # The root's space is not known before the first answer; send no spaceId then.
        body = {"requests": [{"pointer": {"table": t, "id": i, **({"spaceId": s} if s else {})}, "version": -1}
                             for t, i, s in chunk]}
        try:
            record_map = post("syncRecordValuesMain", body).get("recordMap", {})
            error = None
        except Exception as exc:  # noqa: BLE001 - recorded in the manifest, not hidden
            record_map, error = {}, f"{type(exc).__name__}: {exc}"
        fetched_at = now()
        for table, record_id, space in chunk:
            raw = record_map.get(table, {}).get(record_id)
            cache.add_record({
                "table": table, "id": record_id, "space_tried": space,
                "fetched_at": fetched_at, "raw": raw, "error": error,
            })


def text_links(properties: dict) -> list[tuple[str, str | None]]:
    """Page ids mentioned in rich text: page mentions and links to notion pages."""
    found = []
    for value in (properties or {}).values():
        if not isinstance(value, list):
            continue
        for chunk in value:
            if not isinstance(chunk, list) or len(chunk) < 2:
                continue
            for decoration in chunk[1]:
                if not isinstance(decoration, list) or not decoration:
                    continue
                if decoration[0] == "p" and len(decoration) > 1:
                    found.append((dashed(decoration[1]), decoration[2] if len(decoration) > 2 else None))
                elif decoration[0] == "a" and len(decoration) > 1 and isinstance(decoration[1], str):
                    href = decoration[1]
                    if href.startswith("/") or "notion.so" in href or "notion.site" in href or "notion.com" in href:
                        # The page id is the last 32 hex digits of the path; a title slug may precede it.
                        path = href.split("?")[0].split("#")[0].rstrip("/").rsplit("/", 1)[-1].replace("-", "")
                        if HEX32_RE.search(path):
                            found.append((dashed(path[-32:]), None))
    return found


def pointers(value) -> list[dict]:
    """Every {id, table, spaceId} pointer object anywhere inside a format dict."""
    found = []
    if isinstance(value, dict):
        if isinstance(value.get("id"), str) and value.get("table") in TABLES:
            found.append(value)
        for key, item in value.items():
            # copied_from_pointer names the template a block was copied from, not its content.
            if not key.startswith("copied_from"):
                found.extend(pointers(item))
    elif isinstance(value, list):
        for item in value:
            found.extend(pointers(item))
    return found


def query_body(collection: dict, view: dict, reducers: dict) -> dict:
    # The collection and the view can live in different spaces; each pointer needs its own.
    return {
        "source": {"type": "collection", "id": collection["id"], "spaceId": collection["space_id"]},
        "collectionView": {"id": view["id"], "spaceId": view["space_id"]},
        "loader": {"type": "reducer", "reducers": reducers, "sort": [], "searchQuery": "", "userTimeZone": "UTC"},
    }


def run_query(cache: Cache, collection: dict, view: dict, kind: str) -> dict:
    key = (collection["id"], view["id"], kind)
    if key in cache.queries and not cache.queries[key]["error"]:
        return cache.queries[key]
    if kind == "all":
        # No filter and no grouping: every row of the database, plus the server's own count.
        reducers = {
            "results": {"type": "results", "limit": ROW_LIMIT},
            "total": {"type": "aggregation", "aggregation": {"aggregator": "count"}},
        }
    else:
        fmt = view.get("format") or {}
        # Show hidden groups too, so that no row is left out of the group listing.
        preference = [{**group, "hidden": False} for group in fmt.get("collection_groups", [])]
        reducers = {"groups": {
            "type": "groups", "version": "v2",
            "groupBy": fmt["collection_group_by"], "groupSortPreference": preference, "limit": ROW_LIMIT,
            "aggregation": {"type": "independent", "groupAggregation": {"aggregator": "count"}},
            "blockResults": {"type": "independent", "defaultLimit": ROW_LIMIT, "loadContentCover": False, "groupOverrides": {}},
        }}
    print(f"  query {kind} rows of collection {collection['id']} via view {view['id']}")
    entry = {"collection_id": collection["id"], "view_id": view["id"], "kind": kind, "fetched_at": now()}
    try:
        entry["result"] = post("queryCollection", query_body(collection, view, reducers)).get("result")
        entry["error"] = None
    except Exception as exc:  # noqa: BLE001 - recorded in the manifest
        entry["result"], entry["error"] = None, f"{type(exc).__name__}: {exc}"
    cache.add_query(entry)
    return entry


def crawl(root_id: str, cache: Cache) -> dict:
    """Walk the tree. Returns records, queries and problems found on the way."""
    records = {}  # (table, id) -> stored record
    tried = {}  # (table, id) -> spaces tried so far
    pending = {("block", root_id): [None]}  # None: the space is not known yet
    spaces: list[str] = []  # spaces that belong to this tree, in order of discovery
    skipped = []  # links that point outside the tree's spaces
    unfetchable = {}
    queries = {}
    via = {}  # (table, id) -> how it was found, for the manifest

    def want(table: str, record_id: str, space: str | None, reason: str, structural: bool) -> None:
        key = (table, dashed(record_id))
        if key in records or key in pending or key in unfetchable:
            return
        if space and space not in spaces:
            if not structural:
                skipped.append({"table": table, "id": key[1], "space_id": space, "found_in": reason})
                return
            spaces.append(space)
        pending[key] = [space]
        via[key] = reason

    while pending:
        # Resolve the space for each pointer: the given one, else every space we know, in turn.
        wanted = []
        for (table, record_id), hints in list(pending.items()):
            options = [s for s in hints if s] or spaces or [None]
            options += [s for s in spaces if s not in options]
            done = tried.setdefault((table, record_id), [])
            left = [s for s in options if s not in done]
            if not left:
                unfetchable[(table, record_id)] = {
                    "table": table, "id": record_id, "found_in": via.get((table, record_id)),
                    "reason": f"the server returned no content for it (tried spaces {done}); probably deleted or not shared",
                }
                del pending[(table, record_id)]
                continue
            done.append(left[0])
            wanted.append((table, record_id, left[0] or ""))
        if not wanted:
            break
        fetch_records(cache, wanted)
        for table, record_id, space in wanted:
            entry = cache.records[(table, record_id, space)]
            value, role = unwrap(entry["raw"]) if entry["raw"] else (None, None)
            if not value or not value.get("id"):
                if entry["error"]:
                    unfetchable[(table, record_id)] = {"table": table, "id": record_id, "reason": entry["error"],
                                                       "found_in": via.get((table, record_id))}
                    del pending[(table, record_id)]
                continue  # try the next space on the next round
            del pending[(table, record_id)]
            record_space = value.get("space_id") or (entry["raw"] or {}).get("spaceId") or space
            if record_space not in spaces:
                if spaces:  # the root defines the first space; anything else outside is skipped
                    skipped.append({"table": table, "id": record_id, "space_id": record_space,
                                    "found_in": via.get((table, record_id))})
                    continue
                spaces.append(record_space)
            extra = {k: v for k, v in entry["raw"].items() if k not in ("value", "spaceId", "role")}
            records[(table, record_id)] = {
                "id": record_id, "table": table, "space_id": record_space, "role": role,
                "fetched_at": entry["fetched_at"], "value": value, **({"extra": extra} if extra else {}),
            }
            discover(table, value, record_space, want)

        if not pending:
            # Rows of each database come from a query, not from a content list.
            for (table, collection_id), record in sorted(records.items()):
                if table != "collection" or collection_id in queries:
                    continue
                views = [r for (t, _), r in sorted(records.items()) if t == "collection_view"
                         and view_collection(r["value"], records) == collection_id]
                if not views:
                    continue
                collection = {"id": collection_id, "space_id": record["space_id"]}
                queries[collection_id] = query_rows(cache, collection, views)
                for row_id in queries[collection_id]["row_ids"]:
                    want("block", row_id, record["space_id"], f"row of collection {collection_id}", True)
    return {"records": records, "queries": queries, "unfetchable": list(unfetchable.values()),
            "skipped": skipped, "spaces": spaces}


def view_collection(view: dict, records: dict) -> str | None:
    pointer = (view.get("format") or {}).get("collection_pointer")
    if pointer:
        return dashed(pointer["id"])
    # Older views have no pointer; their parent block names the collection.
    parent = records.get(("block", view.get("parent_id")))
    if parent and parent["value"].get("collection_id"):
        return dashed(parent["value"]["collection_id"])
    return None


def discover(table: str, value: dict, space: str, want) -> None:
    """Queue everything a record points to."""
    record_id = value["id"]
    if table == "block":
        for child in value.get("content") or []:
            want("block", child, space, f"content of {record_id}", True)
        for view_id in value.get("view_ids") or []:
            want("collection_view", view_id, space, f"view of {record_id}", True)
        if value.get("collection_id"):
            pointer = (value.get("format") or {}).get("collection_pointer") or {}
            want("collection", value["collection_id"], pointer.get("spaceId") or space, f"collection of {record_id}", True)
        for page_id, page_space in text_links(value.get("properties")):
            want("block", page_id, page_space, f"link in {record_id}", False)
    elif table == "collection":
        for template_id in value.get("template_pages") or []:
            want("block", template_id, space, f"template of {record_id}", True)
    for pointer in pointers(value.get("format")):
        structural = table == "collection_view" or value.get("type") in ("collection_view", "collection_view_page")
        want(pointer["table"], pointer["id"], pointer.get("spaceId"), f"pointer in {record_id}", structural)


def query_rows(cache: Cache, collection: dict, views: list[dict]) -> dict:
    """Ordered row ids of one database, and the groups of each grouped view."""
    first = {"id": views[0]["id"], "space_id": views[0]["space_id"]}
    entry = run_query(cache, collection, first, "all")
    out = {"collection_id": collection["id"], "space_id": collection["space_id"], "view_id": first["id"],
           "fetched_at": entry["fetched_at"], "row_ids": [], "total": None, "has_more": None,
           "error": entry["error"], "groups": []}
    if entry["result"]:
        reducers = entry["result"].get("reducerResults", {})
        out["row_ids"] = [dashed(i) for i in reducers.get("results", {}).get("blockIds", [])]
        out["has_more"] = reducers.get("results", {}).get("hasMore")
        out["total"] = (reducers.get("total", {}).get("aggregationResult") or {}).get("value")
    for view in views:
        if not (view["value"].get("format") or {}).get("collection_group_by"):
            continue
        grouped = run_query(cache, collection, {**view["value"], "space_id": view["space_id"]}, "groups")
        listing = {"view_id": view["id"], "group_by": view["value"]["format"]["collection_group_by"],
                   "error": grouped["error"], "groups": []}
        result = ((grouped["result"] or {}).get("reducerResults") or {}).get("groups") or {}
        counts = result.get("aggregationResults", {})
        for group in result.get("results", []):
            value = group["value"]
            key = f"{value.get('type')}:{value.get('value', '')}" if "value" in value else value.get("type")
            block_results = result.get("blockResults", {}).get(key) or {}
            listing["groups"].append({
                "value": value,
                "row_ids": [dashed(i) for i in block_results.get("blockIds", [])],
                "has_more": block_results.get("hasMore"),
                "count": ((counts.get(key) or {}).get("aggregationResult") or {}).get("value"),
            })
        out["groups"].append(listing)
    return out


def write_outputs(out: Path, root_id: str, crawl_result: dict, started: str) -> list[str]:
    records = crawl_result["records"]
    by_table = {table: sorted((r for (t, _), r in records.items() if t == table), key=lambda r: r["id"])
                for table in TABLES}
    with (out / "blocks.jsonl").open("w") as file:
        for record in by_table["block"]:
            file.write(json.dumps(record, ensure_ascii=False, sort_keys=True) + "\n")
    (out / "collections.json").write_text(json.dumps(by_table["collection"], indent=1, ensure_ascii=False, sort_keys=True) + "\n")
    (out / "collection_views.json").write_text(json.dumps(by_table["collection_view"], indent=1, ensure_ascii=False, sort_keys=True) + "\n")
    query_dir = out / "queries"
    query_dir.mkdir(exist_ok=True)
    for collection_id, query in crawl_result["queries"].items():
        (query_dir / f"{collection_id}.json").write_text(json.dumps(query, indent=1, ensure_ascii=False) + "\n")

    # Completeness check: every child and every row is present or listed as unfetchable.
    known = {r["id"] for r in by_table["block"]}
    explained = {u["id"] for u in crawl_result["unfetchable"]} | {s["id"] for s in crawl_result["skipped"]}
    problems = []
    for record in by_table["block"]:
        for child in record["value"].get("content") or []:
            if child not in known and child not in explained:
                problems.append(f"child {child} of block {record['id']} is missing")
    for query in crawl_result["queries"].values():
        for row_id in query["row_ids"]:
            if row_id not in known and row_id not in explained:
                problems.append(f"row {row_id} of collection {query['collection_id']} is missing")
        if query["error"]:
            problems.append(f"query of collection {query['collection_id']} failed: {query['error']}")
        elif query["has_more"] or query["total"] != len(query["row_ids"]):
            problems.append(f"collection {query['collection_id']}: got {len(query['row_ids'])} rows, server count {query['total']}")
        for listing in query["groups"]:
            grouped = {i for g in listing["groups"] for i in g["row_ids"]}
            if listing["error"]:
                problems.append(f"grouped query of view {listing['view_id']} failed: {listing['error']}")
            elif any(g["has_more"] for g in listing["groups"]):
                problems.append(f"view {listing['view_id']}: a group has more rows than were returned")
            elif grouped - set(query["row_ids"]):
                problems.append(f"view {listing['view_id']}: grouped rows that are not in the full row list")

    fetch_times = sorted(r["fetched_at"] for r in records.values())
    manifest = {
        "root_id": root_id,
        "source_url": f"https://www.notion.so/{root_id.replace('-', '')}",
        "run_at": started,
        "finished_at": now(),
        "records_fetched_between": [fetch_times[0], fetch_times[-1]] if fetch_times else None,
        "spaces": crawl_result["spaces"],
        "counts_by_table": {table: len(rows) for table, rows in by_table.items()},
        "counts_by_block_type": dict(sorted(Counter(r["value"].get("type") for r in by_table["block"]).items())),
        "counts_by_space": dict(Counter(r["space_id"] for r in records.values())),
        "collections": [{"id": q["collection_id"], "rows": len(q["row_ids"]), "server_count": q["total"],
                         "grouped_views": [l["view_id"] for l in q["groups"]]} for q in crawl_result["queries"].values()],
        "not_fetchable": crawl_result["unfetchable"],
        "skipped_outside_spaces": crawl_result["skipped"],
        "completeness_problems": problems,
    }
    (out / "manifest.json").write_text(json.dumps(manifest, indent=1, ensure_ascii=False) + "\n")
    return problems


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("root_id", help="Notion page id of the root page, with or without dashes")
    parser.add_argument("--out", required=True, type=Path, help="output directory")
    parser.add_argument("--refresh", action="store_true", help="ignore the cache and fetch everything again")
    args = parser.parse_args()

    started = now()
    root_id = dashed(args.root_id)
    args.out.mkdir(parents=True, exist_ok=True)
    cache = Cache(args.out / "_cache", args.refresh)
    print(f"crawling {root_id} ({len(cache.records)} records and {len(cache.queries)} queries in the cache)")
    result = crawl(root_id, cache)
    problems = write_outputs(args.out, root_id, result, started)

    manifest = json.loads((args.out / "manifest.json").read_text())
    print(f"spaces: {', '.join(result['spaces'])}")
    print(f"records: {manifest['counts_by_table']}")
    print(f"block types: {manifest['counts_by_block_type']}")
    for collection in manifest["collections"]:
        print(f"collection {collection['id']}: {collection['rows']} rows (server count {collection['server_count']})")
    print(f"not fetchable: {len(result['unfetchable'])}; links skipped outside the spaces: {len(result['skipped'])}")
    for item in result["unfetchable"]:
        print(f"  - {item['table']} {item['id']}: {item['reason']} (found in {item['found_in']})")
    for item in result["skipped"]:
        print(f"  - skipped {item['table']} {item['id']} in space {item['space_id']} (found in {item['found_in']})")
    if problems:
        print(f"completeness check: {len(problems)} problems")
        for problem in problems:
            print(f"  - {problem}")
        return 1
    print("completeness check: every child and every row is present or explained")
    return 0


if __name__ == "__main__":
    sys.exit(main())
