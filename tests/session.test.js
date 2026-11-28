/*
 * Tests for player/session.js, the workout state machine.
 *
 * Run with:  node --test tests/*.test.js
 *
 * No browser and no dependencies: node's built-in test runner. The session
 * has no clock of its own, so each test moves time with tick(seconds).
 */
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { createSession, isRepStep, DEFAULT_LEAD_IN_S } = require("../player/session.js");

const ROOT = path.resolve(__dirname, "..");
const FULL_BODY = require(path.join(ROOT, "workouts", "full-body-20min.json"));
const STRENGTH = require(path.join(ROOT, "examples", "strength-circuit.sample.json"));

/*
 * A small workout in the file format. Each spec: { seconds, mode, reps,
 * position, rest }. A change of position adds the 5 s gap the generator uses.
 */
function workout(pacing, specs) {
  let t = 0;
  let previous = null;
  const steps = specs.map((spec, i) => {
    const position = spec.position || "standing";
    if (previous && previous !== position) t += 5;
    const step = {
      n: i + 1, start_s: t, end_s: t + spec.seconds, phase: "main",
      exercise_id: spec.rest ? "recover" : `move-${i + 1}`, name: spec.rest ? "Recover" : `Move ${i + 1}`,
      mode: spec.mode || "hold", side: "both", reps: spec.reps === undefined ? null : spec.reps,
      position, end_position: position, rest: Boolean(spec.rest),
    };
    t += spec.seconds;
    previous = position;
    return step;
  });
  return { pacing, total_s: t, steps };
}

// Tick in small steps until the predicate holds; fail after `limit` seconds.
function runUntil(session, predicate, { step = 0.25, limit = 4000 } = {}) {
  for (let t = 0; t < limit; t += step) {
    if (predicate(session.state)) return;
    session.tick(step);
  }
  assert.fail(`condition not reached within ${limit} s (status ${session.state.status}, step ${session.state.index})`);
}

function record(session) {
  const changes = [];
  session.subscribe((state, change) => changes.push(change));
  return changes;
}

test("a session starts ready, with nothing running", () => {
  const s = createSession(workout("continuous", [{ seconds: 10 }]));
  assert.equal(s.state.status, "ready");
  s.tick(30);
  assert.equal(s.state.status, "ready");
  assert.equal(s.state.workoutLeft, 10);
});

test("a workout without a known pacing model is refused", () => {
  assert.throws(() => createSession({ ...workout("continuous", [{ seconds: 5 }]), pacing: undefined }), /pacing/);
  assert.throws(() => createSession({ ...workout("continuous", [{ seconds: 5 }]), pacing: "fast" }), /pacing/);
});

test("continuous: the real 20-minute workout plays from ready to finished by itself", () => {
  const s = createSession(FULL_BODY);
  const statuses = new Set();
  const indexes = [];
  s.subscribe((state) => {
    statuses.add(state.status);
    if (indexes[indexes.length - 1] !== state.index) indexes.push(state.index);
  });
  assert.equal(s.state.workoutTotal, FULL_BODY.total_s);
  s.start();
  runUntil(s, (st) => st.status === "finished", { step: 0.5 });
  assert.ok(!statuses.has("waiting"), "a continuous workout never waits");
  assert.deepEqual(indexes, FULL_BODY.steps.map((_, i) => i), "every step, in order");
  assert.ok(Math.abs(s.state.actualElapsed - (FULL_BODY.total_s + DEFAULT_LEAD_IN_S)) < 1);
  assert.equal(s.state.workoutLeft, 0);
});

test("continuous: a rep step runs on its clock", () => {
  const s = createSession(workout("continuous", [{ seconds: 20, mode: "reps", reps: 10 }]), { leadInS: 0 });
  s.start();
  assert.equal(s.state.status, "active");
  s.tick(5);
  assert.equal(s.state.stepLeft, 15);
  s.tick(15);
  assert.equal(s.state.status, "finished");
});

test("self-paced: rep steps wait for complete(); holds and rests move on by themselves", () => {
  const s = createSession(STRENGTH);
  s.start();
  runUntil(s, (st) => st.status === "waiting");
  assert.equal(s.state.index, 0);
  assert.equal(s.state.stepLeft, null, "a waiting step has no countdown");
  const before = s.state.stepElapsed;
  s.tick(120);
  assert.equal(s.state.status, "waiting", "it never moves on by itself");
  assert.equal(s.state.stepElapsed, before + 120, "elapsed time counts up");
  const left = s.state.workoutLeft;
  s.tick(60);
  assert.equal(s.state.workoutLeft, left, "time left does not shrink past the estimate");

  let completes = 0;
  const seen = new Set();
  s.subscribe((state) => seen.add(state.status));
  runUntil(s, (st) => {
    if (st.status === "waiting") {
      assert.ok(isRepStep(st.step));
      s.complete();
      completes += 1;
    }
    return s.state.status === "finished";
  });
  const repSteps = STRENGTH.steps.filter(isRepStep).length;
  assert.equal(completes, repSteps, "every rep step waited exactly once");
  assert.ok(seen.has("active") && seen.has("position"));
});

test("self-paced: a rest counts down and moves on by itself", () => {
  const s = createSession(workout("self_paced", [{ seconds: 10, mode: "reps", reps: 8 }, { seconds: 15, rest: true }, { seconds: 10 }]), { leadInS: 0 });
  s.start();
  s.complete();
  assert.equal(s.state.index, 1);
  assert.equal(s.state.status, "active");
  assert.ok(s.state.step.rest);
  s.tick(10);
  assert.equal(s.state.stepLeft, 5);
  s.tick(5);
  assert.equal(s.state.index, 2);
});

test("self-paced: a rep step with no rep count still waits", () => {
  const s = createSession(workout("self_paced", [{ seconds: 30, mode: "reps", reps: null }]), { leadInS: 0 });
  s.start();
  assert.equal(s.state.status, "waiting");
  s.tick(100);
  assert.equal(s.state.status, "waiting");
  s.complete();
  assert.equal(s.state.status, "finished");
});

test("a pulse step waits in self-paced pacing; a hold does not", () => {
  const w = workout("self_paced", [{ seconds: 10, mode: "pulse", reps: 20 }, { seconds: 10, mode: "hold" }, { seconds: 10, mode: "flow" }]);
  const s = createSession(w, { leadInS: 0 });
  s.start();
  assert.equal(s.state.status, "waiting");
  s.complete();
  assert.equal(s.state.status, "active");
  s.tick(10);
  assert.equal(s.state.status, "active");
});

test("get into position: before the first step, and when the body position changes", () => {
  const w = workout("continuous", [{ seconds: 10 }, { seconds: 10 }, { seconds: 10, position: "supine" }]);
  const s = createSession(w, { leadInS: 4 });
  s.start();
  assert.equal(s.state.status, "position");
  assert.equal(s.state.positionLeft, 4);
  assert.equal(s.state.workoutElapsed, 0, "the lead-in is not workout time");
  s.tick(4);
  assert.equal(s.state.status, "active");
  s.tick(10);
  assert.equal(s.state.index, 1);
  assert.equal(s.state.status, "active", "same position: no count");
  s.tick(10);
  assert.equal(s.state.index, 2);
  assert.equal(s.state.status, "position");
  assert.equal(s.state.positionLeft, 5);
  s.tick(2);
  assert.equal(s.state.positionLeft, 3);
  s.tick(3);
  assert.equal(s.state.status, "active");
});

test("no lead-in: the first step starts at once", () => {
  const s = createSession(workout("continuous", [{ seconds: 10 }]), { leadInS: 0 });
  s.start();
  assert.equal(s.state.status, "active");
});

test("pause and resume: the clock stops, and the reason is kept", () => {
  const s = createSession(workout("continuous", [{ seconds: 10 }]), { leadInS: 0 });
  const changes = record(s);
  s.pause();
  assert.equal(s.state.paused, false, "nothing to pause before the start");
  s.start();
  s.tick(3);
  s.pause("hidden");
  assert.equal(s.state.paused, true);
  assert.equal(s.state.pauseReason, "hidden");
  s.tick(50);
  assert.equal(s.state.stepLeft, 7);
  assert.equal(s.state.actualElapsed, 3, "paused time is not workout time");
  s.resume();
  assert.equal(s.state.paused, false);
  assert.equal(s.state.pauseReason, null);
  s.tick(7);
  assert.equal(s.state.status, "finished");
  s.pause();
  assert.equal(s.state.paused, false, "nothing to pause after the end");
  assert.deepEqual(changes, ["start", "pause", "resume", "advance"]);
});

test("toggle: start, pause, resume, and start again when finished", () => {
  const s = createSession(workout("continuous", [{ seconds: 2 }]), { leadInS: 0 });
  s.toggle();
  assert.equal(s.state.status, "active");
  s.toggle();
  assert.equal(s.state.paused, true);
  s.toggle();
  assert.equal(s.state.paused, false);
  s.tick(2);
  assert.equal(s.state.status, "finished");
  s.toggle();
  assert.equal(s.state.status, "active");
  assert.equal(s.state.index, 0);
});

test("next: skips get into position, moves on, finishes from the last step, keeps the paused flag", () => {
  const w = workout("continuous", [{ seconds: 10 }, { seconds: 10, position: "plank" }]);
  const s = createSession(w);
  s.start();
  assert.equal(s.state.status, "position");
  s.next();
  assert.deepEqual([s.state.index, s.state.status], [0, "active"]);
  s.pause();
  s.next();
  assert.deepEqual([s.state.index, s.state.status, s.state.paused], [1, "position", true]);
  s.next();
  s.next();
  assert.equal(s.state.status, "finished");
  s.next();
  assert.equal(s.state.status, "finished");
});

test("previous: restarts a step that has run, else goes back; from the end, back to the last step", () => {
  const w = workout("continuous", [{ seconds: 10 }, { seconds: 10 }, { seconds: 10 }]);
  const s = createSession(w, { leadInS: 0 });
  s.previous();
  assert.equal(s.state.status, "ready", "nothing before the start");
  s.start();
  s.tick(12);
  assert.equal(s.state.index, 1);
  s.tick(5);
  s.previous();
  assert.deepEqual([s.state.index, s.state.stepElapsed], [1, 0], "past 3 s: restart the step");
  s.tick(1);
  s.previous();
  assert.equal(s.state.index, 0, "early: the step before");
  s.previous();
  assert.equal(s.state.index, 0, "the first step stays the first");
  s.pause();
  s.jumpTo(2);
  s.tick(10);
  assert.equal(s.state.status, "finished");
  s.previous();
  assert.deepEqual([s.state.index, s.state.status], [2, "active"]);
});

test("previous keeps the paused flag", () => {
  const s = createSession(workout("continuous", [{ seconds: 10 }, { seconds: 10 }]), { leadInS: 0 });
  s.start();
  s.tick(11);
  s.pause();
  s.previous();
  assert.deepEqual([s.state.index, s.state.paused], [0, true]);
});

test("jumpTo: goes to a step's get into position and plays; from ready it starts there", () => {
  const w = workout("self_paced", [{ seconds: 10 }, { seconds: 10, mode: "reps", reps: 5 }, { seconds: 10, position: "supine", mode: "reps", reps: 5 }]);
  const s = createSession(w);
  const changes = record(s);
  s.jumpTo(1);
  assert.deepEqual([s.state.index, s.state.status], [1, "waiting"]);
  s.pause();
  s.jumpTo(2);
  assert.deepEqual([s.state.index, s.state.status, s.state.paused], [2, "position", false]);
  s.jumpTo(-1);
  s.jumpTo(3);
  s.jumpTo(1.5);
  assert.equal(s.state.index, 2, "invalid indexes are ignored");
  assert.deepEqual(changes, ["jump", "pause", "jump"]);
});

test("complete() acts only while a step waits", () => {
  const s = createSession(workout("self_paced", [{ seconds: 10 }, { seconds: 10, mode: "reps", reps: 5 }]), { leadInS: 0 });
  const changes = record(s);
  s.complete();
  s.start();
  s.complete();
  assert.deepEqual([s.state.index, s.state.status], [0, "active"]);
  s.tick(10);
  assert.equal(s.state.status, "waiting");
  s.complete();
  assert.equal(s.state.status, "finished");
  assert.deepEqual(changes, ["start", "advance", "complete"]);
});

test("a very short step: one tick may cross several steps and is heard once", () => {
  const w = workout("continuous", [{ seconds: 2 }, { seconds: 2 }, { seconds: 2 }, { seconds: 10 }]);
  const s = createSession(w, { leadInS: 0 });
  const changes = record(s);
  s.start();
  s.tick(1.5);
  assert.equal(s.state.index, 0);
  s.tick(5);
  assert.equal(s.state.index, 3);
  assert.ok(Math.abs(s.state.stepLeft - 9.5) < 1e-9);
  assert.deepEqual(changes, ["start", "advance"]);
});

test("restart: back to ready, with the real time reset", () => {
  const s = createSession(workout("continuous", [{ seconds: 10 }]), { leadInS: 0 });
  s.start();
  s.tick(4);
  s.restart();
  assert.deepEqual([s.state.status, s.state.index, s.state.actualElapsed, s.state.workoutLeft], ["ready", 0, 0, 10]);
});

test("planned times match the workout file", () => {
  const s = createSession(FULL_BODY);
  FULL_BODY.steps.forEach((step, i) => {
    assert.equal(s.plan[i].workStartS, step.start_s);
    assert.equal(s.plan[i].durationS, step.end_s - step.start_s);
  });
  assert.equal(s.totalS, FULL_BODY.total_s);
});
