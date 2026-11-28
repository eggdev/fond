#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = ["imageio-ffmpeg==0.6.0"]
# ///
"""Make a contact sheet of frames for each downloaded mobility clip.

Reads data/sources/mobility-bundle/videos/ (written by fetch_mobility_videos.py)
and writes frames/<loom_id>.jpg: 12 frames spread evenly over the clip, the
first and last 3% left out (they are often black or blurred), in a grid of 4
columns by 3 rows in time order, left to right and top to bottom. Each frame is
480 pixels wide and shows its time in seconds in the top left corner.
frames/index.json lists, per clip, the frame times, the clip duration and the
image size. Uses no network. A sheet that already exists with the same settings
is skipped, unless --refresh is given.

Run:  uv run scripts/extract_video_frames.py                      all contact sheets
      uv run scripts/extract_video_frames.py --clip ID --count 24 --out DIR
      uv run scripts/extract_video_frames.py --clip ID --times 1.5 3 4.5 --out DIR
The last two forms write single full-size frames of one clip, for a closer look.
"""
import argparse
import json
import shutil
import subprocess
import sys
from pathlib import Path

import imageio_ffmpeg

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "data" / "sources" / "mobility-bundle"
VIDEOS = SOURCE / "videos"
FRAMES = SOURCE / "frames"
INDEX = FRAMES / "index.json"
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
MARGIN = 0.03
FRAME_WIDTH = 480
FONTS = ["/System/Library/Fonts/Supplemental/Arial.ttf", "/System/Library/Fonts/Helvetica.ttc",
         "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", "C:/Windows/Fonts/arial.ttf"]


def frame_times(duration: float, count: int) -> list[float]:
    """count times spread evenly between MARGIN and 1 - MARGIN of the clip."""
    if count == 1:
        return [round(duration / 2, 2)]
    start, end = duration * MARGIN, duration * (1 - MARGIN)
    return [round(start + (end - start) * i / (count - 1), 2) for i in range(count)]


def find_font() -> str | None:
    return next((font for font in FONTS if Path(font).exists()), None)


def grab(video: Path, time_s: float, out: Path, width: int | None, label: str | None, font: str | None) -> None:
    filters = [f"scale={width}:-2"] if width else []
    if label and font:
        filters.append(f"drawtext=fontfile='{font}':text='{label}':x=10:y=10:fontsize=30:"
                       "fontcolor=white:box=1:boxcolor=black@0.6:boxborderw=6")
    command = [FFMPEG, "-hide_banner", "-loglevel", "error", "-y", "-ss", f"{time_s:.3f}", "-i", str(video),
               "-frames:v", "1", "-q:v", "2"] + (["-vf", ",".join(filters)] if filters else []) + [str(out)]
    subprocess.run(command, check=True, capture_output=True, timeout=120)
    if not out.exists():
        raise RuntimeError(f"no frame at {time_s} s")


def image_size(path: Path) -> tuple[int | None, int | None]:
    report = subprocess.run([FFMPEG, "-hide_banner", "-i", str(path)], capture_output=True, text=True).stderr
    for part in report.split(","):
        part = part.strip().split(" ")[0]
        if "x" in part and part.replace("x", "").isdigit():
            width, height = part.split("x")
            return int(width), int(height)
    return None, None


def contact_sheet(loom_id: str, duration: float, count: int, columns: int, font: str | None) -> dict:
    video = VIDEOS / f"{loom_id}.mp4"
    rows = -(-count // columns)
    times = frame_times(duration, count)
    temp = FRAMES / ".tmp" / loom_id
    shutil.rmtree(temp, ignore_errors=True)
    temp.mkdir(parents=True)
    labels = font is not None
    for index, time_s in enumerate(times, start=1):
        out = temp / f"{index:03d}.jpg"
        try:
            grab(video, time_s, out, FRAME_WIDTH, f"{time_s:.1f} s" if labels else None, font)
        except subprocess.CalledProcessError:
            # Some ffmpeg builds cannot draw text; the times are in index.json either way.
            labels = False
            grab(video, time_s, out, FRAME_WIDTH, None, None)
    sheet = FRAMES / f"{loom_id}.jpg"
    command = [FFMPEG, "-hide_banner", "-loglevel", "error", "-y", "-framerate", "1", "-i", str(temp / "%03d.jpg"),
               "-vf", f"tile={columns}x{rows}:padding=4:color=white", "-frames:v", "1", "-q:v", "3", str(sheet)]
    subprocess.run(command, check=True, capture_output=True, timeout=120)
    frame_width, frame_height = image_size(temp / "001.jpg")
    shutil.rmtree(temp, ignore_errors=True)
    width, height = image_size(sheet)
    return {"image": f"frames/{sheet.name}", "duration_s": duration, "times_s": times, "frame_count": count,
            "columns": columns, "rows": rows, "frame_width": frame_width, "frame_height": frame_height,
            "image_width": width, "image_height": height, "labels": labels}


def single_frames(loom_id: str, duration: float, count: int | None, times: list[float] | None, out_dir: Path) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    chosen = times if times else frame_times(duration, count or 12)
    video = VIDEOS / f"{loom_id}.mp4"
    written = 0
    for index, time_s in enumerate(chosen, start=1):
        if not 0 <= time_s <= duration:
            print(f"  skipped {time_s} s: outside the clip (0 to {duration} s)")
            continue
        out = out_dir / f"{loom_id}_{index:03d}_{time_s:07.2f}s.jpg"
        grab(video, time_s, out, None, None, None)
        written += 1
    print(f"{written} frames of {loom_id} in {out_dir}")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--clip", help="one Loom id: write single full-size frames instead of contact sheets")
    parser.add_argument("--count", type=int, help="number of frames (contact sheets: default 12)")
    parser.add_argument("--times", type=float, nargs="+", help="with --clip: frame times in seconds")
    parser.add_argument("--out", type=Path, help="with --clip: output directory")
    parser.add_argument("--columns", type=int, default=4, help="contact sheet columns (default 4)")
    parser.add_argument("--refresh", action="store_true", help="make contact sheets again even when they exist")
    args = parser.parse_args()

    manifest = json.loads((VIDEOS / "manifest.json").read_text())
    if args.clip:
        entry = manifest.get(args.clip)
        if not entry or entry["status"] != "ok":
            print(f"{args.clip} is not a downloaded clip")
            return 1
        if not args.out:
            parser.error("--clip needs --out")
        single_frames(args.clip, entry["duration_s"], args.count, args.times, args.out)
        return 0

    count = args.count or 12
    FRAMES.mkdir(parents=True, exist_ok=True)
    index = json.loads(INDEX.read_text()) if INDEX.exists() else {}
    font = find_font()
    made = skipped = failed = 0
    for loom_id, entry in sorted(manifest.items()):
        if entry["status"] != "ok":
            continue
        old = index.get(loom_id) or {}
        same = old.get("frame_count") == count and old.get("columns") == args.columns \
            and old.get("duration_s") == entry["duration_s"] and (FRAMES / f"{loom_id}.jpg").exists()
        if same and not args.refresh:
            skipped += 1
            continue
        try:
            index[loom_id] = contact_sheet(loom_id, entry["duration_s"], count, args.columns, font)
            made += 1
        except (subprocess.SubprocessError, RuntimeError, OSError) as exc:
            index[loom_id] = {"image": None, "duration_s": entry["duration_s"], "error": f"{type(exc).__name__}: {exc}"}
            failed += 1
            print(f"  {loom_id}: {exc}")
        if (made + failed) % 25 == 0:
            INDEX.write_text(json.dumps(dict(sorted(index.items())), indent=1) + "\n")
    INDEX.write_text(json.dumps(dict(sorted(index.items())), indent=1) + "\n")
    shutil.rmtree(FRAMES / ".tmp", ignore_errors=True)
    print(f"{made} contact sheets made, {skipped} already there, {failed} failed; labels: {font is not None}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
