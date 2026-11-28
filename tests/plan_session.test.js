/*
 * Tests for the session features that workouts made from session plans use:
 * a pace per step and clock blocks (amrap, emom, for time). See
 * player/session.js and scripts/plan_to_workout.py.
 *
 * Run with:  node --test tests/*.test.js
 */
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createSession, DEFAULT_LEAD_IN_S } = require("../player/session.js");

const ROOT = path.resolve(__dirname, "..");
const BUILT = path.join(ROOT, "examples", "plans", "built");
const OLD_WORKOUTS = [
  path.join(ROOT, "workouts", "full-body-20min.json"),
  path.join(ROOT, "examples", "strength-circuit.sample.json"),
  path.join(ROOT, "examples", "core-glutes-15min.json"),
  path.join(ROOT, "workouts", "mobility-march-day-08.json"),
];

/*
 * Steps laid out back to back (plus `gap` seconds before a step). Each spec:
 * { seconds, mode, pace, rest, clock, gap }.
 */
function workout(pacing, specs) {
  let t = 0;
  const steps = specs.map((spec, i) => {
    t += spec.gap || 0;
    const step = {
      n: i + 1, start_s: t, end_s: t + spec.seconds, phase: "main",
      exercise_id: spec.rest ? "rest" : `move-${i + 1}`, name: spec.rest ? "Rest" : `Move ${i + 1}`,
      mode: spec.mode || "reps", side: "both", reps: 10, position: "standing", end_position: "standing",
      rest: Boolean(spec.rest),
    };
    if (spec.pace) step.pace = spec.pace;
    if (spec.clock) step.clock = spec.clock;
    t += spec.seconds;
    return step;
  });
  return { pacing, total_s: t, steps };
}

function startAtWork(s) {
  s.start();
  s.tick(DEFAULT_LEAD_IN_S);
}

test("the plan of every existing workout is as before the change", () => {
  for (const file of OLD_WORKOUTS) {
    const w = JSON.parse(fs.readFileSync(file, "utf8"));
    const s = createSession(w);
    // The rule before the change: each step's lead-in is its gap to the previous step.
    let offset = -DEFAULT_LEAD_IN_S;
    w.steps.forEach((step, i) => {
      const positionS = i ? Math.max(0, step.start_s - w.steps[i - 1].end_s) : DEFAULT_LEAD_IN_S;
      assert.equal(s.plan[i].positionS, positionS, `${file} step ${i + 1}`);
      assert.equal(s.plan[i].offsetS, offset);
      assert.equal(s.plan[i].group, null);
      offset += positionS + step.end_s - step.start_s;
    });
    assert.equal(s.totalS, offset);
  }
});

test("a step's pace wins over the workout's pacing", () => {
  const s = createSession(workout("continuous", [{ seconds: 10, pace: "waits" }, { seconds: 10 }]));
  startAtWork(s);
  assert.equal(s.state.status, "waiting");
  s.tick(30);
  assert.equal(s.state.index, 0, "a waiting step does not move on by itself");
  s.complete();
  assert.equal(s.state.status, "active");

  const t = createSession(workout("self_paced", [{ seconds: 10, pace: "timed" }, { seconds: 10 }]));
  startAtWork(t);
  assert.equal(t.state.status, "active", "a timed rep step runs on its clock");
  t.tick(10);
  assert.equal(t.state.status, "waiting", "the next rep step waits, as self_paced says");
});

test("an unknown pace or clock kind is refused", () => {
  assert.throws(() => createSession(workout("self_paced", [{ seconds: 5, pace: "fast" }])), /pace/);
  assert.throws(() => createSession(workout("self_paced", [{ seconds: 5, clock: { id: 1, kind: "tabata", length_s: 60 } }])),
    /clock kind/);
  assert.throws(() => createSession(workout("self_paced", [
    { seconds: 5, clock: { id: 1, kind: "amrap", length_s: 60 } }, { seconds: 5 },
    { seconds: 5, clock: { id: 1, kind: "amrap", length_s: 60 } },
  ])), /follow each other/);
});

function amrapWorkout() {
  const clock = { id: 1, kind: "amrap", length_s: 120 };
  // One round of two items (30 s and 20 s estimated) in a 120 s AMRAP, then a cool-down step.
  const w = workout("self_paced", [
    { seconds: 30, pace: "waits", clock }, { seconds: 20, pace: "waits", clock },
    { seconds: 40, mode: "hold", pace: "timed", gap: 70 },
  ]);
  return w;
}

test("an amrap repeats its round until its clock ends, then moves on", () => {
  const s = createSession(amrapWorkout());
  assert.equal(s.totalS, 120 + 40, "the block takes its length in the plan");
  startAtWork(s);
  assert.equal(s.state.group.kind, "amrap");
  assert.equal(s.state.group.left, 120);
  s.tick(25);
  s.complete();
  assert.equal(s.state.index, 1);
  s.tick(15);
  s.complete();
  assert.equal(s.state.index, 0, "the last item goes back to the first");
  assert.equal(s.state.group.round, 2);
  assert.equal(s.state.status, "waiting", "no 'get into position' inside the block");
  assert.equal(s.state.group.elapsed, 40);
  assert.equal(s.state.workoutElapsed, 40);
  const changes = [];
  s.subscribe((state, change) => changes.push(change));
  s.tick(80.5);
  assert.equal(s.state.index, 2, "the clock ran out: the step after the block");
  assert.equal(s.state.group, null);
  assert.deepEqual(changes, ["advance"]);
  assert.ok(Math.abs(s.state.workoutElapsed - 120.5) < 1e-9);
});

test("an emom interval rests until its clock ends", () => {
  const c1 = { id: 1001, kind: "emom", length_s: 60, interval: 1, intervals: 2 };
  const c2 = { id: 1002, kind: "emom", length_s: 60, interval: 2, intervals: 2 };
  const s = createSession(workout("self_paced", [
    { seconds: 20, pace: "waits", clock: c1 }, { seconds: 40, mode: "hold", rest: true, pace: "timed", clock: c1 },
    { seconds: 20, pace: "waits", clock: c2 }, { seconds: 40, mode: "hold", rest: true, pace: "timed", clock: c2 },
  ]));
  assert.equal(s.totalS, 120);
  startAtWork(s);
  s.tick(10);
  s.complete(); // done after 10 s: 50 s of rest are left
  assert.equal(s.state.index, 1);
  assert.equal(s.state.stepLeft, 50);
  s.tick(49);
  assert.equal(s.state.index, 1);
  s.tick(1.5);
  assert.equal(s.state.index, 2, "the next interval starts on the minute");
  assert.equal(s.state.group.interval, 2);
  assert.ok(Math.abs(s.state.group.elapsed - 0.5) < 1e-9, "a new interval starts its own clock");
  s.tick(70);
  assert.equal(s.state.status, "finished", "slow work: the interval ends anyway");
});

test("a for-time block counts up and ends after its last step or at the cap", () => {
  const clock = { id: 3, kind: "for_time", length_s: 90, cap_s: 100 };
  const specs = [{ seconds: 45, pace: "waits", clock }, { seconds: 45, pace: "waits", clock }, { seconds: 30, mode: "hold", pace: "timed" }];
  const s = createSession(workout("self_paced", specs));
  assert.equal(s.totalS, 120);
  startAtWork(s);
  s.tick(30);
  s.complete();
  s.tick(30);
  assert.equal(s.state.group.elapsed, 60);
  assert.equal(s.state.group.left, 40, "time left to the cap");
  s.complete();
  assert.equal(s.state.index, 2, "finished before the cap");

  const capped = createSession(workout("self_paced", specs));
  startAtWork(capped);
  capped.tick(100);
  assert.equal(capped.state.index, 2, "the cap ends the block");
});

test("jumping into a clock block starts its clock; moving inside it keeps it", () => {
  const s = createSession(amrapWorkout());
  startAtWork(s);
  s.tick(30);
  s.jumpTo(1);
  assert.equal(s.state.group.elapsed, 30, "a jump inside the block keeps its clock");
  s.jumpTo(2);
  s.jumpTo(0);
  assert.equal(s.state.status, "position", "entering from outside: get into position first");
  s.next();
  assert.equal(s.state.group.elapsed, 0);
  s.restart();
  assert.equal(s.state.group, null);
});

test("every built example plays for the length in its file", () => {
  const files = fs.readdirSync(BUILT).filter((f) => f.endsWith(".json"));
  assert.ok(files.length >= 5);
  for (const file of files) {
    const w = JSON.parse(fs.readFileSync(path.join(BUILT, file), "utf8"));
    const s = createSession(w);
    assert.equal(s.totalS, w.total_s - w.steps[0].start_s, file);
    // Play it through: a second of work, then done whenever a step waits.
    s.start();
    for (let i = 0; i < 100000 && s.state.status !== "finished"; i += 1) {
      s.tick(1);
      if (s.state.status === "waiting") s.complete();
    }
    assert.equal(s.state.status, "finished", file);
  }
});
