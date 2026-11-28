#!/usr/bin/env python3
"""Compose a new workout from the moves in the data set.

The generator learns from the instructor's own videos how moves follow each
other, and builds a new workout that flows the same way. All knowledge comes
from the data files at run time:

- data/exercises.json      the move library (position, duration, mode, sides)
- data/routines/*.json     which moves are used in which phase, which moves
                           open and close a class, which move comes first on
                           arriving in a new body position
- data/transitions.json    which move followed which (`pairs`), and which body
                           position changes happen (`position_changes`)

How the next move is chosen, in short:

1. The workout has a warm-up, a main part and a cool-down. Each phase gets the
   share of the time that it has on average in the videos, and only uses moves
   that the instructor uses in that phase.
2. From the current move, the generator prefers a move that the instructor
   really did next (weighted by how often). If none fits, it takes a move that
   starts in the position where the current move ends.
3. It stays in one position for a block of several moves before it moves on.
4. A change of body position is allowed directly only when the videos show it
   often enough (see the SUPPORT_* constants). Otherwise the generator finds
   the shortest route of supported changes (breadth-first search) and fills
   each hop with a real move: the move the instructor most often does first on
   arriving in that position. These steps are marked as bridge steps.
5. A one-sided move is always done on both sides. Consecutive one-sided
   moves in one position block become a side series, as the instructor does
   it: up to SIDE_SERIES_MAX_MOVES moves on the first side, then the same
   moves in the same order on the second side.
6. A full-body workout spreads its main part over the positions: no position
   gets more than MAX_POSITION_SHARE of it, and it does not go back to a
   position it already did a block in while another position is still
   unused (route positions such as plank may be passed through again).

Usage:
  python3 -I scripts/compose_workout.py --minutes 20 [--focus core,glutes]
      [--style pilates] [--seed 7] [--animated-only] [--format json|text] [--out FILE]

--animated-only uses only the moves that have a motion file in data/motions,
so that the workout player can animate every step.

The output format is described in schema/workout.schema.json.
"""
import argparse
import json
import math
import random
import sys
import time
from collections import Counter, defaultdict, deque
from dataclasses import dataclass, field, replace
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LIBRARY = ROOT / "data" / "exercises.json"
ROUTINES = ROOT / "data" / "routines"
TRANSITIONS = ROOT / "data" / "transitions.json"
MOTIONS = ROOT / "data" / "motions"
BASE_POSES = MOTIONS / "base_poses.json"  # shared poses, not a move
ROUTINE_SCHEMA = ROOT / "schema" / "routine.schema.json"

PHASES = ("warmup", "main", "cooldown")

# --- Tuning constants -------------------------------------------------------

# A position change is "well supported" (allowed directly) only when the
# videos show it at least this many times ...
SUPPORT_MIN_COUNT = 5
# ... in at least this many different videos (so one video's habit is not
# enough) ...
SUPPORT_MIN_VIDEOS = 3
# ... and when it is at least this share of all the changes that leave the
# start position. Without this rule, standing -> supine (6 of the 123 changes
# that leave standing) would pass, although the instructor almost always goes
# through plank, downward dog or seated first.
SUPPORT_MIN_SHARE = 0.05

# Seconds left free before a step that starts in a different body position
# than the previous step ended in, for each pacing model (see PACING).
# continuous: none. In the videos a segment ends where the next one starts
# (the gap is almost always 0 s): the instructor moves into the new position
# during the first seconds of the next move and the class never stops. The
# player does the same: the figure moves into position as the step starts.
# self_paced: a strength workout stops between moves to set up (get down on
# the floor, pick up the weights), and the player counts that time down as
# "get into position". The videos have no such workouts, so 5 is a guess.
POSITION_CHANGE_S = {"continuous": 0, "self_paced": 5}

# A move counts as usable in a phase when at least this share of its segments
# in the videos is in that phase. This keeps cool-down stretches out of the
# main part, while moves such as Child's Pose stay usable everywhere.
PHASE_MIN_SHARE = 0.2

# Group work by position: stay for at least this many moves in a position
# before changing, when a move in the same position is available ...
MIN_BLOCK_MOVES = 3
# ... and change position after this many moves, when a change is possible.
MAX_BLOCK_MOVES = 5

# Variety: a move appears at most this many times in one workout (a one-sided
# move done on both sides counts once) ...
MAX_USES_PER_MOVE = 2
# ... a second use needs at least this many other steps in between ...
MIN_STEPS_BEFORE_REUSE = 20
# ... and a move already used is this much less likely to be picked again.
REUSE_WEIGHT = 0.2

# With --style, a move's weight is multiplied by STYLE_WEIGHT ** share, where
# share is the part of its segments that come from routines of that style:
# x4 for a move seen only in that style, x2 for half, x1 for never. A plain
# "used in that style at all" test does not separate much, because pilates
# videos also use many yoga moves.
STYLE_WEIGHT = 4.0

# A move in the same position as the current one is this many times more
# likely, so that work is grouped in blocks by position.
SAME_POSITION_WEIGHT = 3.0

# Full-body workouts only: in the main part, a move is less likely the more
# of the time so far went to its most-worked target. Weight is divided by
# (1 + TARGET_BALANCE * share); a target that had half the time gets 1/3.
TARGET_BALANCE = 4.0

# When changing position, a position that already had a block in this
# workout is this much less likely for each earlier block there. This moves a
# full-body workout through more positions (and so more body areas) instead
# of circling between the same two or three.
REVISIT_WEIGHT = 0.3

# Do not move to a new position when less than this many seconds are left in
# the main part. Otherwise its last seconds are filled with one lone, short
# move in a new position that the cool-down leaves straight away. (Not used in
# the short warm-up and cool-down, which must be free to change position.)
NEW_BLOCK_MIN_S = 60

# A step may run past the end of its phase's time budget by at most this many
# seconds. The cool-down absorbs any difference, so the total stays close.
PHASE_OVERRUN_S = 15

# With --focus, at least this share of the main part's time (bridge steps not
# counted) must be spent on moves that hit a focus area. The generator uses
# only focus moves in the main part unless none fits, so this is a floor.
FOCUS_MIN_SHARE = 0.7

# A run of consecutive one-sided moves in one position block is done as a side
# series: these many moves at most on the first side, then the same moves on
# the second side. A longer run is split into balanced series, so that the
# second side does not come too late.
SIDE_SERIES_MAX_MOVES = 4

# Full-body workouts only: no body position may take more than this share of
# the main part's planned time (bridge steps included).
MAX_POSITION_SHARE = 0.25
# The main part often ends a little before its planned end (the last move
# that fits may be short of it), so the cap is applied to this share of the
# planned length. Then the limit still holds for the real main part.
POSITION_CAP_MARGIN = 0.9

# A "route" position is one that takes part in at least this share of all the
# well-supported position changes in the videos (with the current data:
# plank, downward dog, kneeling and standing). The instructor passes through
# them to get elsewhere, so a full-body workout may return to them; it does
# not return to any other position while an unused position is reachable.
ROUTE_MIN_SHARE = 0.2

# The total length must be within this share of the requested length.
TOTAL_TOLERANCE = 0.10

# How the player moves through a generated workout (see "pacing" in
# schema/workout.schema.json). Every source routine is a follow-along class
# (yoga, Pilates, bodyweight) that plays straight through, so every workout
# made from them is "continuous". When the generator learns to compose
# strength or HIIT workouts from other sources, choose "self_paced" for
# those: their rep steps then wait until the person marks them done.
PACING = "continuous"

# Reading a data file is retried this many times, with this pause, because
# another process may be rewriting the file at that moment.
READ_ATTEMPTS = 5
READ_RETRY_PAUSE_S = 1.0


# --- Loading the data -------------------------------------------------------

def read_json(path: Path):
    """Read a JSON file, retrying when it is being rewritten at that moment."""
    for attempt in range(READ_ATTEMPTS):
        try:
            return json.loads(path.read_text())
        except (OSError, json.JSONDecodeError):
            if attempt == READ_ATTEMPTS - 1:
                raise
            time.sleep(READ_RETRY_PAUSE_S)


def segment_end_position(segment: dict, move: dict) -> str:
    """Where a segment ends. Same rule as scripts/build_transitions.py."""
    if move["end_position"] != move["position"]:
        return move["end_position"]
    return segment["position"]


def supported_changes(changes: dict) -> set:
    """The position changes that may happen directly between two steps."""
    leaving = Counter()
    for (a, b), (count, _) in changes.items():
        if a != b:
            leaving[a] += count
    return {
        (a, b)
        for (a, b), (count, videos) in changes.items()
        if a != b
        and count >= SUPPORT_MIN_COUNT
        and videos >= SUPPORT_MIN_VIDEOS
        and count >= SUPPORT_MIN_SHARE * leaving[a]
    }


@dataclass
class Knowledge:
    """Everything the generator learns from the data files."""
    moves: dict                      # id -> library entry
    targets: list                    # allowed focus values (from the schema)
    styles: list                     # allowed style values (from the schema)
    pairs: dict                      # (a, b) -> (count, videos)
    successors: dict                 # a -> [(b, count)]
    changes: dict                    # (from_pos, to_pos) -> (count, videos)
    supported: set                   # well-supported (from_pos, to_pos), from != to
    phase_counts: dict               # id -> Counter(phase -> segments)
    move_styles: dict                # id -> Counter(routine style -> segments)
    alternating: set                 # two-sided moves usually done alternating
    arrivals: dict                   # (from_pos, to_pos) -> Counter(id)
    arrivals_any: dict               # to_pos -> Counter(id)
    openers: Counter                 # id -> times it was a video's first move
    closers: Counter                 # id -> times it was a video's last move
    phase_shares: dict               # phase -> average share of a video's time
    routes: dict = field(default_factory=dict)  # cache for position_route

    def phase_share(self, move_id: str, phase: str) -> float:
        """Share of the move's segments in the videos that are in this phase."""
        counts = self.phase_counts.get(move_id)
        return counts[phase] / sum(counts.values()) if counts else 0.0

    def usable_in(self, move_id: str, phase: str) -> bool:
        return self.phase_share(move_id, phase) >= PHASE_MIN_SHARE and self.sides_connect(move_id)

    def sides_connect(self, move_id: str) -> bool:
        """Can the move's second side follow its first side directly?

        A one-sided move that travels (for example standing -> supine) ends
        its first side in another position than the second side starts in.
        It is only usable when that change back is well supported.
        """
        move = self.moves[move_id]
        back = (move["end_position"], move["position"])
        return not move["unilateral"] or back[0] == back[1] or back in self.supported


def load_knowledge() -> Knowledge:
    library = read_json(LIBRARY)
    moves = {m["id"]: m for m in library}
    schema = read_json(ROUTINE_SCHEMA)
    transitions = read_json(TRANSITIONS)

    pairs, successors = {}, defaultdict(list)
    for row in transitions["pairs"]:
        if row["from"] in moves and row["to"] in moves:  # ids may be mid-merge
            pairs[(row["from"], row["to"])] = (row["count"], row["videos"])
            successors[row["from"]].append((row["to"], row["count"]))
    changes = {(r["from"], r["to"]): (r["count"], r["videos"])
               for r in transitions["position_changes"]}

    phase_counts = defaultdict(Counter)
    move_styles = defaultdict(Counter)
    side_counts = defaultdict(Counter)
    arrivals = defaultdict(Counter)
    arrivals_any = defaultdict(Counter)
    openers, closers = Counter(), Counter()
    share_sums = Counter()
    routine_count = 0
    for path in sorted(ROUTINES.glob("*.json")):
        routine = read_json(path)
        segments = [s for s in routine["segments"] if s.get("exercise_id") in moves]
        if not segments:
            continue
        routine_count += 1
        openers[segments[0]["exercise_id"]] += 1
        closers[segments[-1]["exercise_id"]] += 1
        total = sum(s["end_s"] - s["start_s"] for s in segments) or 1
        for phase in PHASES:
            share_sums[phase] += sum(s["end_s"] - s["start_s"]
                                     for s in segments if s["phase"] == phase) / total
        for s in segments:
            phase_counts[s["exercise_id"]][s["phase"]] += 1
            move_styles[s["exercise_id"]][routine["style"]] += 1
            side_counts[s["exercise_id"]][s["side"]] += 1
        for prev, seg in zip(segments, segments[1:]):
            came_from = segment_end_position(prev, moves[prev["exercise_id"]])
            move = moves[seg["exercise_id"]]
            # Only count a move as an "arrival move" when its library position
            # is the position it arrived in, because the generated step will
            # use the library position.
            if came_from != seg["position"] and move["position"] == seg["position"]:
                arrivals[(came_from, seg["position"])][move["id"]] += 1
                arrivals_any[seg["position"]][move["id"]] += 1

    phase_shares = {p: share_sums[p] / routine_count for p in PHASES}
    alternating = {i for i, c in side_counts.items() if c["alternating"] > c["both"]}
    return Knowledge(
        moves=moves,
        targets=schema["$defs"]["target"]["enum"],
        styles=schema["properties"]["style"]["enum"],
        pairs=pairs,
        successors=dict(successors),
        changes=changes,
        supported=supported_changes(changes),
        phase_counts=dict(phase_counts),
        move_styles=dict(move_styles),
        alternating=alternating,
        arrivals=dict(arrivals),
        arrivals_any=dict(arrivals_any),
        openers=openers,
        closers=closers,
        phase_shares=phase_shares,
    )


def animated_ids() -> set:
    """Ids of the moves that have a motion file (data/motions/<id>.json)."""
    return {path.stem for path in MOTIONS.glob("*.json") if path != BASE_POSES}


def restrict_knowledge(kb: Knowledge, keep: set) -> Knowledge:
    """The same knowledge with every move outside `keep` removed.

    All the tables keyed by move id are filtered, so that no step, bridge,
    opener or closer can come from a removed move. Position changes stay:
    they describe the videos, not the moves.
    """
    def ids(table: dict) -> dict:
        return {i: v for i, v in table.items() if i in keep}

    pairs = {(a, b): v for (a, b), v in kb.pairs.items() if a in keep and b in keep}
    return replace(
        kb,
        moves=ids(kb.moves),
        pairs=pairs,
        successors={a: [(b, c) for b, c in succ if b in keep] for a, succ in ids(kb.successors).items()},
        phase_counts=ids(kb.phase_counts),
        move_styles=ids(kb.move_styles),
        alternating=kb.alternating & keep,
        arrivals={k: Counter(ids(c)) for k, c in kb.arrivals.items()},
        arrivals_any={k: Counter(ids(c)) for k, c in kb.arrivals_any.items()},
        openers=Counter(ids(kb.openers)),
        closers=Counter(ids(kb.closers)),
        routes={},
    )


def route_positions(kb: Knowledge) -> set:
    """Positions that a large share of the supported position changes touch."""
    touches, total = Counter(), 0
    for change in kb.supported:
        count = kb.changes[change][0]
        total += count
        for position in change:
            touches[position] += count
    return {p for p, c in touches.items() if c >= ROUTE_MIN_SHARE * total}


# --- Facts about one move and one link --------------------------------------

def step_duration(move: dict) -> int:
    """Seconds for one side of a move: the median from the videos."""
    return max(1, int(move["usage"]["median_s"]))


def move_cost(move: dict) -> int:
    """Seconds a move takes in the workout, both sides included."""
    return step_duration(move) * (2 if move["unilateral"] else 1)


def main_mode(move: dict) -> str:
    """The move's most common mode. Ties go to the alphabetically first."""
    modes = move["usage"]["modes"] or {"hold": 1}
    return max(sorted(modes), key=lambda m: modes[m])


def describe_link(kb: Knowledge, prev: dict | None, step: dict) -> dict:
    """How a step connects to the previous step, with the evidence for it.

    The order of the checks matters: an observed pair is the strongest
    evidence, then the same position, then a supported position change.
    """
    if prev is None:
        return {"kind": "start", "evidence": 0, "videos": 0}
    pair = kb.pairs.get((prev["exercise_id"], step["exercise_id"]))
    if pair:
        return {"kind": "observed", "evidence": pair[0], "videos": pair[1]}
    change = (prev["end_position"], step["position"])
    count, videos = kb.changes.get(change, (0, 0))
    kind = "same_position" if change[0] == change[1] else "position_change"
    return {"kind": kind, "evidence": count, "videos": videos}


def position_route(kb: Knowledge, start: str, goal: str) -> list | None:
    """Cached wrapper of find_route (the search runs once per position pair)."""
    if (start, goal) not in kb.routes:
        kb.routes[(start, goal)] = find_route(kb, start, goal)
    return kb.routes[(start, goal)]


def find_route(kb: Knowledge, start: str, goal: str) -> list | None:
    """Shortest list of positions from start to goal using supported changes.

    Breadth-first search. Neighbours are tried in order of how often the
    change happens, so of two equally short routes the more common one wins.
    """
    if start == goal:
        return [start]
    neighbours = defaultdict(list)
    for a, b in sorted(kb.supported, key=lambda c: (-kb.changes[c][0], c)):
        neighbours[a].append(b)
    came_from = {start: None}
    queue = deque([start])
    while queue:
        here = queue.popleft()
        for there in neighbours[here]:
            if there in came_from:
                continue
            came_from[there] = here
            if there == goal:
                route = [goal]
                while came_from[route[-1]] is not None:
                    route.append(came_from[route[-1]])
                return route[::-1]
            queue.append(there)
    return None


# --- The composer -----------------------------------------------------------

@dataclass
class Plan:
    """A candidate next move and the bridge moves needed to reach it."""
    move: dict
    bridges: list        # library entries, in order
    cost: int            # seconds, including bridges and position changes


@dataclass
class Composer:
    kb: Knowledge
    minutes: float
    focus: list
    style: str | None
    seed: int
    rng: random.Random = field(init=False)
    steps: list = field(default_factory=list)
    uses: Counter = field(default_factory=Counter)
    last_used: dict = field(default_factory=dict)   # id -> step index
    block_moves: int = 0                            # moves in current block
    block_position: str | None = None               # position of current block
    position_blocks: Counter = field(default_factory=Counter)  # blocks per position
    main_blocks: Counter = field(default_factory=Counter)      # main-part blocks per position
    position_s: Counter = field(default_factory=Counter)  # main-part seconds per position
    main_plan_s: int = 0                                  # planned main-part length
    cooldown_positions: set = field(default_factory=set)  # positions used in the cool-down
    closer: dict | None = None                            # the wanted closing move
    routes_ok: set = field(init=False)                    # route positions
    target_s: Counter = field(default_factory=Counter)  # main-part seconds per target
    main_s: int = 0                                     # main-part seconds, no bridges

    def __post_init__(self):
        self.rng = random.Random(self.seed)
        self.routes_ok = route_positions(self.kb)

    # -- state helpers --

    @property
    def clock(self) -> int:
        return self.steps[-1]["end_s"] if self.steps else 0

    @property
    def current(self) -> dict | None:
        return self.steps[-1] if self.steps else None

    def current_end(self) -> str | None:
        return self.current["end_position"] if self.steps else None

    def hits_focus(self, move: dict) -> bool:
        return not self.focus or bool(set(move["targets"]) & set(self.focus))

    def style_factor(self, move_id: str) -> float:
        counts = self.kb.move_styles.get(move_id)
        if not self.style or not counts:
            return 1.0
        return STYLE_WEIGHT ** (counts[self.style] / sum(counts.values()))

    def available(self, move_id: str) -> bool:
        """Not the current move, not used too often, not used too recently."""
        if self.current and self.current["exercise_id"] == move_id:
            return False
        if self.uses[move_id] >= MAX_USES_PER_MOVE:
            return False
        last = self.last_used.get(move_id)
        return last is None or len(self.steps) - last > MIN_STEPS_BEFORE_REUSE

    # -- adding steps --

    def add_move(self, move: dict, phase: str, bridge: bool) -> None:
        """Append a move; a one-sided move is appended for both sides."""
        sides = ["side_a", "side_b"] if move["unilateral"] else [
            "alternating" if move["id"] in self.kb.alternating else "both"]
        # A block is a run of non-bridge moves in one position. Bridge steps
        # pass through a position without starting a block there.
        if not bridge:
            if move["position"] != self.block_position or self.current_end() != move["position"]:
                self.block_position = move["position"]
                self.block_moves = 0
                self.position_blocks[move["position"]] += 1
                if phase == "main":
                    self.main_blocks[move["position"]] += 1
            self.block_moves += 1
        if phase == "cooldown":
            self.cooldown_positions.add(move["position"])
        mode = main_mode(move)
        reps = move["usage"].get("median_reps") if mode in ("reps", "pulse") else None
        for side in sides:
            start = self.clock
            if self.current_end() not in (None, move["position"]):
                start += POSITION_CHANGE_S[PACING]
            step = {
                "n": len(self.steps) + 1,
                "start_s": start,
                "end_s": start + step_duration(move),
                "phase": phase,
                "exercise_id": move["id"],
                "name": move["name"],
                "kind": move["kind"],
                "mode": mode,
                "side": side,
                "reps": reps,
                "position": move["position"],
                "end_position": move["end_position"],
                "targets": move["targets"],
                "bridge": bridge,
            }
            step["link"] = describe_link(self.kb, self.current, step)
            if phase == "main":
                self.position_s[move["position"]] += step["end_s"] - step["start_s"]
            if phase == "main" and not bridge:
                self.main_s += step["end_s"] - step["start_s"]
                for target in move["targets"]:
                    self.target_s[target] += step["end_s"] - step["start_s"]
            step["description"] = move["description"]
            self.steps.append(step)
        self.uses[move["id"]] += 1
        self.last_used[move["id"]] = len(self.steps) - 1

    def add_plan(self, plan: Plan, phase: str) -> None:
        for bridge in plan.bridges:
            self.add_move(bridge, phase, bridge=True)
        self.add_move(plan.move, phase, bridge=False)

    # -- planning --

    def pick_bridge(self, came_from: str, arrive: str, phase: str, avoid: set) -> dict | None:
        """The real move to do on arriving in a position during a bridge.

        First choice: a travelling move from `came_from` to `arrive`. Then the
        move the instructor most often does first after this exact change,
        then the move she most often does first in that position after any
        change, then the most used move in that position in this phase.
        Two-sided moves are preferred, because a one-sided bridge takes twice
        as long. Ties are broken by id so the choice is deterministic.
        """
        def ok(move_id):
            return move_id not in avoid and self.available(move_id) and self.kb.sides_connect(move_id)

        travelling = [m for m in self.kb.moves.values()
                      if m["position"] == came_from and m["end_position"] == arrive
                      and m["position"] != m["end_position"] and ok(m["id"])]
        if travelling:
            return max(travelling, key=lambda m: (sum(self.kb.phase_counts.get(m["id"], {}).values()), m["id"]))
        sources = [self.kb.arrivals.get((came_from, arrive), Counter()),
                   self.kb.arrivals_any.get(arrive, Counter()),
                   Counter({i: c[phase] for i, c in self.kb.phase_counts.items()
                            if self.kb.moves[i]["position"] == arrive})]
        for counts in sources:
            options = [i for i, c in counts.items() if c > 0 and ok(i)
                       and self.kb.moves[i]["position"] == arrive
                       and self.kb.moves[i]["end_position"] == arrive]
            if options:
                best = max(options, key=lambda i: (not self.kb.moves[i]["unilateral"],
                                                   self.kb.usable_in(i, phase), counts[i], i))
                return self.kb.moves[best]
        return None

    def plan_to(self, move: dict, phase: str) -> Plan | None:
        """How to reach `move` from the current step, or None if impossible."""
        here = self.current_end()
        cost = move_cost(move)
        if here is None:
            return Plan(move, [], cost)
        route = position_route(self.kb, here, move["position"])
        if route is None:
            return None
        bridges, avoid = [], {move["id"]}
        position, i = here, 1
        while i < len(route):
            last_hop = i == len(route) - 1
            bridge = self.pick_bridge(position, route[i], phase, avoid)
            if last_hop and (bridge is None or bridge["position"] == route[i]):
                # The wanted move itself makes the last change.
                break
            if bridge is None:
                return None
            if bridge["position"] != position:
                cost += POSITION_CHANGE_S[PACING]
            cost += move_cost(bridge)
            bridges.append(bridge)
            avoid.add(bridge["id"])
            position = bridge["end_position"]
            i += 1
        if position != move["position"]:
            cost += POSITION_CHANGE_S[PACING]
        return Plan(move, bridges, cost)

    def candidates(self, phase: str, budget_left: int, exclude: set) -> list:
        """Every move usable now, with its plan, that fits the time left."""
        plans = []
        for move_id in sorted(self.kb.moves):
            if move_id in exclude or not self.kb.usable_in(move_id, phase):
                continue
            if not self.available(move_id):
                continue
            plan = self.plan_to(self.kb.moves[move_id], phase)
            if plan and plan.cost <= budget_left + PHASE_OVERRUN_S:
                plans.append(plan)
        return plans

    def weighted_choice(self, plans: list, weight) -> Plan:
        weights = [weight(p) for p in plans]
        return self.rng.choices(plans, weights=weights, k=1)[0]

    def base_weight(self, plan: Plan, phase: str) -> float:
        """How typical the move is in this phase, before any link bonus.

        The square root keeps the few very common moves from crowding out
        the rest of the library.
        """
        move_id = plan.move["id"]
        return math.sqrt(self.kb.phase_counts[move_id][phase]) * self.common_factor(move_id, phase)

    def common_factor(self, move_id: str, phase: str) -> float:
        """Weight factors used for every pick, observed or not.

        The phase share makes a move that the instructor mostly uses in this
        phase more likely than one she uses here only now and then.
        """
        move = self.kb.moves[move_id]
        weight = self.kb.phase_share(move_id, phase) * self.style_factor(move_id)
        if self.uses[move_id]:
            weight *= REUSE_WEIGHT
        if move["position"] == self.current_end():
            weight *= SAME_POSITION_WEIGHT
        else:
            weight *= REVISIT_WEIGHT ** self.position_blocks[move["position"]]
        if phase == "main" and not self.focus:
            weight /= 1 + TARGET_BALANCE * self.worked_share(move)
        return weight

    def worked_share(self, move: dict) -> float:
        """Share of the main part so far spent on the move's most-worked target."""
        if not self.main_s:
            return 0.0
        return max(self.target_s[t] for t in move["targets"]) / self.main_s

    def choose_next(self, phase: str, budget_left: int, exclude: set = frozenset()) -> Plan | None:
        plans = self.candidates(phase, budget_left, exclude)
        if phase == "main" and self.focus:
            on_focus = [p for p in plans if self.hits_focus(p.move)]
            plans = on_focus or plans
        here = self.current_end()
        if phase == "main" and not self.focus:
            plans = self.spread_positions(plans)
        if phase == "cooldown":
            plans = [p for p in plans if not self.goes_back(p) and self.keeps_closer_reachable(p)]
        if phase == "main" and budget_left < NEW_BLOCK_MIN_S:
            plans = [p for p in plans if p.move["position"] == here and not p.bridges]
        if not plans:
            return None
        same = [p for p in plans if p.move["position"] == here]
        direct = [p for p in plans if not p.bridges]
        moving_on = [p for p in direct if p.move["position"] != here]
        if self.block_moves < MIN_BLOCK_MOVES and same:
            pool = same
        elif self.block_moves >= MAX_BLOCK_MOVES and moving_on:
            pool = moving_on
        else:
            pool = direct or plans

        # Prefer what the instructor really did after the current move.
        current_id = self.current["exercise_id"] if self.current else None
        observed = dict(self.kb.successors.get(current_id, []))
        seen = [p for p in pool if p.move["id"] in observed]
        if seen:
            return self.weighted_choice(
                seen, lambda p: observed[p.move["id"]] * self.common_factor(p.move["id"], phase))
        return self.weighted_choice(pool, lambda p: self.base_weight(p, phase))

    def plan_seconds(self, plan: Plan) -> Counter:
        """Seconds the plan spends in each start position."""
        seconds = Counter()
        for move in plan.bridges + [plan.move]:
            seconds[move["position"]] += move_cost(move)
        return seconds

    def spread_positions(self, plans: list) -> list:
        """Full-body balance rules for the main part (see MAX_POSITION_SHARE).

        1. Drop plans that would push a position past its share of the main
           part. 2. While some reachable position has had no main-part block
           yet, drop plans that go back to a non-route position that already
           had one. Staying in the current block is always allowed.
        """
        cap = MAX_POSITION_SHARE * POSITION_CAP_MARGIN * self.main_plan_s
        plans = [p for p in plans
                 if all(self.position_s[pos] + s <= cap for pos, s in self.plan_seconds(p).items())]
        here = self.current_end()
        unused = any(not self.main_blocks[p.move["position"]] for p in plans)
        if unused:
            plans = [p for p in plans
                     if p.move["position"] == here
                     or p.move["position"] in self.routes_ok
                     or not self.main_blocks[p.move["position"]]]
        return plans

    def goes_back(self, plan: Plan) -> bool:
        """Does the plan return to a position the cool-down already left?"""
        here = self.current_end()
        return any(m["position"] != here and m["position"] in self.cooldown_positions
                   for m in plan.bridges + [plan.move])

    def keeps_closer_reachable(self, plan: Plan) -> bool:
        """After this plan, can the closing move still be reached without
        going back to a position the cool-down already used?"""
        if self.closer is None:
            return True
        used = self.cooldown_positions | {m["position"] for m in plan.bridges + [plan.move]}
        route = position_route(self.kb, plan.move["end_position"], self.closer["position"])
        return route is not None and not any(pos in used for pos in route[1:])

    def pick_endpoint(self, counts: Counter, phase: str) -> dict | None:
        """A typical first or last move, weighted by how often it was one."""
        options = [i for i in sorted(counts) if self.kb.usable_in(i, phase)]
        if not options:
            return None
        weights = [counts[i] * self.style_factor(i) for i in options]
        return self.kb.moves[self.rng.choices(options, weights=weights, k=1)[0]]

    # -- phases --

    def fill_phase(self, phase: str, phase_end_s: int, exclude: set = frozenset()) -> None:
        while True:
            plan = self.choose_next(phase, phase_end_s - self.clock, exclude)
            if plan is None:
                return
            self.add_plan(plan, phase)

    def compose(self) -> list:
        total_s = round(self.minutes * 60)
        shares = self.kb.phase_shares
        warmup_end = round(total_s * shares["warmup"])
        main_end = round(total_s * (shares["warmup"] + shares["main"]))

        opener = self.pick_endpoint(self.kb.openers, "warmup")
        if opener:
            self.add_move(opener, "warmup", bridge=False)
        self.fill_phase("warmup", warmup_end)
        self.main_plan_s = main_end - self.clock
        self.fill_phase("main", main_end)
        # The cool-down should not go back to where the main part ended.
        self.cooldown_positions.add(self.current_end())

        # The cool-down ends with a typical closing move. Its time is kept
        # free while the rest of the cool-down is filled.
        closer = self.closer = self.pick_endpoint(self.kb.closers, "cooldown")
        reserve = move_cost(closer) + POSITION_CHANGE_S[PACING] if closer else 0
        exclude = {closer["id"]} if closer else set()
        self.fill_phase("cooldown", total_s - reserve, exclude)
        plan = self.closing_plan(closer, total_s + PHASE_OVERRUN_S - self.clock)
        if plan:
            self.add_plan(plan, "cooldown")
        return form_side_series(self.kb, self.steps)

    def closing_plan(self, wanted: dict | None, budget_left: int) -> Plan | None:
        """The way to the last move, if one fits in the time left.

        The reserve kept for the wanted closing move does not include bridge
        steps, because the cool-down may end anywhere. So if the wanted move
        no longer fits, another typical closing move that fits is used, and
        if none fits, the workout ends without one. A closing move that would
        make the cool-down go back to a position it already left does not fit.
        """
        def fitting(move_id):
            if not self.available(move_id):
                return None
            plan = self.plan_to(self.kb.moves[move_id], "cooldown")
            if plan and plan.cost <= budget_left and not self.goes_back(plan):
                return plan
            return None

        if wanted and fitting(wanted["id"]):
            return fitting(wanted["id"])
        options = {i: fitting(i) for i in sorted(self.kb.closers) if self.kb.usable_in(i, "cooldown")}
        options = {i: p for i, p in options.items() if p}
        if not options:
            return None
        ids = list(options)
        weights = [self.kb.closers[i] * self.style_factor(i) for i in ids]
        return options[self.rng.choices(ids, weights=weights, k=1)[0]]


# --- Side series ------------------------------------------------------------

def series_sizes(count: int) -> list:
    """Split a run of `count` one-sided moves into balanced series."""
    series = -(-count // SIDE_SERIES_MAX_MOVES)  # ceiling division
    return [count // series + (1 if i < count % series else 0) for i in range(series)]


def form_side_series(kb: Knowledge, steps: list) -> list:
    """Reorder one-sided moves into side series, as the instructor does.

    The composer emits each one-sided move as side_a, side_b. Here a run of
    such pairs that are next to each other, in one phase and one position,
    with no bridge and no travelling move, becomes: the first side of up to
    SIDE_SERIES_MAX_MOVES moves in order, then their second side in the same
    order. Because the run never leaves its position, the second side always
    comes before the block's position is left and before the phase ends.
    Times are recomputed (they do not change, as there is no position change
    inside a run), and so is every link, because the neighbours change.
    """
    def is_pair(i):
        a = steps[i]
        b = steps[i + 1] if i + 1 < len(steps) else None
        return (b is not None and a["side"] == "side_a" and b["side"] == "side_b"
                and a["exercise_id"] == b["exercise_id"] and not a["bridge"]
                and a["position"] == a["end_position"])

    ordered, i = [], 0
    while i < len(steps):
        if not is_pair(i):
            ordered.append(steps[i])
            i += 1
            continue
        run = [i]
        j = i + 2
        while (j < len(steps) and is_pair(j) and steps[j]["phase"] == steps[i]["phase"]
               and steps[j]["position"] == steps[i]["position"]):
            run.append(j)
            j += 2
        start = 0
        for size in series_sizes(len(run)):
            chunk = run[start:start + size]
            ordered += [steps[k] for k in chunk] + [steps[k + 1] for k in chunk]
            start += size
        i = j

    clock, prev = 0, None
    for n, step in enumerate(ordered, 1):
        length = step["end_s"] - step["start_s"]
        if prev is not None and prev["end_position"] != step["position"]:
            clock += POSITION_CHANGE_S[PACING]
        description = step.pop("description")
        step.update(n=n, start_s=clock, end_s=clock + length)
        step["link"] = describe_link(kb, prev, step)
        step["description"] = description  # keep the key order of the output
        clock += length
        prev = step
    return ordered


# --- Output -----------------------------------------------------------------

def compose_workout(minutes: float, focus: list | None = None, style: str | None = None,
                    seed: int = 1, kb: Knowledge | None = None) -> dict:
    """Build a workout and return it in the format of schema/workout.schema.json."""
    kb = kb or load_knowledge()
    focus = sorted(set(focus or []) - {"full_body"})
    steps = Composer(kb, minutes, focus, style, seed).compose()
    return {
        "request": {"minutes": minutes, "focus": focus, "style": style, "seed": seed},
        "pacing": PACING,
        "total_s": steps[-1]["end_s"] if steps else 0,
        "steps": steps,
    }


def focus_share(workout: dict) -> float:
    """Share of the main part's time (bridges not counted) on focus moves."""
    focus = set(workout["request"]["focus"])
    main = [s for s in workout["steps"] if s["phase"] == "main" and not s["bridge"]]
    total = sum(s["end_s"] - s["start_s"] for s in main)
    if not focus or not total:
        return 1.0
    return sum(s["end_s"] - s["start_s"] for s in main if focus & set(s["targets"])) / total


def clock(seconds: int) -> str:
    return f"{seconds // 60:02d}:{seconds % 60:02d}"


def link_text(link: dict, step: dict, prev: dict | None) -> str:
    kind = link["kind"]
    if kind == "start":
        return "start"
    if kind == "observed":
        text = f"observed {link['evidence']}x"
    elif kind == "same_position":
        text = "same position"
    else:
        text = f"{prev['end_position']} -> {step['position']} ({link['evidence']}x)"
    return text + (" [bridge]" if step["bridge"] else "")


def render_text(workout: dict) -> str:
    request = workout["request"]
    title = f"Workout: {request['minutes']} min, focus {', '.join(request['focus']) or 'full body'}"
    if request["style"]:
        title += f", style {request['style']}"
    lines = [title + f", seed {request['seed']}",
             f"Total {clock(workout['total_s'])} ({len(workout['steps'])} steps), pacing {workout['pacing']}", ""]
    header = f"{'#':>3}  {'time':<13}  {'phase':<8}  {'move':<36}  {'side':<11}  {'mode':<9}  {'dur':>4}  {'position':<21}  link"
    lines += [header, "-" * len(header)]
    prev = None
    for step in workout["steps"]:
        time_range = f"{clock(step['start_s'])}-{clock(step['end_s'])}"
        dur = f"{step['end_s'] - step['start_s']}s"
        mode = step["mode"] + (f" x{step['reps']}" if step["reps"] else "")
        position = step["position"]
        if step["end_position"] != position:
            position += ">" + step["end_position"]
        lines.append(
            f"{step['n']:>3}  {time_range:<13}  {step['phase']:<8}  {step['name'][:36]:<36}  "
            f"{step['side']:<11}  {mode:<9}  {dur:>4}  {position:<21}  "
            f"{link_text(step['link'], step, prev)}")
        prev = step
    return "\n".join(lines) + "\n"


def parse_args(argv, kb: Knowledge):
    parser = argparse.ArgumentParser(description="Compose a new workout from the data set.")
    parser.add_argument("--minutes", type=float, required=True, help="Requested length in minutes.")
    parser.add_argument("--focus", default="", help="Comma-separated target areas, e.g. core,glutes.")
    parser.add_argument("--style", choices=kb.styles, help="Prefer moves from routines of this style.")
    parser.add_argument("--seed", type=int, default=1, help="Random seed. Same seed, same workout.")
    parser.add_argument("--animated-only", action="store_true",
                        help="Use only moves that have a motion file in data/motions.")
    parser.add_argument("--format", choices=["json", "text"], default="json")
    parser.add_argument("--out", help="Write to this file instead of stdout.")
    args = parser.parse_args(argv)
    args.focus = [f.strip() for f in args.focus.split(",") if f.strip()]
    unknown = [f for f in args.focus if f not in kb.targets]
    if unknown:
        parser.error(f"unknown focus {unknown}; choose from {', '.join(kb.targets)}")
    if args.minutes <= 0:
        parser.error("--minutes must be positive")
    return args


def main(argv=None) -> int:
    kb = load_knowledge()
    args = parse_args(argv, kb)
    if args.animated_only:
        kb = restrict_knowledge(kb, animated_ids())
    workout = compose_workout(args.minutes, args.focus, args.style, args.seed, kb)
    if args.format == "json":
        text = json.dumps(workout, indent=1, ensure_ascii=False) + "\n"
    else:
        text = render_text(workout)
    if args.out:
        Path(args.out).write_text(text)
    else:
        sys.stdout.write(text)
    total, wanted = workout["total_s"], args.minutes * 60
    if abs(total - wanted) > TOTAL_TOLERANCE * wanted:
        print(f"warning: total {total} s is more than {TOTAL_TOLERANCE:.0%} away from {wanted:.0f} s",
              file=sys.stderr)
    share = focus_share(workout)
    if share < FOCUS_MIN_SHARE:
        # Some areas (for example wrists or neck) have too few moves in the
        # library to fill the main part. Say so instead of hiding it.
        print(f"warning: only {share:.0%} of the main part hits the focus "
              f"(wanted {FOCUS_MIN_SHARE:.0%}); the library has too few moves for it",
              file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
