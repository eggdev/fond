#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = ["yt-dlp==2026.10.26", "imageio-ffmpeg==0.6.0"]
# ///
"""Download the Loom exercise clips of the mobility bundle.

Reads data/sources/mobility-bundle/videos.json (provider loom only; the YouTube
follow-along videos are not downloaded). For each clip it takes the smallest
rendition that is at least 720 pixels high (Loom offers one that is exactly
720 high) and saves it as videos/<loom_id>.mp4. A clip that only comes larger
than 800 high is re-encoded to 720 high (H.264). Audio is kept when present.

yt-dlp does the download and the ffmpeg binary from imageio-ffmpeg joins the
HLS parts and probes the result; uv installs both for this script only. No
cookies, no login. One clip at a time, a pause between clips, retries with
backoff. A clip that is already complete is skipped, unless --refresh is given.

Run:  uv run scripts/fetch_mobility_videos.py [--limit N] [--only ID ...] [--refresh]
Writes videos/manifest.json: per clip file, bytes, duration, width, height,
has_audio, status and error.
"""
import argparse
import json
import re
import shutil
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

import imageio_ffmpeg

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "data" / "sources" / "mobility-bundle"
VIDEOS = SOURCE / "videos"
MANIFEST = VIDEOS / "manifest.json"
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
PAUSE_S = 1.0
MAX_TRIES = 4
TARGET_HEIGHT = 720
# Above this height a download is re-encoded to TARGET_HEIGHT.
MAX_HEIGHT = 800
# Smallest video at least 720 high. Some clips store video and audio as separate
# streams, others as one file; the selector covers both, then any rendition at all.
FORMAT = "bv*[height>=720]+ba/b[height>=720]/bv*[height>=720]/bv*+ba/b"
SORT = "+res"


def now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def probe(path: Path) -> dict:
    """Duration, size and streams from ffmpeg's own report (this build has no ffprobe)."""
    result = subprocess.run([FFMPEG, "-hide_banner", "-i", str(path)], capture_output=True, text=True)
    report = result.stderr
    info = {"duration_s": None, "width": None, "height": None, "has_audio": False,
            "video_codec": None, "audio_codec": None, "color": None}
    if match := re.search(r"Duration: (\d+):(\d+):(\d+(?:\.\d+)?)", report):
        h, m, s = match.groups()
        info["duration_s"] = round(int(h) * 3600 + int(m) * 60 + float(s), 3)
    if match := re.search(r"Stream #\S+.*?: Video: (\w+)[^\n]*?, (\d{2,5})x(\d{2,5})", report):
        info["video_codec"], info["width"], info["height"] = match.group(1), int(match.group(2)), int(match.group(3))
    if match := re.search(r"Video: [^\n]*?\((?:tv|pc), ([^)]*)\)", report):
        info["color"] = match.group(1)
    if match := re.search(r"Stream #\S+.*?: Audio: (\w+)", report):
        info["has_audio"], info["audio_codec"] = True, match.group(1)
    return info


def download(loom_id: str, temp: Path) -> Path:
    """One download attempt into temp; returns the file. Raises on failure."""
    if temp.exists():
        shutil.rmtree(temp)
    temp.mkdir(parents=True)
    command = [sys.executable, "-m", "yt_dlp", "--no-cookies", "--no-cache-dir", "--no-playlist",
               "--quiet", "--no-warnings", "--no-progress", "--ffmpeg-location", FFMPEG,
               "-f", FORMAT, "-S", SORT, "--merge-output-format", "mp4",
               "-o", str(temp / f"{loom_id}.%(ext)s"), f"https://www.loom.com/share/{loom_id}"]
    result = subprocess.run(command, capture_output=True, text=True, timeout=600)
    files = [p for p in temp.iterdir() if p.suffix in (".mp4", ".mkv", ".webm", ".mov")]
    if result.returncode != 0 or not files:
        raise RuntimeError((result.stderr or result.stdout or "no file written").strip().splitlines()[-1][:300])
    return files[0]


def reencode(source: Path, target: Path) -> None:
    command = [FFMPEG, "-hide_banner", "-loglevel", "error", "-y", "-i", str(source),
               "-vf", f"scale=-2:{TARGET_HEIGHT}", "-c:v", "libx264", "-preset", "medium", "-crf", "22",
               "-c:a", "copy", "-movflags", "+faststart", str(target)]
    subprocess.run(command, check=True, capture_output=True, timeout=900)


def fetch_one(loom_id: str, expected_s: float | None) -> dict:
    temp = VIDEOS / ".tmp" / loom_id
    target = VIDEOS / f"{loom_id}.mp4"
    error = None
    for attempt in range(MAX_TRIES):
        try:
            downloaded = download(loom_id, temp)
            info = probe(downloaded)
            if not info["height"] or not info["duration_s"]:
                raise RuntimeError("the downloaded file has no readable video stream")
            if info["height"] > MAX_HEIGHT:
                reencode(downloaded, target)
            else:
                downloaded.replace(target)
            shutil.rmtree(temp, ignore_errors=True)
            info = probe(target)
            diff = round(info["duration_s"] - expected_s, 2) if expected_s is not None else None
            return {"file": f"videos/{target.name}", "bytes": target.stat().st_size, **info,
                    "metadata_duration_s": expected_s, "duration_diff_s": diff,
                    "status": "ok", "error": None, "fetched_at": now()}
        except (RuntimeError, subprocess.SubprocessError, OSError) as exc:
            error = f"{type(exc).__name__}: {exc}"
            print(f"  {loom_id}: try {attempt + 1} failed: {error}")
            # Answers that will not change on a retry.
            if re.search(r"format is not available|not found|private|404", error, re.I):
                break
            if attempt < MAX_TRIES - 1:
                time.sleep(5 * 2 ** attempt)
    shutil.rmtree(temp, ignore_errors=True)
    return {"file": None, "bytes": None, "duration_s": None, "width": None, "height": None, "has_audio": None,
            "metadata_duration_s": expected_s, "duration_diff_s": None,
            "status": "error", "error": error, "fetched_at": now()}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--limit", type=int, help="fetch at most this many clips (for a trial run)")
    parser.add_argument("--only", nargs="+", metavar="ID", help="fetch only these Loom ids")
    parser.add_argument("--refresh", action="store_true", help="download again even when a clip is complete")
    args = parser.parse_args()

    videos = [v for v in json.loads((SOURCE / "videos.json").read_text()) if v["provider"] == "loom"]
    if args.only:
        videos = [v for v in videos if v["id"] in set(args.only)]
    VIDEOS.mkdir(parents=True, exist_ok=True)
    manifest = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {}

    fetched = skipped = failed = 0
    for video in videos:
        if args.limit is not None and fetched + failed >= args.limit:
            break
        loom_id = video["id"]
        entry = manifest.get(loom_id) or {}
        target = VIDEOS / f"{loom_id}.mp4"
        complete = entry.get("status") == "ok" and target.exists() and target.stat().st_size == entry.get("bytes")
        if complete and not args.refresh:
            skipped += 1
            continue
        print(f"{loom_id}: downloading ({fetched + failed + 1})")
        manifest[loom_id] = fetch_one(loom_id, video.get("duration_s"))
        # Written after every clip, so an interrupted run loses nothing.
        MANIFEST.write_text(json.dumps(dict(sorted(manifest.items())), indent=1) + "\n")
        if manifest[loom_id]["status"] == "ok":
            fetched += 1
        else:
            failed += 1
        time.sleep(PAUSE_S)
    shutil.rmtree(VIDEOS / ".tmp", ignore_errors=True)

    ok = [e for e in manifest.values() if e["status"] == "ok"]
    off = [(i, e["duration_diff_s"]) for i, e in manifest.items()
           if e["status"] == "ok" and e["duration_diff_s"] is not None and abs(e["duration_diff_s"]) > 1]
    print(f"{fetched} downloaded, {skipped} already complete, {failed} failed; "
          f"{len(ok)} clips in the manifest, {sum(e['bytes'] for e in ok)} bytes")
    print(f"sizes: {sorted({(e['width'], e['height']) for e in ok})}; with audio: {sum(1 for e in ok if e['has_audio'])}")
    for loom_id, diff in off:
        print(f"  {loom_id}: duration differs from the metadata by {diff} s")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
