#!/usr/bin/env python3
"""Save metadata for every video that the raw Notion copy links to.

Reads RAW/blocks.jsonl (written by fetch_notion_source.py) and finds every Loom
and YouTube video: video blocks and links in text. For each unique video it
asks the provider's public oEmbed endpoint for the title, duration, size and
thumbnail link, and saves the answer as RAW/loom/<id>.json or
RAW/youtube/<id>.json. It never downloads a video file.

A file that already holds a good answer is not fetched again, unless --refresh
is given. A failed request is saved too, with the reason, and retried on the
next run.

Run:  python3 -I scripts/fetch_video_metadata.py data/sources/mobility-bundle/raw [--refresh]
"""
import argparse
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

HEADERS = {"user-agent": "Mozilla/5.0"}
PAUSE_S = 0.3
MAX_TRIES = 5
LOOM_RE = re.compile(r"loom\.com/(?:share|embed)/([0-9a-f]{32})")
YOUTUBE_RE = re.compile(r"(?:youtu\.be/|youtube\.com/(?:watch\?(?:.*&)?v=|embed/|shorts/|live/))([A-Za-z0-9_-]{11})")
PROVIDERS = {
    # The share link carries no sid parameter: that id tracks the person who shared it.
    "loom": ("https://www.loom.com/share/{id}", "https://www.loom.com/v1/oembed?url={url}"),
    "youtube": ("https://www.youtube.com/watch?v={id}", "https://www.youtube.com/oembed?format=json&url={url}"),
}


def now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def rich_text_urls(properties: dict) -> list[str]:
    urls = []
    for value in (properties or {}).values():
        if not isinstance(value, list):
            continue
        for chunk in value:
            if isinstance(chunk, list) and chunk:
                urls.append(chunk[0] if isinstance(chunk[0], str) else "")
                for decoration in chunk[1] if len(chunk) > 1 else []:
                    if isinstance(decoration, list) and len(decoration) > 1 and decoration[0] == "a":
                        urls.append(decoration[1])
    return urls


def find_videos(blocks_path: Path) -> dict[tuple[str, str], int]:
    """(provider, id) -> number of blocks that link to it."""
    found: dict[tuple[str, str], int] = {}
    for line in blocks_path.read_text().splitlines():
        block = json.loads(line)["value"]
        texts = rich_text_urls(block.get("properties")) + [(block.get("format") or {}).get("display_source") or ""]
        ids = set()
        for text in texts:
            ids |= {("loom", m) for m in LOOM_RE.findall(text)}
            ids |= {("youtube", m) for m in YOUTUBE_RE.findall(text)}
        for key in ids:
            found[key] = found.get(key, 0) + 1
    return found


def get_json(url: str) -> tuple[int | None, dict | None, str | None]:
    """Returns (HTTP status, JSON body, error). Retries on 429 and server errors."""
    for attempt in range(MAX_TRIES):
        time.sleep(PAUSE_S)
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=HEADERS), timeout=30) as response:
                return response.status, json.load(response), None
        except urllib.error.HTTPError as error:
            if error.code != 429 and error.code < 500:
                return error.code, None, f"HTTP {error.code}"
            wait = float(error.headers.get("retry-after") or 2 ** attempt * 2)
            last = (error.code, f"HTTP {error.code}")
        except (urllib.error.URLError, TimeoutError, ConnectionError, json.JSONDecodeError) as error:
            wait = 2 ** attempt * 2
            last = (None, f"{type(error).__name__}: {error}")
        time.sleep(wait)
    return last[0], None, f"{last[1]} after {MAX_TRIES} tries"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("raw", type=Path, help="raw directory with blocks.jsonl")
    parser.add_argument("--refresh", action="store_true", help="fetch again even when a good answer is saved")
    args = parser.parse_args()

    videos = find_videos(args.raw / "blocks.jsonl")
    counts = {"ok": 0, "error": 0, "cached": 0}
    for (provider, video_id), uses in sorted(videos.items()):
        path = args.raw / provider / f"{video_id}.json"
        path.parent.mkdir(exist_ok=True)
        if path.exists() and not args.refresh and json.loads(path.read_text()).get("status") == "ok":
            counts["cached"] += 1
            continue
        share_template, oembed_template = PROVIDERS[provider]
        share_url = share_template.format(id=video_id)
        oembed_url = oembed_template.format(url=urllib.parse.quote(share_url, safe=""))
        status, body, error = get_json(oembed_url)
        record = {
            "provider": provider, "id": video_id, "share_url": share_url, "oembed_url": oembed_url,
            "fetched_at": now(), "status": "ok" if body else "error", "http_status": status, "error": error,
            "blocks_linking": uses, "oembed": body,
        }
        path.write_text(json.dumps(record, indent=1, ensure_ascii=False) + "\n")
        counts["ok" if body else "error"] += 1
        if error:
            print(f"  {provider} {video_id}: {error}")
    by_provider = {p: sum(1 for (q, _) in videos if q == p) for p in PROVIDERS}
    print(f"{len(videos)} unique videos {by_provider}: {counts['ok']} fetched, "
          f"{counts['cached']} already saved, {counts['error']} failed")
    return 1 if counts["error"] else 0


if __name__ == "__main__":
    sys.exit(main())
