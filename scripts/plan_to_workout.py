"""Turn a checked session plan into a workout the follow-along player can play.

    python3 -I scripts/plan_to_workout.py PLAN.json [--profile PATH] --out DIR [--html] [--name NAME]

The converter runs the checker (scripts/validate_session.py) first and refuses a plan with errors. Then it writes
DIR/<plan name>.json, a workout in the format of schema/workout.schema.json, and DIR/<plan name>.txt, a table of
the steps for people. --name gives the outputs another name than the plan's. The converter refuses to write the
workout over the plan file itself (exit 2). With --html it also writes DIR/<plan name>.html, the same page that

    python3 -I scripts/build_player.py DIR/<name>.json --silver --out DIR/<name>.html

makes. The layout of the steps follows the checker's time model step by step, so the page's planned length
equals the checker's estimate (the first block's setup time is the only part left out: the player's own
"get ready" count stands in for it).

How the blocks become steps (data/silver/SILVER.md, "The converter"):

- Each item is one step; an item with sides "each" is two steps (side_a, side_b), and "alternating" is one
  step with side "alternating". Rounds and sets repeat the steps with a round number.
- Warm up, flow, hold sequence, cool down: timed steps. Circuit and strength sets: items by reps, distance or
  calories wait for "done"; holds and work for time are timed.
- A block's rest_after_s is a rest step after its last step.
- A rest of more than 5 s is a rest step; a shorter gap is a 5 s "get into position" gap. A block's
  equipment setup is a gap before its first step. In a flow the gap is the position change's seconds from
  data/silver/position_transitions.json, and the step's link names the change.
- Conditioning: an AMRAP is one clock group of one round that repeats until the clock ends; a for-time
  block is one clock group of all its rounds; each EMOM interval is a clock group with a rest step that
  lasts to the end of the interval (a hold or timed work in it counts down; reps wait for "done");
  intervals are timed work and rest steps.
- Ride: one timed step per segment (a repeat group written out, each step with its round), with no gap between
  segments and the bike's setup once before the first. The step carries the plan's ride object as `ride` and the
  targets as `load` text. A bike item with a ride object carries it too.
- A move with no animation gets figure_pose: the base pose of its start position, so the page shows a still
  figure with the description.

Standard library only; the same input gives the same files.
"""
import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from session_rules import (AMOUNT_KEY, Data, InputError, block_timing, counts_as_rule,  # noqa: E402
                           item_seconds, load_profile, option_items, profile_path, read_json, ride_exercise_id,
                           ride_object, ride_segments, setup_seconds, sides_of)
import validate_session  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent

PHASE = {"warm_up": "warmup", "cool_down": "cooldown"}
DEFAULT_SECTION = {"warm_up": "Warm-up", "flow": "Flow", "circuit": "Circuit", "strength_sets": "Strength sets",
                   "conditioning": "Conditioning", "hold_sequence": "Hold sequence", "cool_down": "Cool-down",
                   "ride": "Ride"}
# The still pose for a move without an animation: a base pose of data/motions/base_poses.json for each
# silver position.
FIGURE_POSE = {
    "standing": "standing", "deep_squat": "deep_squat", "kneeling": "kneeling", "all_fours": "all_fours",
    "plank": "high_plank", "side_plank": "side_plank", "downward_dog": "downward_dog", "seated": "seated",
    "supine": "supine", "prone": "prone", "side_lying": "side_lying", "hanging": "dead_hang",
    "support": "straight_arm_support", "inverted": "handstand", "on_bench": "bench_seated",
    "on_machine": "seated", "other": "standing",
}
SIDE_STEPS = {"both": ["both"], "alternating": ["alternating"], "each": ["side_a", "side_b"]}
TIMED_BLOCKS = {"warm_up", "flow", "hold_sequence", "cool_down"}

# What to do in a ride segment, when the plan gives no cue: a description for each type, and cues.
RIDE_TEXT = {
    "warm_up": ("Spin easy with light resistance. Let the legs and the breathing warm up.",
                ["Sit tall and relax the shoulders.", "Find a smooth, round pedal stroke."]),
    "flat": ("A flat road: a steady cadence against moderate resistance.",
             ["Keep the hips still on the saddle.", "Hold the cadence steady from start to end."]),
    "climb": ("A climb: heavy resistance and a slower, strong cadence.",
              ["Push down through the whole pedal stroke.", "Keep the upper body still; the legs do the work."]),
    "sprint": ("A sprint: fast legs against moderate resistance, as hard as the effort asks.",
               ["Keep the hips quiet; do not bounce in the saddle.", "Breathe hard and hold the cadence to the end."]),
    "recovery": ("Recover: light resistance and an easy cadence. Keep the legs turning.",
                 ["Breathe slowly and deeply.", "Shake out the hands and relax the shoulders."]),
    "cool_down": ("Cool down: spin easy with light resistance and let the breathing settle.",
                  ["Slow the cadence a little at a time.", "Breathe out long and relax."]),
}
STANDING_TEXT = ("Stand out of the saddle with the hips over the pedals.",
                 "Hold the handlebars lightly; let your body weight push each pedal down.")


def range_text(pair: list) -> str:
    return str(pair[0]) if pair[0] == pair[1] else f"{pair[0]}–{pair[1]}"


def ride_load(ride: dict) -> str:
    """The targets as text: "Seated · 60–70 rpm · resistance 45–50 · hard"."""
    parts = [ride["position"].capitalize(), f"{range_text(ride['cadence_rpm'])} rpm"]
    if ride.get("resistance"):
        parts.append(f"resistance {range_text(ride['resistance'])}")
    parts.append(ride["effort"].replace("_", " "))
    return " · ".join(parts)
WAITING_MODES = {"reps", "distance", "calories"}


class PlanRejected(Exception):
    """The checker found errors in the plan."""


def clock_text(seconds: float) -> str:
    s = int(round(seconds))
    return f"{s // 60}:{s % 60:02d}"


def amount_text(item: dict, sides: str, reps=None, work_s=None) -> str:
    """The target in words: "10 reps each side", "0:45", "400 m", "15 cal", "Max reps"."""
    if reps is not None:
        return f"{reps} reps" + (" each side" if sides == "alternating" else "")
    if work_s is not None:
        return "Max reps" if item["mode"] == "reps" else clock_text(work_s)
    mode = item["mode"]
    amount = item[AMOUNT_KEY[mode]]
    if mode == "reps":
        return f"{amount} {'rep' if amount == 1 else 'reps'}" + (" each side" if sides == "alternating" else "")
    if mode in ("hold", "work_time"):
        return clock_text(amount)
    if mode == "distance":
        return f"{amount} m"
    return f"{amount} cal"


class Builder:
    """Lays out the steps on the workout's time line (seconds from the start, as floats until written)."""

    def __init__(self, data: Data, counts: dict):
        self.data = data
        self.counts = counts
        self.counts_as = counts_as_rule(data.rules)
        self.timing = data.rules["timing"]
        self.change = self.timing["change_s"]
        self.pairs = data.transitions
        self.steps = []
        self.t = 0.0
        self.plan_kinds = []

    # ------------------------------------------------------------ one step

    def link(self, position: str) -> dict:
        if not self.steps:
            return {"kind": "start", "evidence": 0, "videos": 0}
        before = self.steps[-1]["end_position"]
        pair = self.pairs[before][position]
        kind = "same_position" if before == position else "position_change"
        return {"kind": kind, "evidence": pair.get("count", 0), "videos": pair.get("videos", 0)}

    def add(self, step: dict, seconds: float) -> dict:
        start, end = round(self.t), round(self.t + seconds)
        if end <= start:
            end = start + 1
        step = {"n": len(self.steps) + 1, "start_s": start, "end_s": end, **step}
        self.t = max(self.t + seconds, end)
        self.steps.append(step)
        return step

    def move(self, item: dict, block: dict, ctx: dict, side: str, seconds: float, pace: str,
             reps=None, amount: str = "", extra: dict | None = None) -> dict:
        e = self.data.exercises[item["exercise_id"]]
        has_motion = e["animation"]["status"] != "none" and (ROOT / (e["animation"].get("path") or "-")).exists()
        targets = list(dict.fromkeys(e["targets"]["primary"] + e["targets"]["secondary"]))
        step = {
            "phase": PHASE.get(block["kind"], "main"), "exercise_id": e["id"], "name": e["name"], "kind": e["kind"],
            "mode": item["mode"], "side": side,
            "reps": reps if reps is not None else (item["reps"] if item["mode"] == "reps" and "reps" in item else None),
            "position": e["position"], "end_position": e["end_position"], "targets": targets, "bridge": False,
            "link": self.link(e["position"]), "description": e["description"],
            "pace": pace, "amount": amount, "section": ctx["section"], "cues": list(e["cues"]),
        }
        if item.get("load_note"):
            step["load"] = item["load_note"]
        if item.get("ride"):
            step["ride"] = ride_object(item["ride"])
            step.setdefault("load", ride_load(step["ride"]))
        if ctx.get("round"):
            step["round"] = ctx["round"]
        if not has_motion:
            step["figure_pose"] = FIGURE_POSE[e["position"]]
        if extra:
            step.update(extra)
        return self.add(step, seconds)

    def rest(self, seconds: float, ctx: dict, phase: str, extra: dict | None = None) -> dict:
        position = self.steps[-1]["end_position"] if self.steps else "standing"
        step = {
            "phase": phase, "exercise_id": "rest", "name": "Rest", "kind": "rest", "mode": "hold", "side": "both",
            "reps": None, "position": position, "end_position": position, "targets": [], "bridge": False,
            "link": self.link(position), "description": "Rest and breathe. Get ready for the next move.",
            "rest": True, "pace": "timed", "section": ctx["section"],
        }
        if ctx.get("round"):
            step["round"] = ctx["round"]
        if extra:
            step.update(extra)
        return self.add(step, seconds)

    def gap_or_rest(self, rest_s: int, ctx: dict, phase: str) -> None:
        """The checker's gap: the rest, or change_s, whichever is longer. A rest above change_s is a rest step."""
        if rest_s > self.change:
            self.rest(rest_s, ctx, phase)
        else:
            self.t += self.change

    def item_steps(self, item: dict, block: dict, ctx: dict, pace: str, reps=None, work_s=None,
                   extra: dict | None = None) -> None:
        """One go of an item: one step, or two for sides "each". The time is the checker's, split evenly."""
        e = self.data.exercises[item["exercise_id"]]
        _, option = option_items(item, e, self.counts, self.counts_as)
        sides = sides_of(item, e)
        seconds = item_seconds(item, e, option, self.timing, reps=reps, work_s=work_s)
        parts = SIDE_STEPS[sides]
        if work_s is not None:
            # An interval is one stretch of work_s: a one-sided move switches sides as it goes.
            parts = ["both" if sides == "both" else "alternating"]
            seconds = work_s
        text = amount_text(item, sides, reps=reps, work_s=work_s)
        for side in parts:
            self.move(item, block, ctx, side, seconds / len(parts), pace, reps=reps, amount=text, extra=extra)

    # ------------------------------------------------------------ blocks

    def block(self, n: int, block: dict) -> None:
        kind = block["kind"]
        ctx = {"section": block.get("title") or DEFAULT_SECTION[kind]}
        exs = [self.data.exercises[i["exercise_id"]] for i in block.get("items", [])]
        options = [option_items(i, e, self.counts, self.counts_as)[1] for i, e in zip(block.get("items", []), exs)]
        setup = setup_seconds(list(zip(exs, options)))
        phase = PHASE.get(kind, "main")
        if kind == "ride":
            self.ride(n, block, ctx)
            return
        if kind == "conditioning":
            getattr(self, block["format"])(n, block, ctx, setup)
            return
        if kind == "flow":
            for i, item in enumerate(block["items"]):
                if i:
                    self.t += self.pairs[exs[i - 1]["end_position"]][exs[i]["position"]]["seconds"]
                self.item_steps(item, block, ctx, "timed")
            return
        self.t += setup
        rounds = block.get("rounds", block.get("sets", 1))
        rest_items = block.get("rest_between_items_s", 0)
        rest_rounds = block.get("rest_between_rounds_s", block.get("rest_s", 0))
        for r in range(1, rounds + 1):
            ctx = dict(ctx, round=r if rounds > 1 else None)
            for i, item in enumerate(block["items"]):
                if i:
                    self.gap_or_rest(rest_items, ctx, phase)
                pace = "timed" if kind in TIMED_BLOCKS or item["mode"] not in WAITING_MODES else "waits"
                self.item_steps(item, block, ctx, pace)
            if r < rounds:
                self.gap_or_rest(rest_rounds, ctx, phase)

    def ride(self, n: int, block: dict, ctx: dict) -> None:
        """One step per segment, a repeat group written out with its round, with no gap between segments; the
        exercise's setup once before the first. Warm up segments of a ride that opens the session are in the warm
        up phase, cool down segments of a ride that only cool downs follow are in the cool down phase."""
        e = self.data.exercises[ride_exercise_id(block, self.data.rules)]
        _, option = option_items({}, e, self.counts, self.counts_as)
        self.t += setup_seconds([(e, option)])
        targets = list(dict.fromkeys(e["targets"]["primary"] + e["targets"]["secondary"]))
        has_motion = e["animation"]["status"] != "none" and (ROOT / (e["animation"].get("path") or "-")).exists()
        later = self.plan_kinds[n:]
        for seg, _, rnd in ride_segments(block):
            phase = "main"
            if seg["type"] == "warm_up" and n == 1:
                phase = "warmup"
            elif seg["type"] == "cool_down" and all(k == "cool_down" for k in later):
                phase = "cooldown"
            description, cues = RIDE_TEXT[seg["type"]]
            if seg["position"] == "standing":
                description = f"{description} {STANDING_TEXT[0]}"
                cues = [STANDING_TEXT[1]] + cues[:1]
            ride = ride_object(seg)
            step = {
                "phase": phase, "exercise_id": e["id"],
                "name": seg.get("name") or validate_session.default_segment_name(seg), "kind": e["kind"],
                "mode": "work_time", "side": "both", "reps": None,
                "position": e["position"], "end_position": e["end_position"], "targets": targets, "bridge": False,
                "link": self.link(e["position"]), "description": description, "pace": "timed",
                "amount": clock_text(seg["seconds"]), "section": ctx["section"],
                "cues": [seg["cue"]] if seg.get("cue") else list(cues), "load": ride_load(ride),
            }
            if rnd:
                step["round"] = rnd
            if not has_motion:
                step["figure_pose"] = FIGURE_POSE[e["position"]]
            step["ride"] = ride
            self.add(step, seg["seconds"])

    def clock_list(self, block: dict, scheme=None) -> list:
        lines = []
        for item in block["items"]:
            e = self.data.exercises[item["exercise_id"]]
            sides = sides_of(item, e)
            if scheme:
                text = "-".join(map(str, scheme)) + " reps"
            elif AMOUNT_KEY[item["mode"]] in item:
                text = amount_text(item, sides)
            else:
                text = amount_text(item, sides, work_s=block.get("work_s"))
            if sides == "each" and item["mode"] in ("reps", "hold"):
                text += " each side"
            lines.append(f"{text} · {e['name']}")
        return lines

    def start_group(self) -> int:
        """Clock groups start on a whole second, so that the group's file span is exact."""
        self.t = float(round(self.t))
        return int(self.t)

    def amrap(self, n: int, block: dict, ctx: dict, setup: int) -> None:
        start = self.start_group()
        listing = self.clock_list(block)
        length = block["duration_s"]
        for i, item in enumerate(block["items"]):
            clock = {"id": n, "kind": "amrap", "length_s": length, "list": listing, "at": i}
            self.item_steps(item, block, ctx, "waits", extra={"clock": clock})
        if self.t > start + length:
            raise ValueError(f"block {n}: one AMRAP round is longer than the AMRAP")
        self.t = float(start + length)

    def for_time(self, n: int, block: dict, ctx: dict, setup: int) -> None:
        self.t += setup
        scheme = block.get("rep_scheme")
        rounds = len(scheme) if scheme else block["rounds"]
        listing = self.clock_list(block, scheme)
        timing = block_timing(block, self.data.exercises, self.counts, self.data.rules,
                                                  self.pairs)
        length = max(1, timing["seconds"] - setup)
        # The steps' own times, round by round (block_timing's working time is already scaled to the cap).
        work = 0.0
        for r in range(rounds):
            for item in block["items"]:
                e = self.data.exercises[item["exercise_id"]]
                _, option = option_items(item, e, self.counts, self.counts_as)
                work += item_seconds(item, e, option, self.timing, reps=scheme[r] if scheme else None)
        # Under a cap the steps are shortened in the file so the group fits its length.
        scale = min(1.0, length / work) if work else 1.0
        start = self.start_group()
        clock = {"id": n, "kind": "for_time", "length_s": length, "list": listing}
        if block.get("time_cap_s"):
            clock["cap_s"] = block["time_cap_s"]
        steps_before = len(self.steps)
        for r in range(rounds):
            round_ctx = dict(ctx, round=r + 1 if rounds > 1 else None)
            for i, item in enumerate(block["items"]):
                reps = scheme[r] if scheme else None
                e = self.data.exercises[item["exercise_id"]]
                _, option = option_items(item, e, self.counts, self.counts_as)
                seconds = item_seconds(item, e, option, self.timing, reps=reps) * scale
                sides = sides_of(item, e)
                parts = SIDE_STEPS[sides]
                for side in parts:
                    self.move(item, block, round_ctx, side, seconds / len(parts), "waits", reps=reps,
                              amount=amount_text(item, sides, reps=reps), extra={"clock": dict(clock, at=i)})
        if self.steps[-1]["end_s"] > start + length:  # rounding: keep the last step inside the group
            self.steps[-1]["end_s"] = max(self.steps[-1]["start_s"] + 1, start + length)
        assert len(self.steps) > steps_before
        self.t = float(start + length)

    def emom(self, n: int, block: dict, ctx: dict, setup: int) -> None:
        interval = block["interval_s"]
        intervals = block["duration_s"] // interval
        listing = self.clock_list(block)
        items = block["items"]
        for k in range(intervals):
            start = self.start_group()
            clock = {"id": n * 1000 + k + 1, "kind": "emom", "length_s": interval, "list": listing,
                     "interval": k + 1, "intervals": intervals}
            chosen = [k % len(items)] if block.get("alternate") else range(len(items))
            round_ctx = dict(ctx, round=None)
            for i in chosen:
                pace = "waits" if items[i]["mode"] in WAITING_MODES else "timed"  # a hold counts down
                self.item_steps(items[i], block, round_ctx, pace, extra={"clock": dict(clock, at=i)})
            left = start + interval - self.t
            if left >= 1:
                self.rest(left, round_ctx, "main", extra={"clock": clock})
            self.t = float(start + interval)
            for step in self.steps:  # rounding: keep the interval's steps inside it
                if step.get("clock", {}).get("id") == clock["id"] and step["end_s"] > start + interval:
                    step["end_s"] = max(step["start_s"] + 1, start + interval)

    def intervals(self, n: int, block: dict, ctx: dict, setup: int) -> None:
        for r in range(1, block["rounds"] + 1):
            round_ctx = dict(ctx, round=r)
            for item in block["items"]:
                self.item_steps(item, block, round_ctx, "timed", work_s=block["work_s"])
                if block["rest_s"]:
                    self.rest(block["rest_s"], round_ctx, "main")


def convert(plan: dict, data: Data, counts: dict, plan_name: str = "plan") -> tuple[dict, dict]:
    """(workout, check result). Raises PlanRejected when the checker finds errors."""
    result = validate_session.check_plan(plan, data, counts)
    if not result["ok"]:
        raise PlanRejected(validate_session.text_report(result, plan))
    builder = Builder(data, counts)
    builder.plan_kinds = [block["kind"] for block in plan["blocks"]]
    for n, block in enumerate(plan["blocks"], start=1):
        builder.block(n, block)
        rest_after = block.get("rest_after_s", 0)
        if rest_after and n < len(plan["blocks"]):
            section = block.get("title") or DEFAULT_SECTION[block["kind"]]
            builder.rest(rest_after, {"section": section}, PHASE.get(block["kind"], "main"))
    steps = builder.steps
    total = steps[-1]["end_s"]
    checker_total = result["summary"]["total_s"]
    workout = {
        "title": plan["title"],
        "note": (f"Made by scripts/plan_to_workout.py from the session plan {plan_name}. The checker's estimate "
                 f"of the session is {clock_text(checker_total)}; the times of steps that wait for 'done' and of "
                 "clock blocks are estimates."),
        "request": None,
        "pacing": "self_paced",
        "total_s": total,
        "steps": steps,
    }
    return workout, result


def planned_length(workout: dict) -> int:
    """The length the player plans (player/session.js): the file's time line, where a clock group takes its
    length_s, from the first step's start (the player's lead-in stands in for any gap before it)."""
    return workout["total_s"] - workout["steps"][0]["start_s"]


def ride_runs(steps: list) -> dict:
    """{n of the first step: (seconds, steps)} for each run of two or more ride steps of one section that follow
    each other with no gap: the segments of a ride block."""
    runs, n = {}, 0
    while n < len(steps):
        m = n
        while (m + 1 < len(steps) and steps[n].get("ride") and steps[m + 1].get("ride")
               and steps[m + 1]["section"] == steps[n]["section"] and steps[m + 1]["start_s"] == steps[m]["end_s"]):
            m += 1
        if m > n:
            runs[steps[n]["n"]] = (steps[m]["end_s"] - steps[n]["start_s"], m - n + 1)
        n = m + 1
    return runs


def render_text(workout: dict, checker_total: int) -> str:
    lines = [workout["title"], "",
             f"Length: {clock_text(planned_length(workout))} (checker's estimate {clock_text(checker_total)}). "
             "'waits' steps wait for Done; their times are estimates.", ""]
    header = f"{'n':>3}  {'start':>6}  {'len':>5}  {'pace':<6} {'section':<28} {'rnd':>3}  {'move':<36} {'side':<11} {'amount':<18} load"
    lines += [header, "-" * len(header)]
    clock_seen = set()
    rides = ride_runs(workout["steps"])
    for s in workout["steps"]:
        if s["n"] in rides:
            length, count = rides[s["n"]]
            lines.append(f"     ride: {s['section']}, {clock_text(length)} in {count} segments, no stops "
                         "(load: position · cadence · resistance · effort)")
        clock = s.get("clock")
        if clock and clock["id"] not in clock_seen:
            clock_seen.add(clock["id"])
            extra = f", cap {clock_text(clock['cap_s'])}" if clock.get("cap_s") else ""
            interval = f" (interval {clock['interval']} of {clock['intervals']})" if clock.get("interval") else ""
            lines.append(f"     clock: {clock['kind']} {clock_text(clock['length_s'])}{extra}{interval}")
        lines.append(
            f"{s['n']:>3}  {clock_text(s['start_s']):>6}  {clock_text(s['end_s'] - s['start_s']):>5}  "
            f"{s.get('pace', ''):<6} {s.get('section', '')[:28]:<28} {s.get('round', '') or '':>3}  "
            f"{s['name'][:36]:<36} {s['side']:<11} {s.get('amount', '')[:18]:<18} {s.get('load', '')}")
    return "\n".join(lines) + "\n"


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("plan", type=Path, help="the plan file (schema/session_plan.schema.json)")
    parser.add_argument("--profile", help="equipment profile (default profile/equipment.json, else the example)")
    parser.add_argument("--out", type=Path, required=True, help="the folder to write <name>.json and <name>.txt to")
    parser.add_argument("--html", action="store_true", help="also build <name>.html with scripts/build_player.py")
    parser.add_argument("--name", help="the file name of the outputs, without extension (default: the plan's name)")
    args = parser.parse_args(argv)
    name = args.name or args.plan.stem
    if (args.out / f"{name}.json").resolve() == args.plan.resolve():
        print(f"refusing to overwrite the plan {args.plan} with the workout; use another --out or --name",
              file=sys.stderr)
        return 2
    path, note = profile_path(args.profile)
    if note:
        print(note, file=sys.stderr)
    try:
        data = Data()
        counts, _ = load_profile(path, data)
        plan = read_json(args.plan)
    except InputError as error:
        print(f"cannot convert the plan: {error}", file=sys.stderr)
        return 2
    try:
        workout, result = convert(plan, data, counts, args.plan.name)
    except PlanRejected as error:
        print(f"the plan has errors; fix them first:\n{error}", file=sys.stderr)
        return 1
    args.out.mkdir(parents=True, exist_ok=True)
    json_path = args.out / f"{name}.json"
    json_path.write_text(json.dumps(workout, indent=1, ensure_ascii=False) + "\n")
    (args.out / f"{name}.txt").write_text(render_text(workout, result["summary"]["total_s"]))
    written = [json_path, args.out / f"{name}.txt"]
    if args.html:
        import build_player
        from move_library import load_silver_library
        html = args.out / f"{name}.html"
        html.write_text(build_player.build(workout, load_silver_library()))
        written.append(html)
    print(f"{len(workout['steps'])} steps, {clock_text(planned_length(workout))} "
          f"(checker {clock_text(result['summary']['total_s'])}): " + ", ".join(str(p) for p in written))
    return 0


if __name__ == "__main__":
    sys.exit(main())
