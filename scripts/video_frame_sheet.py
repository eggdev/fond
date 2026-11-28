#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = ["imageio-ffmpeg==0.6.0", "pillow>=10.1"]
# ///
"""Tile frames of one mobility clip into one labelled image, for authors.

Reads data/sources/mobility-bundle/videos/<clip>.mp4 and writes ONE image of
frames in time order (left to right, then top to bottom), each tile labelled
with its time in seconds. The image goes to a folder outside the project;
an --out inside the project is refused.

Run:  uv run scripts/video_frame_sheet.py --clip ID --out DIR                       24 frames over the clip
      uv run scripts/video_frame_sheet.py --clip ID --count 30 --out DIR
      uv run scripts/video_frame_sheet.py --clip ID --start 2 --end 6 --step 0.2 --out DIR
      uv run scripts/video_frame_sheet.py --clip ID --start 2 --end 6 --count 18 --out DIR
      uv run scripts/video_frame_sheet.py --clip ID --times 1.5 2 2.5 --out DIR
      add --crop LEFT,TOP,RIGHT,BOTTOM (shares of the frame, 0 to 1) for a close-up,
      for example --crop 0,0.6,1,1 for the bottom 40 percent (the feet)

Other options: --columns (default 6), --width (tile width in pixels, default
300), --name (file name; default from the clip and the options).
"""
import argparse
import io
import json
import subprocess
import sys
from pathlib import Path

import imageio_ffmpeg
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
VIDEOS = ROOT / "data" / "sources" / "mobility-bundle" / "videos"
MANIFEST = VIDEOS / "manifest.json"
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
# The first and last 3 percent of a clip are often black or blurred.
MARGIN = 0.03
DEFAULT_COUNT = 24
# More frames than this make tiles too small to read; split the range instead.
MAX_FRAMES = 120
FONTS = ["/System/Library/Fonts/Supplemental/Arial.ttf", "/System/Library/Fonts/Helvetica.ttc",
         "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", "C:/Windows/Fonts/arial.ttf"]
GAP = 4


def font(size: int):
    for path in FONTS:
        if Path(path).exists():
            return ImageFont.truetype(path, size)
    return ImageFont.load_default(size=size)


def clip_duration(clip: str) -> float:
    """The clip's length in seconds, from the download manifest."""
    manifest = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {}
    entry = manifest.get(clip)
    if not entry or entry.get("status") != "ok" or not (VIDEOS / f"{clip}.mp4").exists():
        raise SystemExit(f"clip {clip} is not downloaded (yet); do another exercise first")
    return float(entry["duration_s"])


def frame_times(duration: float, args) -> list[float]:
    """The times to show, from --times, or --step or --count over --start..--end."""
    if args.times:
        times = sorted(args.times)
    else:
        start = args.start if args.start is not None else duration * MARGIN
        end = args.end if args.end is not None else duration * (1 - MARGIN)
        if end <= start:
            raise SystemExit(f"--end ({end}) must be after --start ({start})")
        if args.step:
            count = int((end - start) / args.step + 1e-9) + 1
            times = [start + i * args.step for i in range(count)]
        else:
            count = args.count or DEFAULT_COUNT
            times = [start + (end - start) * i / (count - 1) for i in range(count)] if count > 1 else [start]
    outside = [t for t in times if not 0 <= t <= duration]
    if outside:
        raise SystemExit(f"times outside the clip (0 to {duration} s): {outside}")
    if len(times) > MAX_FRAMES:
        raise SystemExit(f"{len(times)} frames is too many (at most {MAX_FRAMES}); use a shorter range or a larger step")
    return [round(t, 2) for t in times]


def grab(video: Path, time_s: float) -> Image.Image:
    """One full-size frame, read straight from ffmpeg's output."""
    command = [FFMPEG, "-hide_banner", "-loglevel", "error", "-ss", f"{time_s:.3f}", "-i", str(video),
               "-frames:v", "1", "-f", "image2pipe", "-vcodec", "png", "-"]
    result = subprocess.run(command, capture_output=True, timeout=120)
    if result.returncode != 0 or not result.stdout:
        raise SystemExit(f"ffmpeg found no frame at {time_s} s: {result.stderr.decode(errors='replace')[-300:]}")
    return Image.open(io.BytesIO(result.stdout)).convert("RGB")


def crop_box(image: Image.Image, crop: list[float] | None):
    if not crop:
        return image
    left, top, right, bottom = crop
    w, h = image.size
    return image.crop((round(left * w), round(top * h), round(right * w), round(bottom * h)))


def tile(image: Image.Image, time_s: float, width: int) -> Image.Image:
    height = max(1, round(image.height * width / image.width))
    image = image.resize((width, height), Image.LANCZOS)
    draw = ImageDraw.Draw(image)
    label_font = font(max(14, width // 12))
    text = f"{time_s:.2f} s"
    box = draw.textbbox((0, 0), text, font=label_font)
    draw.rectangle([0, 0, box[2] + 10, box[3] + 8], fill="black")
    draw.text((5, 3), text, fill="white", font=label_font)
    return image


def crop_arg(text: str) -> list[float]:
    values = [float(x) for x in text.split(",")]
    if len(values) != 4 or not (0 <= values[0] < values[2] <= 1 and 0 <= values[1] < values[3] <= 1):
        raise argparse.ArgumentTypeError("--crop is LEFT,TOP,RIGHT,BOTTOM as shares from 0 to 1, left < right, top < bottom")
    return values


def default_name(args, times: list[float]) -> str:
    parts = [args.clip, f"{times[0]:g}-{times[-1]:g}s", f"{len(times)}f"]
    if args.crop:
        parts.append("crop")
    return "_".join(parts) + ".jpg"


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="Tile labelled frames of one mobility clip into one image.")
    parser.add_argument("--clip", required=True, help="The Loom id of the clip.")
    parser.add_argument("--out", required=True, type=Path, help="Folder for the image, outside the project.")
    choice = parser.add_mutually_exclusive_group()
    choice.add_argument("--count", type=int, help=f"Number of frames spread evenly (default {DEFAULT_COUNT}).")
    choice.add_argument("--times", type=float, nargs="+", help="Exact frame times in seconds.")
    choice.add_argument("--step", type=float, help="Seconds between frames.")
    parser.add_argument("--start", type=float, help="First time in seconds (default: 3 percent into the clip).")
    parser.add_argument("--end", type=float, help="Last time in seconds (default: 3 percent before the end).")
    parser.add_argument("--crop", type=crop_arg, help="LEFT,TOP,RIGHT,BOTTOM as shares of the frame.")
    parser.add_argument("--columns", type=int, default=6, help="Tiles per row (default 6).")
    parser.add_argument("--width", type=int, default=300, help="Tile width in pixels (default 300).")
    parser.add_argument("--name", help="File name of the image (default from the clip and options).")
    args = parser.parse_args(argv)
    if args.times and (args.start is not None or args.end is not None):
        parser.error("--times cannot be combined with --start or --end")
    if (args.count is not None and args.count < 1) or (args.step is not None and args.step <= 0):
        parser.error("--count and --step must be positive")
    out = args.out.resolve()
    if out == ROOT or ROOT in out.parents:
        parser.error(f"--out must be outside the project ({ROOT}); use your own scratch folder")

    duration = clip_duration(args.clip)
    times = frame_times(duration, args)
    video = VIDEOS / f"{args.clip}.mp4"
    tiles = [tile(crop_box(grab(video, t), args.crop), t, args.width) for t in times]
    columns = max(1, min(args.columns, len(tiles)))
    rows = -(-len(tiles) // columns)
    w, h = tiles[0].size
    sheet = Image.new("RGB", (columns * (w + GAP) - GAP, rows * (h + GAP) - GAP), "white")
    for i, image in enumerate(tiles):
        sheet.paste(image, ((i % columns) * (w + GAP), (i // columns) * (h + GAP)))
    out.mkdir(parents=True, exist_ok=True)
    path = out / (args.name or default_name(args, times))
    sheet.save(path, quality=88)
    print(path)
    print(f"{len(times)} frames of {args.clip} ({duration} s): " + " ".join(f"{t:g}" for t in times))
    return 0


if __name__ == "__main__":
    sys.exit(main())
