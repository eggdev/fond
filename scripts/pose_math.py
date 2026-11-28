#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = []
# ///
"""Joint geometry for authors of motion files.

The bone lengths come from the engine itself (BONES in player/motion.js,
read through node), so they cannot drift from what the engine uses.
Positions are [x, y, z] in metres, in the axes of prompts/author_motion.md:
x forward along the mat, y up, z to the figure's right.

Command line (every command prints JSON ready to paste into a motion file):

  uv run scripts/pose_math.py pose NAME
      All joints of a base pose.
  uv run scripts/pose_math.py place --from X,Y,Z --joint elbow_l (--dir DX,DY,DZ | --azimuth A --elevation E)
      A joint one bone length from its parent, in a direction. Azimuth is in
      degrees in the floor plane, 0 = +x (forward), 90 = +z (the right);
      elevation is in degrees above the floor plane.
  uv run scripts/pose_math.py limb --root X,Y,Z --end X,Y,Z --joints knee_l,ankle_l --bend DX,DY,DZ
      The middle joint of a two-bone limb (knee from hip and ankle, elbow
      from shoulder and hand), bent toward --bend. When the end is out of
      reach, the limb is straight and the end moves onto the line.
  uv run scripts/pose_math.py turn (--base NAME | --keyframe FILE:INDEX) [--turn DEG] [--lean DEG] [--side DEG]
      Rotate the upper body (chest, head, shoulders, arms) about the pelvis.
      --turn turns the chest toward the figure's left (positive) or right;
      --lean leans it forward (positive) or back; --side bends it toward the
      figure's left (positive) or right. The axes are the world axes, which
      match the figure's own axes when it stands or kneels facing +x.
  uv run scripts/pose_math.py mirror FILE [--full]
      For a `sides: both` cycle: the keyframes of the first half (t < 0.5)
      as the mirror image (left and right swapped, z negated), with t + 0.5.
      --full prints the whole keyframe list: the first half as written,
      then the mirrored second half. The file is not changed.
"""
import argparse
import json
import math
import subprocess
import sys
from functools import lru_cache
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ENGINE = ROOT / "player" / "motion.js"
BASE_POSES = ROOT / "data" / "motions" / "base_poses.json"
UPPER_BODY = ["chest", "head", "shoulder_l", "elbow_l", "hand_l", "shoulder_r", "elbow_r", "hand_r"]


@lru_cache(maxsize=1)
def bones() -> dict:
    """{joint: (parent, length)}, from the engine."""
    script = "process.stdout.write(JSON.stringify(require(process.argv[1]).BONES))"
    result = subprocess.run(["node", "-e", script, str(ENGINE)], capture_output=True, text=True, check=True)
    return {joint: (parent, length) for joint, parent, length in json.loads(result.stdout)}


def length(joint: str) -> float:
    """Length of the bone that ends at `joint`."""
    return bones()[joint][1]


@lru_cache(maxsize=1)
def base_poses() -> dict:
    return json.loads(BASE_POSES.read_text())["poses"]


# Vector helpers.
def add(a, b):
    return [a[i] + b[i] for i in range(3)]


def sub(a, b):
    return [a[i] - b[i] for i in range(3)]


def scale(a, k):
    return [x * k for x in a]


def dot(a, b):
    return sum(a[i] * b[i] for i in range(3))


def norm(a):
    return math.sqrt(dot(a, a))


def unit(a):
    n = norm(a)
    if n == 0:
        raise ValueError("a direction of length zero")
    return scale(a, 1 / n)


def rounded(p):
    return [round(x, 3) + 0.0 for x in p]


def direction(azimuth: float, elevation: float = 0.0) -> list:
    """A unit direction from angles in degrees: azimuth in the floor plane
    (0 = +x forward, 90 = +z the figure's right), elevation above it."""
    a, e = math.radians(azimuth), math.radians(elevation)
    return [math.cos(e) * math.cos(a), math.sin(e), math.cos(e) * math.sin(a)]


def place(parent_pos, joint: str, toward) -> list:
    """The position of `joint`, one bone length from its parent in direction `toward`."""
    return rounded(add(parent_pos, scale(unit(toward), length(joint))))


def limb(root, end, middle_joint: str, end_joint: str, bend) -> tuple[list, list]:
    """Middle and end joint of a two-bone limb from `root` toward `end`,
    with the middle joint bent toward `bend` (a direction, for example
    forward for a knee). Out of reach: a straight limb toward `end`."""
    a, b = length(middle_joint), length(end_joint)
    span = sub(end, root)
    d = norm(span)
    u = unit(span)
    if d >= a + b - 1e-9:
        middle = add(root, scale(u, a))
        return rounded(middle), rounded(add(middle, scale(u, b)))
    along = (a * a - b * b + d * d) / (2 * d)
    height = math.sqrt(max(a * a - along * along, 0.0))
    side = sub(bend, scale(u, dot(bend, u)))
    if norm(side) < 1e-9:
        raise ValueError("the bend direction lies along the limb; choose one across it")
    middle = add(add(root, scale(u, along)), scale(unit(side), height))
    return rounded(middle), rounded(end)


def rotate_point(p, center, axis: str, degrees: float) -> list:
    """Rotate p about a world axis ('x', 'y' or 'z') through center, by the
    right-hand rule."""
    a = math.radians(degrees)
    c, s = math.cos(a), math.sin(a)
    x, y, z = sub(p, center)
    if axis == "y":
        x, z = c * x + s * z, -s * x + c * z
    elif axis == "z":
        x, y = c * x - s * y, s * x + c * y
    elif axis == "x":
        y, z = c * y - s * z, s * y + c * z
    else:
        raise ValueError(f"unknown axis {axis}")
    return add([x, y, z], center)


def turn_upper_body(joints: dict, turn: float = 0.0, lean: float = 0.0, side: float = 0.0) -> dict:
    """The joints with the upper body rotated about the pelvis. turn: toward
    the figure's left (positive); lean: forward (positive); side: toward the
    figure's left (positive). For a figure upright and facing +x."""
    out = {k: list(v) for k, v in joints.items()}
    center = joints["pelvis"]
    # Order: side bend, then lean, then turn, each about a world axis.
    for axis, degrees in (("x", -side), ("z", -lean), ("y", turn)):
        if degrees:
            for name in UPPER_BODY:
                out[name] = rotate_point(out[name], center, axis, degrees)
    return {k: rounded(v) for k, v in out.items()}


def mirror_name(joint: str) -> str:
    """The joint on the other side; a contact "joint@prop" keeps its prop."""
    if "@" in joint:
        name, _, prop = joint.partition("@")
        return f"{mirror_name(name)}@{prop}"
    if joint.endswith("_l"):
        return joint[:-2] + "_r"
    if joint.endswith("_r"):
        return joint[:-2] + "_l"
    return joint


def mirror_joints(joints: dict) -> dict:
    """Left and right swapped, z negated: the mirror image the engine shows."""
    return {mirror_name(j): rounded([p[0], p[1], -p[2]]) for j, p in joints.items()}


def full_joints(keyframe: dict) -> dict:
    """Every joint of a keyframe: its base pose, then `joints`, then `shift`."""
    joints = {k: list(v) for k, v in base_poses()[keyframe["base"]]["joints"].items()}
    joints.update({k: list(v) for k, v in keyframe.get("joints", {}).items()})
    for k, d in keyframe.get("shift", {}).items():
        joints[k] = add(joints[k], d)
    return joints


def keyframe_contacts(keyframe: dict) -> list:
    """The contacts the engine uses: the keyframe's own, or the base pose's
    without the joints the keyframe moves."""
    if "contacts" in keyframe:
        return keyframe["contacts"]
    moved = set(keyframe.get("joints", {})) | set(keyframe.get("shift", {}))
    return [c for c in base_poses()[keyframe["base"]].get("contacts", []) if c not in moved]


def mirror_keyframe(keyframe: dict, t: float) -> dict:
    """The mirror image of a keyframe at time t, with every joint written
    out (base poses show the left side, so the right side cannot reuse them)."""
    out = {"t": t, "base": keyframe["base"], "joints": mirror_joints(full_joints(keyframe)),
           "contacts": [mirror_name(c) for c in keyframe_contacts(keyframe)]}
    for field in ("ease", "airborne"):
        if field in keyframe:
            out[field] = keyframe[field]
    return out


def mirrored_second_half(keyframes: list) -> list:
    """For a `sides: both` cycle: the first half (t < 0.5), mirrored, at t + 0.5."""
    return [mirror_keyframe(k, round(k["t"] + 0.5, 4)) for k in keyframes if k["t"] < 0.5]


def bone_errors(joints: dict) -> list:
    """Bones whose authored length differs from the engine's, as
    (joint, authored, expected)."""
    return [(j, round(norm(sub(joints[j], joints[parent])), 3), expected)
            for j, (parent, expected) in bones().items()
            if j in joints and parent in joints and abs(norm(sub(joints[j], joints[parent])) - expected) > 0.005]


def to_json(value) -> str:
    """Compact JSON: one joint per line, as in the motion files."""
    if isinstance(value, dict) and all(isinstance(v, list) for v in value.values()):
        lines = [f'  "{k}": {json.dumps(v)}' for k, v in value.items()]
        return "{\n" + ",\n".join(lines) + "\n}"
    if isinstance(value, list) and all(isinstance(v, dict) for v in value):
        return "[\n" + ",\n".join("  " + json.dumps(v) for v in value) + "\n]"
    return json.dumps(value)


def vector(text: str) -> list:
    values = [float(x) for x in text.split(",")]
    if len(values) != 3:
        raise argparse.ArgumentTypeError(f"expected X,Y,Z, got {text}")
    return values


def keyframe_arg(text: str) -> dict:
    path, _, index = text.rpartition(":")
    return json.loads(Path(path).read_text())["keyframes"][int(index)]


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="Joint geometry for motion files.")
    commands = parser.add_subparsers(dest="command", required=True)
    p = commands.add_parser("pose", help="All joints of a base pose.")
    p.add_argument("name")
    p = commands.add_parser("place", help="A joint one bone length from its parent.")
    p.add_argument("--from", dest="start", type=vector, required=True, help="Parent position X,Y,Z.")
    p.add_argument("--joint", required=True, help="The joint to place, for example elbow_l.")
    p.add_argument("--dir", type=vector, help="Direction DX,DY,DZ.")
    p.add_argument("--azimuth", type=float, help="Degrees in the floor plane: 0 forward, 90 to the right.")
    p.add_argument("--elevation", type=float, default=0.0, help="Degrees above the floor plane.")
    p = commands.add_parser("limb", help="The middle joint of a two-bone limb.")
    p.add_argument("--root", type=vector, required=True, help="Hip or shoulder X,Y,Z.")
    p.add_argument("--end", type=vector, required=True, help="Ankle or hand X,Y,Z.")
    p.add_argument("--joints", required=True, help="Middle and end joint names, for example knee_l,ankle_l.")
    p.add_argument("--bend", type=vector, required=True, help="Direction the middle joint points, DX,DY,DZ.")
    p = commands.add_parser("turn", help="Rotate the upper body about the pelvis.")
    source = p.add_mutually_exclusive_group(required=True)
    source.add_argument("--base", help="Start from this base pose.")
    source.add_argument("--keyframe", type=keyframe_arg, help="Start from keyframe INDEX of motion FILE.")
    p.add_argument("--turn", type=float, default=0.0, help="Degrees toward the figure's left (negative: right).")
    p.add_argument("--lean", type=float, default=0.0, help="Degrees forward (negative: back).")
    p.add_argument("--side", type=float, default=0.0, help="Degrees of side bend toward the left (negative: right).")
    p = commands.add_parser("mirror", help="Mirrored second half of a `sides: both` cycle.")
    p.add_argument("file", type=Path)
    p.add_argument("--full", action="store_true", help="Print the whole keyframe list.")
    args = parser.parse_args(argv)

    if args.command == "pose":
        print(to_json(base_poses()[args.name]["joints"]))
    elif args.command == "place":
        if (args.dir is None) == (args.azimuth is None):
            parser.error("place needs --dir or --azimuth (not both)")
        toward = args.dir if args.dir is not None else direction(args.azimuth, args.elevation)
        print(to_json({args.joint: place(args.start, args.joint, toward)}))
    elif args.command == "limb":
        middle_joint, end_joint = args.joints.split(",")
        middle, end = limb(args.root, args.end, middle_joint, end_joint, args.bend)
        print(to_json({middle_joint: middle, end_joint: end}))
    elif args.command == "turn":
        joints = full_joints({"base": args.base} if args.base else args.keyframe)
        turned = turn_upper_body(joints, args.turn, args.lean, args.side)
        print(to_json({k: turned[k] for k in UPPER_BODY}))
    elif args.command == "mirror":
        keyframes = json.loads(args.file.read_text())["keyframes"]
        second = mirrored_second_half(keyframes)
        first = [k for k in keyframes if k["t"] < 0.5]
        print(to_json(first + second if args.full else second))
    return 0


if __name__ == "__main__":
    sys.exit(main())
