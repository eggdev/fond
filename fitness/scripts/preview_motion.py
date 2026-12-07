#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow>=10.1", "jsonschema>=4"]
# ///
"""Render contact sheets (PNG) of moves, transitions and base poses.

The pose math runs in player/motion.js (through node player/motion_cli.js),
the same code the workout player uses. This script only draws the projected
lines it gets back.

Run:  uv run scripts/preview_motion.py ID [ID ...] --out DIR [--side SIDE] [--mode MODE]
      uv run scripts/preview_motion.py --transition ID_A ID_B --out DIR
      uv run scripts/preview_motion.py --poses [NAME ...] --out DIR
      uv run scripts/preview_motion.py ID [ID ...] --numbers [--side SIDE]

Every form also takes --library PATH --motions DIR: another library (a
library file, or a directory of move cards) and its motion files. The
defaults are data/exercises.json and data/motions. For a transition, both
moves come from that library. --silver is short for the silver tier:
--library data/silver/exercises.json --motions data/silver/motions.

Props (equipment) are drawn in grey: static props (box, bench, bar, wall ...)
behind the figure, held props (barbell, dumbbell ...) in depth order with
the figure's lines.

A move sheet has one column per frame (keyframes are marked KEY, with
in-between frames in every gap) and three rows: the pure side view, the
pure front view, and the view the player uses. Long sheets wrap onto more
rows. By default a sheet is drawn for every step side that applies: side_a
and side_b for a one-sided move, the alternating cycle for a file with both
sides. --side draws one side only (both, alternating, side_a, side_b).
--mode hold or --mode pulse shows how a held or pulsed step looks.
--numbers prints the pose the engine really produces for each keyframe
(bones at their fixed lengths, resting on the floor) instead of drawing.

A generated motion (the bike exercises, schema field `generator`) has no
keyframes: its sheet shows one crank turn of a ride. Choose the ride with
--position seated|standing, --cadence RPM (or LOW-HIGH), --effort
easy|moderate|hard|all_out and --type warm_up|flat|climb|sprint|recovery|
cool_down; what is left out is seated, 80 rpm, moderate, flat. Add any of
--then-position, --then-cadence, --then-effort, --then-type to show the
frames around a change from that ride to a second one (the --then fields
left out stay as in the first ride), as two consecutive steps play it:

      uv run scripts/preview_motion.py --silver bike-erg --out DIR --position standing --cadence 65 --effort hard --type climb
      uv run scripts/preview_motion.py --silver bike-erg --out DIR --cadence 90 --then-position standing --then-cadence 70
"""
import argparse
import json
import subprocess
import sys
import textwrap
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

from move_library import BASE_POSES, ROOT as LIBRARY_ROOT, cli_options, load_library

ROOT = Path(__file__).resolve().parent.parent
CLI = ROOT / "player" / "motion_cli.js"

CELL_W, CELL_H = 210, 230
ROW_LABEL_W = 120
HEADER_H = 96
CELL_LABEL_H = 22
PAD = 12
POSES_PER_SHEET = 8
# A long sheet wraps onto a new block of rows after this many columns.
COLUMNS_PER_BLOCK = 10
BLOCK_GAP = 16
# The subtitle (the motion's note) wraps onto at most this many lines.
SUBTITLE_LINES = 3
SUBTITLE_LINE_H = 16
SUBTITLE_CHAR_PX = 6.5

# Colours (RGB). The figure's left side is blue and its right side is
# orange, in every sheet. (The player draws the same sides light and dark.)
BACKGROUND = (255, 255, 255)
TEXT = (30, 30, 30)
MUTED = (110, 110, 110)
KEY_FILL = (255, 236, 179)
LABEL_FILL = (245, 245, 245)
GRID = (232, 232, 232)
FLOOR = (90, 90, 90)
MAT = (214, 222, 214)
SIDE_COLOURS = {"l": (37, 99, 235), "r": (234, 88, 12), "c": (40, 40, 40)}
# Props: grey outlines, a light fill for faces and balls.
PROP = (125, 125, 120)
PROP_FILL = (232, 231, 226)
SILVER_LIBRARY = LIBRARY_ROOT / "data" / "silver" / "exercises.json"
SILVER_MOTIONS = LIBRARY_ROOT / "data" / "silver" / "motions"
# Limbs on the far side of the torso are drawn this much closer to white.
FAR_FADE = 0.45
LINE_WIDTH_M = {"torso": 0.05, "girdle": 0.03, "limb": 0.035}
HEIGHT_MARKS_M = (0.5, 1.0, 1.5)


def font(size: int):
    return ImageFont.load_default(size=size)


# Options for motion_cli.js that choose the library (main sets them).
LIBRARY_OPTIONS: list[str] = []


def run_cli(*args: str) -> dict:
    result = subprocess.run(["node", str(CLI), *args, *LIBRARY_OPTIONS], capture_output=True, text=True)
    if result.returncode != 0:
        sys.exit(f"motion_cli.js {' '.join(args)} failed:\n{result.stderr}")
    return json.loads(result.stdout)


def fade(colour, share):
    return tuple(round(c + (255 - c) * share) for c in colour)


def item_points(item):
    if item["type"] == "prop":
        return [tuple(q) for q in item["points"]] if item["shape"] == "poly" else [tuple(item["from"]), tuple(item["to"])]
    if item["type"] == "head":
        x, y = item["at"]
        r = item["radius"]
        return [(x - r, y - r), (x + r, y + r)]
    return [tuple(item["from"]), tuple(item["to"])]


def row_bounds(sheet: dict, row: int):
    """World extent of one row over all columns, floor included."""
    xs, ys = [], [0.0]
    for column in sheet["columns"]:
        cell = column["cells"][row]
        for item in cell["items"]:
            for x, y in item_points(item):
                xs.append(x)
                ys.append(y)
        for x, y in cell["mat"]:
            ys.append(y)
    return min(xs), max(xs), min(ys), max(ys)


class Cell:
    """Maps projected metres into one cell's pixels."""

    def __init__(self, left, top, scale, centre_x, floor_y):
        self.left, self.top, self.scale = left, top, scale
        self.centre_x, self.floor_y = centre_x, floor_y

    def px(self, point):
        x, y = point
        return (self.left + CELL_W / 2 + (x - self.centre_x) * self.scale,
                self.top + self.floor_y - y * self.scale)


def draw_figure(draw: ImageDraw.ImageDraw, cell: Cell, items: list):
    torso_depth = sum(i["depth"] for i in items if i.get("kind") == "torso") / 2
    for item in items:
        if item["type"] == "prop":
            draw_prop(draw, cell, item)
            continue
        if item["type"] == "head":
            (x0, y0), (x1, y1) = (cell.px(p) for p in item_points(item))
            box = [min(x0, x1), min(y0, y1), max(x0, x1), max(y0, y1)]
            draw.ellipse(box, fill=BACKGROUND, outline=SIDE_COLOURS["c"], width=3)
            fx, fy = cell.px(item["face"])
            draw.ellipse([fx - 3.5, fy - 3.5, fx + 3.5, fy + 3.5], fill=SIDE_COLOURS["c"])
            continue
        colour = SIDE_COLOURS[item["side"]]
        if item["side"] != "c" and item["depth"] < torso_depth:
            colour = fade(colour, FAR_FADE)
        width = max(2, round(LINE_WIDTH_M[item["kind"]] * cell.scale))
        a, b = cell.px(item["from"]), cell.px(item["to"])
        draw.line([a, b], fill=colour, width=width)
        for x, y in (a, b):
            draw.ellipse([x - width / 2, y - width / 2, x + width / 2, y + width / 2], fill=colour)


def draw_prop(draw: ImageDraw.ImageDraw, cell: Cell, item: dict):
    width = max(1, round(item["width"] * cell.scale))
    if item["shape"] == "line":
        a, b = cell.px(item["from"]), cell.px(item["to"])
        draw.line([a, b], fill=PROP, width=width)
        for x, y in (a, b):
            draw.ellipse([x - width / 2, y - width / 2, x + width / 2, y + width / 2], fill=PROP)
        return
    points = [cell.px(q) for q in item["points"]]
    if item["fill"]:
        draw.polygon(points, fill=PROP_FILL)
    draw.line(points + points[:1], fill=PROP, width=width, joint="curve")


def draw_floor(draw: ImageDraw.ImageDraw, cell: Cell, mat: list):
    corners = [cell.px(p) for p in mat]
    height = max(y for _, y in corners) - min(y for _, y in corners)
    if height > 2:
        draw.polygon(corners, fill=MAT)
    else:
        xs = [x for x, _ in corners]
        y = corners[0][1]
        draw.rectangle([min(xs), y, max(xs), y + 4], fill=MAT)
    floor = cell.px((0, 0))[1]
    draw.line([(cell.left + 4, floor), (cell.left + CELL_W - 4, floor)], fill=FLOOR, width=2)


def draw_height_marks(draw: ImageDraw.ImageDraw, cell: Cell, small):
    for height in HEIGHT_MARKS_M:
        y = cell.px((0, height))[1]
        if y > cell.top + CELL_LABEL_H + 14:
            draw.line([(cell.left + 4, y), (cell.left + CELL_W - 4, y)], fill=GRID, width=1)
            draw.text((cell.left + 6, y - 13), f"{height} m", fill=MUTED, font=small)


def render(sheet: dict, out: Path):
    """Draw a sheet. Long sheets wrap: each block of columns gets its own
    set of view rows, stacked below the previous block."""
    rows, columns = sheet["rows"], sheet["columns"]
    blocks = [columns[i:i + COLUMNS_PER_BLOCK] for i in range(0, len(columns), COLUMNS_PER_BLOCK)]
    width = ROW_LABEL_W + CELL_W * len(blocks[0])
    subtitle = textwrap.wrap(sheet["subtitle"], width=max(60, int(width / SUBTITLE_CHAR_PX)))[:SUBTITLE_LINES]
    header_h = HEADER_H + SUBTITLE_LINE_H * (len(subtitle) - 1)
    block_h = CELL_H * len(rows) + BLOCK_GAP
    image = Image.new("RGB", (width, header_h + block_h * len(blocks)), BACKGROUND)
    draw = ImageDraw.Draw(image)
    big, medium, small = font(20), font(14), font(12)

    draw.text((PAD, 10), sheet["title"], fill=TEXT, font=big)
    for i, line in enumerate(subtitle):
        draw.text((PAD, 38 + i * SUBTITLE_LINE_H), line, fill=MUTED, font=small)
    legend_y = header_h - 30
    x = PAD
    legend = [("figure's left", SIDE_COLOURS["l"]), ("figure's right", SIDE_COLOURS["r"]),
              ("pale = far side", fade(SIDE_COLOURS["l"], FAR_FADE)),
              ("dot on head = face", SIDE_COLOURS["c"]), ("KEY = keyframe", (200, 150, 0))]
    if any(item["type"] == "prop" for column in columns for cell in column["cells"] for item in cell["items"]):
        legend.append(("grey = equipment", PROP))
    for label, colour in legend:
        draw.rectangle([x, legend_y + 3, x + 14, legend_y + 15], fill=colour)
        draw.text((x + 20, legend_y), label, fill=TEXT, font=medium)
        x += 40 + draw.textlength(label, font=medium)

    # One scale for the whole sheet, so every frame is comparable.
    bounds = [row_bounds(sheet, r) for r in range(len(rows))]
    usable_w, usable_h = CELL_W - 2 * PAD, CELL_H - CELL_LABEL_H - 2 * PAD
    scale = min(min(usable_w / max(b[1] - b[0], 0.5), usable_h / max(b[3] - b[2], 0.5)) for b in bounds)

    for b, block in enumerate(blocks):
        for r, row in enumerate(rows):
            top = header_h + b * block_h + r * CELL_H
            draw.text((PAD, top + CELL_H / 2 - 8), row["label"], fill=TEXT, font=medium)
            x0, x1, y0, y1 = bounds[r]
            floor_y = CELL_LABEL_H + PAD + (usable_h + (y1 - y0) * scale) / 2 + y0 * scale
            for c, column in enumerate(block):
                left = ROW_LABEL_W + c * CELL_W
                cell = Cell(left, top, scale, (x0 + x1) / 2, floor_y)
                fill = KEY_FILL if column["key"] else LABEL_FILL
                draw.rectangle([left + 2, top + 2, left + CELL_W - 2, top + CELL_LABEL_H], fill=fill)
                label = ("KEY  " if column["key"] else "") + column["label"]
                draw.text((left + 6, top + 5), label[:30], fill=TEXT, font=small)
                if row["pitch"] == 0:
                    draw_height_marks(draw, cell, small)
                draw_floor(draw, cell, column["cells"][r]["mat"])
                draw_figure(draw, cell, column["cells"][r]["items"])
                draw.rectangle([left, top, left + CELL_W, top + CELL_H], outline=GRID)
    out.parent.mkdir(parents=True, exist_ok=True)
    image.save(out)
    print(out)


def print_keyframes(move_id: str, side: str):
    """Print the corrected pose of every keyframe as a table of numbers."""
    data = run_cli("keyframes", move_id, "--side", side)
    print(f"{move_id}, side {data['side']}: keyframes as the engine corrects them "
          "(bones at fixed length, resting on the floor), metres")
    for keyframe in data["keyframes"]:
        print(f"\nkeyframe {keyframe['index']}  t {keyframe['t']}  base {keyframe['base']}")
        print(f"  {'joint':<11} {'x':>7} {'y':>7} {'z':>7}")
        for joint, (x, y, z) in keyframe["joints"].items():
            print(f"  {joint:<11} {x:7.3f} {y:7.3f} {z:7.3f}")


def default_sides(motion: dict, move: dict) -> list:
    """The step sides to preview when none is asked for."""
    if motion["sides"] == "one":
        return ["side_a", "side_b", "alternating"] if not move["unilateral"] else ["side_a", "side_b"]
    if motion["sides"] == "both":
        return ["alternating", "side_a"] if move["unilateral"] else ["alternating"]
    return ["both"]


RIDE_FIELDS = ("position", "cadence", "effort", "type")


def cadence_range(text: str) -> list[int]:
    """'80' or '70-80' as a cadence_rpm pair."""
    low, _, high = text.partition("-")
    try:
        pair = [int(low), int(high or low)]
    except ValueError:
        raise argparse.ArgumentTypeError(f"cadence {text!r} is not RPM or LOW-HIGH")
    if not 30 <= pair[0] <= pair[1] <= 140:
        raise argparse.ArgumentTypeError(f"cadence {text!r} must be 30 to 140 rpm, low first")
    return pair


def ride_objects(args) -> tuple[dict | None, dict | None]:
    """The ride and the second ride (or None) asked for on the command line."""
    def ride(prefix: str, base: dict) -> dict:
        out = dict(base)
        for field in RIDE_FIELDS:
            value = getattr(args, prefix + field)
            if value is not None:
                out["cadence_rpm" if field == "cadence" else field] = value
        return out
    first = ride("", {}) if any(getattr(args, f) is not None for f in RIDE_FIELDS) else None
    wants_then = any(getattr(args, "then_" + f) is not None for f in RIDE_FIELDS)
    return first, ride("then_", first or {}) if wants_then else None


def ride_name(ride: dict | None) -> str:
    if not ride:
        return ""
    cadence = ride.get("cadence_rpm")
    parts = [ride.get("position"), ride.get("type"), ride.get("effort"),
             f"{cadence[0]}-{cadence[1]}rpm" if cadence and cadence[0] != cadence[1] else f"{cadence[0]}rpm" if cadence else None]
    return "_".join(p for p in parts if p)


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="Render motion contact sheets.")
    parser.add_argument("ids", nargs="*", help="Exercise ids (or base pose names with --poses).")
    parser.add_argument("--out", help="Folder for the PNG files (needed unless --numbers).")
    parser.add_argument("--mode", choices=["reps", "pulse", "hold", "flow"],
                        help="Show the playback of a step in this mode.")
    parser.add_argument("--side", choices=["both", "alternating", "side_a", "side_b"],
                        help="Show a step on this side only (default: every side that applies).")
    parser.add_argument("--transition", nargs=2, metavar=("ID_A", "ID_B"),
                        help="Render the blend from move A into move B.")
    parser.add_argument("--poses", action="store_true", help="Render base poses instead of moves.")
    parser.add_argument("--numbers", action="store_true",
                        help="Print the corrected pose of every keyframe instead of drawing.")
    parser.add_argument("--library", help="Library file or directory of move cards (default data/exercises.json).")
    parser.add_argument("--motions", help="Folder of motion files (default data/motions).")
    parser.add_argument("--silver", action="store_true",
                        help="Use the motions in data/silver/motions with the silver tier data/silver/exercises.json.")
    for prefix, what in (("", "the ride"), ("then-", "a second ride, shown as a change from the first")):
        parser.add_argument(f"--{prefix}position", choices=["seated", "standing"], help=f"Generated bike motion: position of {what}.")
        parser.add_argument(f"--{prefix}cadence", type=cadence_range, metavar="RPM", help=f"Generated bike motion: cadence of {what} (RPM or LOW-HIGH).")
        parser.add_argument(f"--{prefix}effort", choices=["easy", "moderate", "hard", "all_out"], help=f"Generated bike motion: effort of {what}.")
        parser.add_argument(f"--{prefix}type", choices=["warm_up", "flat", "climb", "sprint", "recovery", "cool_down"],
                            help=f"Generated bike motion: type of {what}.")
    args = parser.parse_args(argv)
    ride, then = ride_objects(args)
    if args.silver:
        if args.library or args.motions:
            parser.error("--silver chooses the library and the motions; leave out --library and --motions")
        args.library, args.motions = str(SILVER_LIBRARY), str(SILVER_MOTIONS)
    LIBRARY_OPTIONS[:] = cli_options(args.library, args.motions)
    library = load_library(args.library, args.motions)
    # Stop early with the card's own errors, for every move named.
    for move_id in args.transition or ([] if args.poses else args.ids):
        if move_id in library.problems:
            sys.exit("\n".join(library.problems[move_id]))
    if args.numbers:
        if not args.ids:
            parser.error("--numbers needs at least one exercise id")
        for move_id in args.ids:
            print_keyframes(move_id, args.side or "side_a")
        return 0
    if not args.out:
        parser.error("--out is required unless --numbers is given")
    out = Path(args.out)

    if args.transition:
        a, b = args.transition
        render(run_cli("transition", a, b), out / f"transition__{a}__{b}.png")
        return 0
    if args.poses:
        names = args.ids or list(json.loads(BASE_POSES.read_text())["poses"])
        for start in range(0, len(names), POSES_PER_SHEET):
            chunk = names[start:start + POSES_PER_SHEET]
            render(run_cli("poses", *chunk), out / f"base_poses_{start // POSES_PER_SHEET + 1}.png")
        return 0
    if not args.ids:
        parser.error("give at least one exercise id, or --transition, or --poses")
    for move_id in args.ids:
        if move_id not in library.motion_files:
            sys.exit(f"no motion file for {move_id}")
        if move_id not in library.moves:
            sys.exit(f"unknown exercise id {move_id}")
        motion = json.loads(library.motion_files[move_id].read_text())
        if "generator" in motion:
            extra = ["--ride", json.dumps(ride or {})] + (["--then", json.dumps(then)] if then else [])
            name = move_id + (f"__{ride_name(ride)}" if ride else "") + (f"__to__{ride_name(then)}" if then else "")
            render(run_cli("motion", move_id, *extra), out / f"{name}.png")
            continue
        if ride or then:
            parser.error(f"{move_id} is not a generated motion; the ride options are only for the bike exercises")
        sides = [args.side] if args.side else default_sides(motion, library.moves[move_id])
        for side in sides:
            extra = ["--mode", args.mode] if args.mode else []
            name = move_id + ("" if side in ("both", "side_a") and not args.side else f"__{side}")
            name += f"__{args.mode}" if args.mode else ""
            render(run_cli("motion", move_id, "--side", side, *extra), out / f"{name}.png")
    return 0


if __name__ == "__main__":
    sys.exit(main())
