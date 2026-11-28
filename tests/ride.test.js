/*
 * Tests for the bike rider (player/ride.js) and how the motion engine
 * (player/motion.js) plays it in a workout.
 *
 * Run with:  node --test tests/*.test.js
 */
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const M = require(path.join(ROOT, "player", "motion.js"));
const R = require(path.join(ROOT, "player", "ride.js"));
const BASE = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "motions", "base_poses.json"), "utf8")).poses;
const BIKE = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "silver", "motions", "bike-erg.json"), "utf8"));
const RIDER = M.RIDER;
const PLANK = { exercise_id: "plank", note: "A plank hold for these tests.", sides: "none", loop: "hold", cycle_s: 4,
  keyframes: [{ t: 0, base: "high_plank" }] };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

// The knee bend in degrees (0 = straight leg).
function kneeBend(pose, side) {
  const thigh = sub(pose[`knee_${side}`], pose[`hip_${side}`]);
  const shin = sub(pose[`ankle_${side}`], pose[`knee_${side}`]);
  const cos = (thigh[0] * shin[0] + thigh[1] * shin[1] + thigh[2] * shin[2]) / (Math.hypot(...thigh) * Math.hypot(...shin));
  return (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
}

// Every ride the generator can be asked for, at one cadence.
function allRides(rpm) {
  const rides = [];
  for (const position of ["seated", "standing"]) {
    for (const effort of R.EFFORTS) for (const type of R.RIDE_TYPES) rides.push({ position, effort, type, cadence_rpm: [rpm, rpm] });
  }
  return rides;
}

// Poses over one crank turn (after the posture has settled) with their states.
function samples(ride, frames = 36) {
  const clip = M.createClip(BIKE, BASE, { ride });
  const out = [];
  for (let i = 0; i < frames; i += 1) {
    const t = R.POSTURE_BLEND_S + (clip.spanS * i) / frames;
    out.push({ pose: clip.poseAt(t), state: clip.stateAt(t) });
  }
  return out;
}

const largestMove = (a, b) => Math.max(...M.JOINTS.map((j) => dist(a[j], b[j])));

// A workout of ride steps after a floor move, as the converter writes them.
function rideWorkout() {
  const step = (n, start, end, ride, extra = {}) => Object.assign({
    n, start_s: start, end_s: end, exercise_id: "bike-erg", name: `Ride ${n}`, mode: "work_time", side: "both",
    position: "on_machine", end_position: "on_machine", pace: "timed", ride,
  }, extra);
  return {
    pacing: "continuous", total_s: 200,
    steps: [
      { n: 1, start_s: 0, end_s: 20, exercise_id: "plank", mode: "hold", side: "both", position: "plank", end_position: "plank" },
      step(2, 25, 60, { type: "warm_up", position: "seated", cadence_rpm: [80, 90], effort: "easy" }),
      step(3, 60, 90, { type: "climb", position: "standing", cadence_rpm: [60, 70], resistance: [45, 50], effort: "hard" }),
      step(4, 90, 120, { type: "sprint", position: "seated", cadence_rpm: [105, 115], effort: "all_out" }),
      step(5, 120, 150, null),
      { n: 6, start_s: 155, end_s: 200, exercise_id: "plank", mode: "hold", side: "both", position: "plank", end_position: "plank" },
    ],
  };
}

function rideTimeline() {
  const workout = rideWorkout();
  for (const s of workout.steps) if (s.ride === null) delete s.ride;
  return M.createTimeline(workout, { "bike-erg": BIKE, plank: PLANK }, BASE);
}

test("the bike motion files are generated, not keyframed", () => {
  for (const id of ["bike-erg", "bike"]) {
    const motion = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "silver", "motions", `${id}.json`), "utf8"));
    assert.equal(motion.generator, "ride");
    assert.equal(motion.keyframes, undefined);
  }
});

test("the feet stay on the pedals in every sampled frame of every ride", () => {
  for (const rpm of [40, 80, 130]) {
    for (const ride of allRides(rpm)) {
      for (const { pose, state } of samples(ride)) {
        const pedals = RIDER.pedals(state.crank);
        for (const [side, name] of [[1, "r"], [-1, "l"]]) {
          assert.ok(dist(pose[`ankle_${name}`], RIDER.ankleTarget(state.crank, state.standing, side)) < 0.002,
            `${JSON.stringify(ride)}: ${name} ankle off its pedal`);
          // The ankle sits just behind and above its own pedal.
          assert.ok(dist(pose[`ankle_${name}`], pedals[name]) < 0.1, `${name} ankle far from its pedal`);
          assert.equal(Math.sign(pose[`ankle_${name}`][2]), side, `${name} foot on its own side`);
        }
      }
    }
  }
});

test("the two cranks are opposite each other and 0.17 m long", () => {
  for (const crank of [0, 1, 2.5, 4]) {
    const { r, l } = RIDER.pedals(crank);
    const c = RIDER.geometry.crank;
    assert.ok(Math.abs(Math.hypot(r[0] - c[0], r[1] - c[1]) - 0.17) < 1e-9);
    assert.ok(Math.abs(r[0] - c[0] + (l[0] - c[0])) < 1e-9 && Math.abs(r[1] - c[1] + (l[1] - c[1])) < 1e-9);
  }
});

test("the bones keep their lengths and the hands stay on the handlebar", () => {
  const onBar = (hand, side) => {
    const a = RIDER.barPoint(0, side), b = RIDER.barPoint(1, side);
    const ab = sub(b, a);
    const t = Math.max(0, Math.min(1, ((hand[0] - a[0]) * ab[0] + (hand[1] - a[1]) * ab[1] + (hand[2] - a[2]) * ab[2])
      / (ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2)));
    return dist(hand, [a[0] + ab[0] * t, a[1] + ab[1] * t, a[2] + ab[2] * t]);
  };
  for (const ride of allRides(90)) {
    for (const { pose } of samples(ride, 12)) {
      for (const [joint, parent, len] of M.BONES) {
        assert.ok(Math.abs(dist(pose[joint], pose[parent]) - len) < 1e-9, `${joint} bone length`);
      }
      assert.ok(onBar(pose.hand_r, 1) < 0.01 && onBar(pose.hand_l, -1) < 0.01, `${JSON.stringify(ride)}: hands off the bar`);
      // Bone correction changes nothing: the feet and hands stay put.
      const corrected = M.correctBones(pose);
      for (const j of ["ankle_l", "ankle_r", "hand_l", "hand_r"]) assert.ok(dist(corrected[j], pose[j]) < 1e-9);
    }
  }
});

test("the knees bend forward and stay in a safe range, never locked", () => {
  for (const rpm of [40, 130]) {
    for (const ride of allRides(rpm)) {
      for (const { pose } of samples(ride)) {
        for (const side of ["l", "r"]) {
          const bend = kneeBend(pose, side);
          assert.ok(bend >= 18 && bend <= 120, `${JSON.stringify(ride)}: ${side} knee bends ${bend.toFixed(1)} degrees`);
        }
        const signed = M.kneeBends(pose);
        assert.ok(signed.left > 0 && signed.right > 0, "knees bend the natural way");
      }
    }
  }
  // Seated, the bottom of the stroke keeps a small bend (25 to 35 degrees).
  const seated = samples({ position: "seated", cadence_rpm: [80, 80], effort: "moderate", type: "flat" }, 72);
  const least = Math.min(...seated.map(({ pose }) => Math.min(kneeBend(pose, "l"), kneeBend(pose, "r"))));
  assert.ok(least >= 25 && least <= 35, `seated bottom-of-stroke knee bend ${least}`);
});

test("seated the hips are on the saddle; standing they are off it and forward", () => {
  const g = RIDER.geometry;
  const seated = samples({ position: "seated", cadence_rpm: [80, 80], effort: "moderate", type: "flat" });
  for (const { pose } of seated) {
    assert.ok(Math.abs(pose.pelvis[1] - M.CONTACT_RADIUS.pelvis - g.saddleTop) < 0.02, "pelvis rests on the saddle");
    assert.ok(Math.abs(pose.pelvis[0] - g.saddleX) < 0.05);
  }
  const standing = samples({ position: "standing", cadence_rpm: [65, 65], effort: "hard", type: "climb" });
  const heights = standing.map(({ pose }) => pose.pelvis[1]);
  for (const { pose } of standing) {
    // Off the saddle: above its top, or clear in front of its nose.
    const surface = pose.pelvis[1] - M.CONTACT_RADIUS.pelvis;
    assert.ok(surface > g.saddleTop || pose.pelvis[0] - M.CONTACT_RADIUS.pelvis > g.saddleNoseX, "hips off the saddle");
    assert.ok(surface > g.saddleTop - 0.03, "hips just over the saddle height");
    assert.ok(pose.pelvis[0] > g.saddleX + 0.15, "hips forward over the pedals");
  }
  assert.ok(Math.max(...heights) - Math.min(...heights) > 0.03, "the body rises and falls with the strokes");
});

test("one crank turn takes 60 / rpm seconds", () => {
  for (const rpm of [40, 65, 90, 130]) {
    const track = R.singleTrack({ cadence_rpm: [rpm, rpm] });
    const turn = 60 / rpm;
    assert.ok(Math.abs(track.stateAt(10 + turn).crank - track.stateAt(10).crank - 2 * Math.PI) < 1e-9);
  }
  // The middle of the range.
  assert.equal(R.targetRpm({ cadence_rpm: [60, 70] }), 65);
  const clip = M.createClip(BIKE, BASE, { ride: { cadence_rpm: [100, 110] } });
  assert.ok(Math.abs(clip.repS - 60 / 105) < 1e-12);
});

test("a step without a ride rides seated at 80 rpm, moderate effort", () => {
  assert.deepEqual(R.rideOf(null), R.DEFAULT_RIDE);
  assert.deepEqual(R.DEFAULT_RIDE, { type: "flat", position: "seated", cadence_rpm: [80, 80], effort: "moderate" });
  const timeline = rideTimeline();
  const entry = timeline.entries[4];
  assert.equal(entry.step.ride, undefined);
  const state = entry.clip.stateAt(entry.step.end_s - entry.clipStart - 1);
  assert.equal(state.rpm, 80);
  assert.equal(state.standing, 0);
  assert.deepEqual(R.postureOf(null), R.postureOf({ type: "flat", position: "seated", cadence_rpm: [80, 80], effort: "moderate" }));
});

test("across ride segments the cadence ramps over 2 s and the crank never jumps", () => {
  const timeline = rideTimeline();
  const ride = timeline.entries[2];
  for (const boundary of [60, 90, 120]) {
    const entry = timeline.entryAt(boundary + 1e-6);
    assert.equal(entry.transition, null, "no transition between ride steps");
    const state = (t) => entry.clip.stateAt(t - entry.clipStart);
    const before = timeline.entryAt(boundary - 1e-6);
    const crankBefore = before.clip.stateAt(boundary - before.clipStart).crank;
    assert.ok(Math.abs(state(boundary).crank - crankBefore) < 1e-9, `crank continuous at ${boundary}`);
    const target = R.targetRpm(entry.step.ride || null);
    assert.ok(Math.abs(state(boundary + R.CADENCE_RAMP_S).rpm - target) < 1e-9, "ramp done after 2 s");
    const mid = state(boundary + 1).rpm;
    assert.ok(mid !== target && mid !== state(boundary).rpm, "the cadence is between the two in the middle of the ramp");
  }
  assert.ok(ride.clip.track === timeline.entries[4].clip.track, "consecutive ride steps share one track");
});

test("the pose has no jump at a change of segment or of position", () => {
  const timeline = rideTimeline();
  const dt = 1 / 60;
  // The normal frame-to-frame motion at the fastest cadence of the workout.
  const sprint = samples({ position: "seated", cadence_rpm: [110, 110], effort: "all_out", type: "sprint" }, 200);
  let normal = 0;
  const turn = 60 / 110;
  for (let i = 1; i < sprint.length; i += 1) normal = Math.max(normal, largestMove(sprint[i - 1].pose, sprint[i].pose));
  normal *= (turn / 200) > 0 ? dt / (turn / 200) : 1;
  for (const boundary of [60, 90, 120]) {
    let prev = timeline.frameAt(boundary - 1).pose;
    for (let t = boundary - 1 + dt; t < boundary + 3; t += dt) {
      const pose = timeline.frameAt(t).pose;
      assert.ok(largestMove(prev, pose) <= normal * 1.2 + 1e-6, `jump near ${boundary} at ${t.toFixed(3)}`);
      prev = pose;
    }
  }
  // Seated to standing and back blend over about 1 second.
  const entry = timeline.entryAt(61);
  assert.ok(Math.abs(entry.clip.stateAt(60 + R.POSTURE_BLEND_S / 2 - entry.clipStart).standing - 0.5) < 1e-9);
  assert.equal(entry.clip.stateAt(60 + R.POSTURE_BLEND_S - entry.clipStart).standing, 1);
});

test("the pose is a pure function of the workout and the time", () => {
  const a = rideTimeline(), b = rideTimeline();
  for (const t of [100.37, 30, 61.2, 119.9]) assert.deepEqual(b.frameAt(t).pose, a.frameAt(t).pose);
  // Asking for a later time first changes nothing.
  const c = rideTimeline();
  c.frameAt(140);
  assert.deepEqual(c.frameAt(70.5).pose, a.frameAt(70.5).pose);
});

test("getting on and off the bike: the bike shows only near the bike", () => {
  const timeline = rideTimeline();
  const on = timeline.entries[1];
  assert.ok(on.transition && on.transition.legs.length === 2, "plank to standing, then onto the bike");
  const hasBike = (scene) => Boolean(scene && scene.props.some((p) => p.type === "stationary_bike"));
  // While the figure gets up from the plank there is no bike; then there is.
  assert.equal(hasBike(timeline.frameAt(on.transitionStart + 0.1).scene), false);
  assert.equal(hasBike(timeline.frameAt(on.clipStart - 0.1).scene), true);
  assert.equal(hasBike(timeline.frameAt(on.clipStart + 1).scene), true);
  // The blend ends exactly in the ride's first pose, sitting on the saddle.
  assert.ok(largestMove(timeline.frameAt(on.clipStart - 1e-6).pose, timeline.frameAt(on.clipStart).pose) < 0.01);
  const off = timeline.entries[5];
  assert.ok(off.transition && off.transition.legs.length === 2);
  assert.equal(hasBike(timeline.frameAt(off.transitionStart + 0.1).scene), true);
  assert.equal(hasBike(timeline.frameAt(off.clipStart - 0.1).scene), false);
  // Getting off starts from where the rider was.
  assert.ok(largestMove(timeline.frameAt(off.transitionStart - 1e-6).pose, timeline.frameAt(off.transitionStart + 1e-6).pose) < 0.02);
  // No pose of the transitions goes through the floor.
  for (let t = 20; t < 40; t += 0.05) assert.ok(M.floorClearance(timeline.frameAt(t).pose) > -1e-6);
});

test("the bike is drawn with its crank at the rider's crank angle", () => {
  const clip = M.createClip(BIKE, BASE, {});
  const scene = clip.sceneAt(0.2);
  assert.equal(scene.props[0].type, "stationary_bike");
  assert.ok(Math.abs(scene.props[0].crank - clip.stateAt(0.2).crank) < 1e-12);
  const items = M.drawList(clip.poseAt(0.2), 18, 12, scene).items;
  assert.ok(items.filter((i) => i.type === "prop").length > 10);
});

test("motion files without a generator play exactly as before", () => {
  const clip = M.createClip(PLANK, BASE, { mode: "hold", side: "both" });
  assert.equal(clip.ride, undefined);
  assert.equal(M.buildWorld(PLANK.props), null);
});
