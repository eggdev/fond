#!/usr/bin/env node
/*
 * The sampled check: plays every motion file through the engine
 * (player/motion.js) across the whole cycle, as the player shows it, and
 * measures faults that happen between keyframes, where
 * scripts/validate_motions.py does not look. It prints JSON for
 * `validate_motions.py --sampled`, which turns the findings into warnings.
 *
 *   node scripts/sampled_check.js [--library PATH] [--motions DIR] [--base-poses FILE] [ID ...]
 *
 * --library and --motions work as in player/motion_cli.js; --base-poses
 * (default data/motions/base_poses.json) is for comparing versions. Output:
 *   { thresholds: {...}, files: { id: { playbacks: [...], findings: [...] }
 *                                  or { skipped: reason } or { error } } }
 * A finding: { kind, code, joint, size, unit, t, seconds, playback, message }
 * where t is the share of the playback's cycle (0..1) at the worst moment.
 *
 * Kinds of fault (the numbers authors see in the messages):
 *   1 planted-slide  a hand, foot or knee listed as a floor contact in two
 *                    keyframes in a row slides along the floor between them;
 *   2 drag           a hand, foot or knee that is not planted moves along
 *                    the floor without lifting (a step or hop drawn as a slide);
 *   3 knee-backward  a knee bends backward between keyframes;
 *   4 elbow-backward an elbow bends backward (hyperextends);
 *   5 float          a hand, foot or knee listed as a floor contact in two
 *                    keyframes in a row rises off the floor between them;
 *   6 fold           the torso folds flat onto a thigh (or a thigh passes
 *                    into it) while the figure stands on its feet;
 *   7 through        a hand, foot, forearm or shin passes through the head
 *                    or the trunk, a joint goes into a block or behind a wall,
 *                    or a held weight passes through the body or the floor.
 *
 * What is played: the file as written (side_a for a one-sided file), its
 * mirror image (side_b), the change of sides in an alternating step (for a
 * one-sided file, in reps, and in a hold when the move is held), and the left
 * half of a file with both sides (its wrap from the last left keyframe back to
 * the start). A hold is sampled over one breath. A generated file (the ride
 * generator) is skipped: the validator samples it already.
 */
"use strict";
const fs = require("fs");
const path = require("path");
const M = require("../player/motion.js");
const { loadLibrary, kneeBends } = require("../player/motion_cli.js");

const ROOT = path.resolve(__dirname, "..");
const BASE_POSES_FILE = path.join(ROOT, "data", "motions", "base_poses.json");

// --- Thresholds ------------------------------------------------------------
// Calibrated on the fourth review's labelled files: the originals that
// reviewers repaired (faults) and the repaired and untouched files (good).
const T = {
  // Samples per playback: at least this many per cycle, and at least one
  // every SAMPLE_MAX_S seconds.
  SAMPLES_MIN: 240,
  SAMPLE_MAX_S: 0.02,
  // A joint counts as on the floor while its surface is within this many
  // metres of the lowest it gets in the playback (some base poses rest a
  // hand a little above the floor: downward_dog 3 cm, side_plank 1.2 cm),
  // and that lowest point is itself within FLOOR_REACH_M of the floor.
  FLOOR_BAND_M: 0.015,
  FLOOR_REACH_HAND_M: 0.045,
  FLOOR_REACH_M: 0.025,
  // Kind 1: a planted hand, foot or knee that slides farther than this.
  PLANTED_SLIDE_M: 0.06,
  // Kind 2: a free hand, foot or knee that moves farther than this along
  // the floor without lifting.
  DRAG_M: 0.2,
  // Kind 5: a planted hand, foot or knee that rises more than this above
  // the higher of its two keyframe heights.
  FLOAT_M: 0.025,
  // Kind 3: a knee bent backward by more than this many degrees (kneeBends
  // in player/motion_cli.js, which allows for a thigh turned out).
  KNEE_BACKWARD_DEG: 8,
  // Kind 4: an elbow bent backward by more than this many degrees, after
  // allowing ELBOW_TWIST_DEG of upper-arm rotation (plus
  // ELBOW_TWIST_PER_DEG per degree that the upper arm points out along the
  // shoulder line, as the knee check does).
  ELBOW_BACKWARD_DEG: 8,
  ELBOW_TWIST_DEG: 50,
  ELBOW_TWIST_PER_DEG: 1.5,
  // Kind 6: torso-to-thigh angle below this while the figure stands: a
  // foot within STAND_FOOT_M of the floor, the knee of that thigh more than
  // STAND_KNEE_M above it and the pelvis more than STAND_PELVIS_M, the chest
  // at least STAND_CHEST_M above the pelvis, and the thigh raised: pointing
  // less than THIGH_DOWN_SHARE straight down (a standing forward fold, with
  // the thighs hanging straight down, is a real fold).
  FOLD_DEG: 10,
  STAND_FOOT_M: 0.03,
  STAND_KNEE_M: 0.15,
  STAND_PELVIS_M: 0.45,
  STAND_CHEST_M: 0.1,
  THIGH_DOWN_SHARE: 0.5,
  // Kind 7: how deep (metres) a part must go into the head or the trunk, a
  // block, a wall, the floor, or (for a weight) the body.
  HEAD_THROUGH_M: 0.03,
  TRUNK_THROUGH_M: 0.06,
  BLOCK_THROUGH_M: 0.03,
  WEIGHT_THROUGH_M: 0.1,
  FLOOR_THROUGH_M: 0.02,
};

// Body shapes for kind 7 (radii in metres).
const HEAD_R = 0.1;
const TRUNK_R = 0.11;
const THIGH_R = 0.07;
const KETTLEBELL_R = 0.1;
const KETTLEBELL_REACH_M = 0.16;
const DUMBBELL_HALF_M = 0.17;
const DUMBBELL_HEAD_R = 0.045;
const BARBELL_SLEEVE_M = 0.72;
const BARBELL_PLATE_R = 0.225;

// Joints that can rest on the floor and slide or float: per limb, the
// joints measured, reported once per limb (the worst).
const FLOOR_LIMBS = {
  hand_l: ["hand_l"], hand_r: ["hand_r"],
  foot_l: ["ankle_l", "toe_l"], foot_r: ["ankle_r", "toe_r"],
  knee_l: ["knee_l"], knee_r: ["knee_r"],
};
const LIMB_OF = {};
for (const [limb, joints] of Object.entries(FLOOR_LIMBS)) for (const j of joints) LIMB_OF[j] = limb;
const FLOOR_JOINTS = Object.keys(LIMB_OF);
const MIRROR = (j) => (j.endsWith("_l") ? j.slice(0, -1) + "r" : j.endsWith("_r") ? j.slice(0, -1) + "l" : j);

// Parts that may not pass through the head or the trunk: [name, a, b].
const LIMB_SEGMENTS = [
  ["forearm_l", "elbow_l", "hand_l"], ["forearm_r", "elbow_r", "hand_r"],
  ["shin_l", "knee_l", "ankle_l"], ["shin_r", "knee_r", "ankle_r"],
  ["foot_l", "ankle_l", "toe_l"], ["foot_r", "ankle_r", "toe_r"],
];
const HEAD_SEGMENTS = LIMB_SEGMENTS.concat([["thigh_l", "hip_l", "knee_l"], ["thigh_r", "hip_r", "knee_r"]]);

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => Math.hypot(a[0], a[1], a[2]);
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const unit = (a) => {
  const n = norm(a);
  return n < 1e-9 ? null : scale(a, 1 / n);
};
const DEG = 180 / Math.PI;
const round3 = (x) => Math.round(x * 1000) / 1000;
const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

// Distance from point p to the segment a-b.
function segmentDistance(p, a, b) {
  const ab = sub(b, a);
  const len2 = dot(ab, ab);
  const t = len2 < 1e-12 ? 0 : clamp(dot(sub(p, a), ab) / len2, 0, 1);
  return norm(sub(p, add(a, scale(ab, t))));
}

// Closest distance between segments a-b and c-d (sampled; exact enough
// at the sizes compared here).
function segmentsDistance(a, b, c, d) {
  let best = Infinity;
  for (let i = 0; i <= 8; i += 1) {
    const p = add(a, scale(sub(b, a), i / 8));
    best = Math.min(best, segmentDistance(p, c, d));
  }
  for (let i = 0; i <= 8; i += 1) {
    const p = add(c, scale(sub(d, c), i / 8));
    best = Math.min(best, segmentDistance(p, a, b));
  }
  return best;
}

/*
 * Signed elbow bend in degrees: positive the natural way, negative when the
 * elbow bends backward. The natural direction for the forearm is s x u (s
 * the shoulder line from left to right, u the upper arm): forward for a
 * hanging arm, up for an arm reaching forward, behind the head for an arm
 * overhead. The upper arm can rotate about its own length, which turns that
 * direction; the forearm may turn away from it by a quarter turn plus
 * ELBOW_TWIST_DEG, and by ELBOW_TWIST_PER_DEG more per degree that the
 * upper arm points out along the shoulder line (an arm out to the side can
 * bend any way). An upper arm within 30 degrees of the shoulder line is not
 * judged.
 */
function elbowBends(pose) {
  const axis = unit(sub(pose.shoulder_r, pose.shoulder_l)) || [0, 0, 1];
  const bend = (shoulder, elbow, hand) => {
    const upper = unit(sub(pose[elbow], pose[shoulder]));
    const fore = unit(sub(pose[hand], pose[elbow]));
    if (!upper || !fore) return 0;
    const natural = unit(cross(axis, upper));
    if (!natural) return 0;
    const outOfPlane = Math.asin(clamp(Math.abs(dot(upper, axis)), 0, 1)) * DEG;
    if (outOfPlane > 60) return 0;
    const across = sub(fore, scale(upper, dot(fore, upper)));
    const amount = norm(across);
    if (amount < 1e-9) return 0;
    const turn = Math.acos(clamp(dot(across, natural) / amount, -1, 1)) * DEG;
    const allowed = T.ELBOW_TWIST_DEG + T.ELBOW_TWIST_PER_DEG * outOfPlane;
    return Math.asin(clamp(amount * Math.cos(Math.max(0, turn - allowed) / DEG), -1, 1)) * DEG;
  };
  return { left: bend("shoulder_l", "elbow_l", "hand_l"), right: bend("shoulder_r", "elbow_r", "hand_r") };
}

// How far the knee sits from the line hip-ankle, in metres.
function kneeOffset(pose, s) {
  return segmentDistance(pose[`knee_${s}`], pose[`hip_${s}`], pose[`ankle_${s}`]);
}

// Angle in degrees between the torso (pelvis to chest) and a thigh.
function foldAngle(pose, s) {
  const spine = unit(sub(pose.chest, pose.pelvis));
  const thigh = unit(sub(pose[`knee_${s}`], pose[`hip_${s}`]));
  if (!spine || !thigh) return 180;
  return Math.acos(clamp(dot(spine, thigh), -1, 1)) * DEG;
}

// --- Held weights ------------------------------------------------------------

function dumbbellAxis(pose, side, grip) {
  const forearm = unit(sub(pose[`hand_${side}`], pose[`elbow_${side}`])) || [0, -1, 0];
  const across = unit(sub(pose.shoulder_r, pose.shoulder_l)) || [0, 0, 1];
  const forward = bodyForward(pose);
  const wanted = grip === "across" ? across : forward;
  const square = (d) => unit(sub(d, scale(forearm, dot(d, forearm))));
  return square(wanted) || square(grip === "across" ? forward : across) || [1, 0, 0];
}

// The direction the chest faces (as bodyForward in player/motion.js).
function bodyForward(pose) {
  const up = sub(pose.chest, pose.pelvis);
  const right = sub(pose.shoulder_r, pose.shoulder_l);
  return unit(cross(up, right)) || [1, 0, 0];
}

// Balls that stand for each held weight: { name, c, r, hand } (hand: the
// arm that holds it, not judged against itself).
function weightBalls(pose, props) {
  const balls = [];
  for (const p0 of props || []) {
    const p = M.propSpec(p0);
    if (p.type === "kettlebell") {
      const arms = p.hand === "both" ? ["l", "r"] : [p.hand === "right" ? "r" : "l"];
      const handle = p.hand === "both" ? scale(add(pose.hand_l, pose.hand_r), 0.5) : pose[`hand_${arms[0]}`];
      const reach = unit(arms.map((s) => sub(pose[`hand_${s}`], pose[`elbow_${s}`])).reduce(add)) || [0, -1, 0];
      balls.push({ name: `kettlebell ${p.id}`, c: add(handle, scale(reach, KETTLEBELL_REACH_M)), r: KETTLEBELL_R, arms });
    } else if (p.type === "dumbbell") {
      const s = p.hand === "right" ? "r" : "l";
      const u = dumbbellAxis(pose, s, p.grip);
      for (const k of [-1, 1]) {
        balls.push({
          name: `dumbbell ${p.id}`, c: add(pose[`hand_${s}`], scale(u, k * (DUMBBELL_HALF_M - DUMBBELL_HEAD_R))),
          r: DUMBBELL_HEAD_R, arms: [s],
        });
      }
    } else if (p.type === "barbell" && (p.plates === undefined || p.plates > 0)) {
      const mid = scale(add(pose.hand_l, pose.hand_r), 0.5);
      const u = unit(sub(pose.hand_r, pose.hand_l)) || [0, 0, 1];
      for (const k of [-1, 1]) {
        balls.push({ name: `barbell ${p.id} plate`, c: add(mid, scale(u, k * BARBELL_SLEEVE_M)), r: p.plates || BARBELL_PLATE_R,
          arms: ["l", "r"], plate: true });
      }
    }
  }
  return balls;
}

// --- Playbacks -------------------------------------------------------------

// A keyframe's floor contacts (no prop contacts), mirrored when needed.
function floorContacts(keyframe, poses, mirrored) {
  return M.keyframeContacts(keyframe, poses).filter((c) => !c.includes("@")).map((c) => (mirrored ? MIRROR(c) : c));
}

// The keyframes of a playback with their times as shares of its cycle.
function keyInfo(motion, poses, mirrored) {
  return motion.keyframes.map((k) => ({ t: k.t, contacts: new Set(floorContacts(k, poses, mirrored)), base: k.base }));
}

// The keyframe segment at cycle share s: [from index, to index] or null.
function segmentAt(keys, loop, s) {
  let i = 0;
  while (i + 1 < keys.length && keys[i + 1].t <= s) i += 1;
  if (i === keys.length - 1) return loop === "cycle" ? [i, 0] : null;
  return [i, i + 1];
}

/*
 * The playbacks to sample for one file: { name, clip, span, share(seconds) ->
 * cycle share or null, keys (or null), loop, judge(seconds) -> whether to
 * judge this sample (false for a part another playback covers) }.
 */
function playbacks(motion, poses, entry) {
  const out = [];
  const sides = motion.sides || "none";
  const held = motion.loop === "hold";
  const modes = (entry && entry.usage && entry.usage.modes) || {};
  const mode = held ? "hold" : motion.loop === "once" ? "flow" : "reps";
  const keyed = (name, view, side, mirrored) => {
    const clip = M.createClip(motion, poses, { mode, side });
    const isHold = clip.playback === "hold";
    const loop = view.loop;
    const span = isHold ? clip.repS : loop === "pingpong" ? view.cycle_s / 2 : view.cycle_s;
    return {
      name, clip, span, loop,
      keys: isHold || view.keyframes.length < 2 ? null : keyInfo(view, poses, mirrored),
      share: (seconds) => (isHold ? null : seconds / span),
      judge: () => true,
    };
  };
  if (sides === "none") out.push(keyed("as written", motion, "both", false));
  else if (sides === "one") {
    out.push(keyed("side_a", motion, "side_a", false));
    out.push(keyed("side_b (mirror image)", motion, "side_b", true));
  } else {
    out.push(keyed("both sides (as written)", motion, "both", false));
    const half = leftHalf(motion);
    // Only the wrap of the left half is new: the rest is in the file as written.
    const lastLeft = half.keyframes.length ? half.keyframes[half.keyframes.length - 1].t : 0;
    for (const [name, side, mirrored] of [["side_a (left half)", "side_a", false], ["side_b (left half, mirror image)", "side_b", true]]) {
      const p = keyed(name, half, side, mirrored);
      if (p.keys) p.judge = (seconds) => seconds / p.span >= lastLeft;
      out.push(p);
    }
  }
  if (sides === "one" && !held) {
    // The change of sides in an alternating step: only the changes are new.
    const nKeys = motion.keyframes.length;
    for (const [name, m, durationS] of [["alternating reps", mode, null], ["alternating hold", "hold", 20]]) {
      if (m === "hold" && !(modes.hold > 0)) continue;
      const clip = M.createClip(motion, poses, { mode: m, side: "alternating", durationS });
      let sideS, rightStart, period;
      if (clip.playback === "loop") {
        sideS = clip.repS;
        rightStart = clip.keyTimes[nKeys];
        period = clip.spanS;
      } else if (clip.playback === "hold") {
        sideS = durationS / 2;
        period = clip.spanS;
        rightStart = period - sideS;
      } else continue;
      if (rightStart === undefined) continue;
      const inChange = (s) => (s >= sideS && s < rightStart) || (clip.playback === "loop" && s >= rightStart + sideS);
      if (rightStart - sideS < 1e-6 && period - (rightStart + sideS) < 1e-6) continue;
      out.push({ name, clip, span: period, loop: "cycle", keys: null, share: (s) => s / period, judge: inChange, change: true });
    }
  }
  return out;
}

// The left half of a file with both sides (as leftHalf in player/motion.js).
function leftHalf(motion) {
  const keyframes = motion.keyframes.filter((k) => k.t < 0.5).map((k) => Object.assign({}, k, { t: k.t * 2 }));
  return Object.assign({}, motion, { keyframes, loop: keyframes.length > 1 ? motion.loop : "hold", cycle_s: motion.cycle_s / 2 });
}

// --- Sampling and measuring ------------------------------------------------

function samplePlayback(p) {
  const n = Math.max(T.SAMPLES_MIN, Math.ceil(p.span / T.SAMPLE_MAX_S));
  const count = p.keys === null && p.clip.playback === "hold" ? 24 : n;
  const samples = [];
  const wraps = p.loop === "cycle" || p.name.startsWith("alternating");
  for (let i = 0; i <= count; i += 1) {
    if (wraps && i === count) break;
    const seconds = (p.span * i) / count;
    const pose = p.clip.poseAt(seconds);
    const world = p.clip.worldAt(seconds);
    const props = p.clip.propsAt(seconds);
    const share = p.share(seconds);
    const seg = p.keys && share !== null ? segmentAt(p.keys, p.loop, Math.min(share, 1 - 1e-9)) : null;
    const clear = {};
    for (const j of M.JOINTS) clear[j] = M.clearanceOf(pose, j, world);
    samples.push({ seconds, share, pose, world, props, seg, clear, judge: p.judge(seconds) });
  }
  return samples;
}

function finding(kind, code, joint, size, unitName, sample, p, message) {
  return {
    kind, code, joint, size: round3(size), unit: unitName,
    t: sample.share === null ? null : round3(sample.share), seconds: round3(sample.seconds), playback: p.name, message,
  };
}

function when(sample, p) {
  const at = sample.share === null ? `${sample.seconds.toFixed(2)} s` : `${sample.share.toFixed(2)} of the cycle`;
  return `at ${at} (${p.name})`;
}

const cm = (m) => `${(m * 100).toFixed(0)} cm`;

// Kinds 1, 2 and 5: hands, feet and knees on the floor.
function floorFindings(samples, p) {
  const out = [];
  const n = samples.length;
  // A change of sides is the engine's own blend (it passes through the first
  // keyframe on each side): a slide there is not in the file.
  if (!n || p.change) return out;
  const wraps = p.loop === "cycle" || p.name.startsWith("alternating");
  for (const j of FLOOR_JOINTS) {
    let lowest = Infinity;
    for (const s of samples) lowest = Math.min(lowest, s.clear[j]);
    if (lowest > (j.startsWith("hand") ? T.FLOOR_REACH_HAND_M : T.FLOOR_REACH_M)) continue;
    const onFloor = samples.map((s) => s.clear[j] <= Math.max(lowest + T.FLOOR_BAND_M, T.FLOOR_BAND_M));
    // Start a cyclic scan where the joint is off the floor, so that a run
    // across the wrap is one run.
    let start = 0;
    if (wraps) {
      const off = onFloor.indexOf(false);
      if (off < 0) start = 0;
      else start = off;
    }
    let anchor = null, best = null;
    for (let k = 0; k <= n; k += 1) {
      if (k === n && !wraps) break;
      const i = (start + k) % n;
      if (k === n && start === 0) break;
      if (!onFloor[i]) {
        anchor = null;
        continue;
      }
      const s = samples[i];
      if (!anchor) {
        anchor = { p: s.pose[j], i };
        continue;
      }
      const d = flat(s.pose[j], anchor.p);
      if (s.judge && (!best || d > best.d)) best = { d, i, from: anchor.i };
    }
    if (best) {
      const s = samples[best.i];
      const planted = s.seg && p.keys[s.seg[0]].contacts.has(j) && p.keys[s.seg[1]].contacts.has(j)
        && samples[best.from].seg && samples[best.from].seg[0] === s.seg[0];
      // A hand that is not a contact in either keyframe around the slide
      // sweeps the mat on purpose (arm circles, snow angels): not judged.
      const carries = (x) => x && p.keys && (p.keys[x.seg[0]].contacts.has(j) || p.keys[x.seg[1]].contacts.has(j));
      if (!planted && j.startsWith("hand") && p.keys && !carries(s) && !carries(samples[best.from])) continue;
      const limit = planted ? T.PLANTED_SLIDE_M : T.DRAG_M;
      if (best.d > limit) {
        const what = planted
          ? `kind 1 planted slide: ${j} is a floor contact in keyframes ${s.seg[0]} and ${s.seg[1]} but slides ${cm(best.d)} along the floor between them`
          : `kind 2 drag: ${j} moves ${cm(best.d)} along the floor without lifting`;
        const from = samples[best.from];
        const span = from.share === null || s.share === null ? when(s, p)
          : `from ${from.share.toFixed(2)} to ${s.share.toFixed(2)} of the cycle (${p.name})`;
        const f = finding(planted ? 1 : 2, planted ? "planted-slide" : "drag", j, best.d, "m", s, p, `${what}, ${span}`);
        f.from_t = from.share === null ? null : round3(from.share);
        out.push(f);
      }
    }
  }
  // Kind 5: a planted joint rises between two keyframes that both list it.
  if (p.keys) {
    for (const j of FLOOR_JOINTS) {
      let best = null;
      for (const s of samples) {
        if (!s.seg || !s.judge) continue;
        const [a, b] = s.seg;
        if (!p.keys[a].contacts.has(j) || !p.keys[b].contacts.has(j)) continue;
        const ends = Math.max(keyClearance(samples, p, a, j), keyClearance(samples, p, b, j));
        const rise = s.clear[j] - ends;
        if (!best || rise > best.rise) best = { rise, s, a, b };
      }
      if (best && best.rise > T.FLOAT_M) {
        out.push(finding(5, "float", j, best.rise, "m", best.s, p,
          `kind 5 float: ${j} is a floor contact in keyframes ${best.a} and ${best.b} but rises ${cm(best.rise)} off the floor between them, ${when(best.s, p)}`));
      }
    }
  }
  return out;
}

// The clearance of joint j at keyframe k of a playback (from the sample
// nearest the keyframe time).
function keyClearance(samples, p, k, j) {
  const t = p.keys[k].t;
  let best = samples[0];
  for (const s of samples) if (s.share !== null && Math.abs(s.share - t) < Math.abs(best.share - t)) best = s;
  return best.clear[j];
}

// Kinds 3, 4, 6 and 7, sample by sample; the worst of each per joint.
function poseFindings(samples, p) {
  const worst = {};
  // In a change of sides (the engine's blend) only a knee or elbow that bends
  // backward is reported: nothing else there is in the file.
  const bendsOnly = Boolean(p.change);
  const keep = (key, value, make) => {
    if (!worst[key] || value > worst[key].value) worst[key] = { value, make };
  };
  for (const s of samples) {
    if (!s.judge) continue;
    const pose = s.pose;
    const knees = kneeBends(pose);
    for (const [side, bend] of [["l", knees.left], ["r", knees.right]]) {
      if (-bend > T.KNEE_BACKWARD_DEG) {
        keep(`knee_${side}`, -bend, () => finding(3, "knee-backward", `knee_${side}`, -bend, "deg", s, p,
          `kind 3 knee backward: knee_${side} bends backward by ${(-bend).toFixed(0)} degrees ` +
          `(${cm(kneeOffset(pose, side))} off the hip-ankle line), ${when(s, p)}`));
      }
    }
    const elbows = elbowBends(pose);
    for (const [side, bend] of [["l", elbows.left], ["r", elbows.right]]) {
      if (-bend > T.ELBOW_BACKWARD_DEG) {
        keep(`elbow_${side}`, -bend, () => finding(4, "elbow-backward", `elbow_${side}`, -bend, "deg", s, p,
          `kind 4 elbow backward: elbow_${side} bends backward by ${(-bend).toFixed(0)} degrees, ${when(s, p)}`));
      }
    }
    if (bendsOnly) continue;
    const pelvisUp = s.clear.pelvis > T.STAND_PELVIS_M;
    const footDown = Math.min(s.clear.ankle_l, s.clear.toe_l, s.clear.ankle_r, s.clear.toe_r) < T.STAND_FOOT_M;
    for (const side of ["l", "r"]) {
      if (!pelvisUp || !footDown || s.clear[`knee_${side}`] < T.STAND_KNEE_M) continue;
      if (pose.chest[1] - pose.pelvis[1] < T.STAND_CHEST_M) continue;
      const thigh = unit(sub(pose[`knee_${side}`], pose[`hip_${side}`]));
      if (!thigh || -thigh[1] > T.THIGH_DOWN_SHARE) continue;
      const angle = foldAngle(pose, side);
      if (angle < T.FOLD_DEG) {
        keep(`fold_${side}`, T.FOLD_DEG - angle, () => finding(6, "fold", `hip_${side}`, angle, "deg", s, p,
          `kind 6 fold: the torso is ${angle.toFixed(0)} degrees from the ${side === "l" ? "left" : "right"} thigh while the figure stands, ${when(s, p)}`));
      }
    }
    for (const [name, a, b] of HEAD_SEGMENTS) {
      const depth = HEAD_R - segmentDistance(pose.head, pose[a], pose[b]);
      if (depth > T.HEAD_THROUGH_M) {
        keep(`head_${name}`, depth, () => finding(7, "through", name, depth, "m", s, p,
          `kind 7 through: the ${name.replace("_", " ")} passes ${cm(depth)} into the head, ${when(s, p)}`));
      }
    }
    for (const [name, a, b] of LIMB_SEGMENTS) {
      const depth = TRUNK_R - segmentsDistance(pose[a], pose[b], pose.pelvis, pose.chest);
      if (depth > T.TRUNK_THROUGH_M) {
        keep(`trunk_${name}`, depth, () => finding(7, "through", name, depth, "m", s, p,
          `kind 7 through: the ${name.replace("_", " ")} passes ${cm(depth)} into the trunk, ${when(s, p)}`));
      }
    }
    for (const j of M.JOINTS) {
      const below = -s.clear[j];
      if (below > T.FLOOR_THROUGH_M) {
        keep(`floor_${j}`, below, () => finding(7, "through", j, below, "m", s, p,
          `kind 7 through: ${j} is ${cm(below)} below the floor or a block top, ${when(s, p)}`));
      }
    }
    if (s.world) {
      for (const [j, depth, what] of blockDepths(pose, s.world)) {
        if (depth > T.BLOCK_THROUGH_M) {
          keep(`block_${j}_${what}`, depth, () => finding(7, "through", j, depth, "m", s, p,
            `kind 7 through: ${j} is ${cm(depth)} inside ${what}, ${when(s, p)}`));
        }
      }
    }
    for (const ball of weightBalls(pose, s.props)) {
      const bottom = ball.c[1] - ball.r;
      if (-bottom > T.FLOOR_THROUGH_M) {
        keep(`weight_floor_${ball.name}`, -bottom, () => finding(7, "through", ball.name, -bottom, "m", s, p,
          `kind 7 through: the ${ball.name} is ${cm(-bottom)} below the floor, ${when(s, p)}`));
      }
      if (ball.plate) continue;
      const parts = [["head", pose.head, pose.head, HEAD_R], ["trunk", pose.pelvis, pose.chest, TRUNK_R],
        ["left thigh", pose.hip_l, pose.knee_l, THIGH_R], ["right thigh", pose.hip_r, pose.knee_r, THIGH_R]];
      for (const [part, a, b, r] of parts) {
        const depth = ball.r + r - segmentDistance(ball.c, a, b);
        if (depth > T.WEIGHT_THROUGH_M) {
          keep(`weight_${ball.name}_${part}`, depth, () => finding(7, "through", ball.name, depth, "m", s, p,
            `kind 7 through: the ${ball.name} passes ${cm(depth)} into the ${part}, ${when(s, p)}`));
        }
      }
    }
  }
  return Object.values(worst).map((w) => w.make());
}

// Joints inside a block (from the side) or behind a wall: [joint, depth, what].
function blockDepths(pose, world) {
  const out = [];
  for (const j of M.JOINTS) {
    const p = pose[j];
    const r = M.CONTACT_RADIUS[j];
    for (const s of world.surfaces) {
      const prop = world.props[s.id];
      if (!prop || !["box", "bench", "step"].includes(prop.type)) continue;
      const inside = Math.min(p[0] - s.x0, s.x1 - p[0], p[2] - s.z0, s.z1 - p[2]);
      const under = s.top - (p[1] - r);
      if (inside > 0 && under > 0) out.push([j, Math.min(inside + r, under), `the ${s.id}`]);
    }
    for (const [id, wall] of Object.entries(world.walls)) {
      const depth = r - (p[0] - wall.x) * wall.sign;
      if (depth > 0) out.push([j, depth, `the wall ${id}`]);
    }
  }
  return out;
}

/*
 * Kind 6 and the knee and elbow checks must not flag what the file shows on
 * purpose at a keyframe that the author chose (a deep fold in child's pose
 * is not standing; a fold base pose like forward_fold is a fold). A fold is
 * judged only where no keyframe of the file folds as far.
 */
function keyframeFolds(motion, poses) {
  let least = 180;
  for (const k of motion.keyframes) {
    if (!/fold|halfway|deadlift/.test(k.base)) continue;
    const pose = M.normalizePose(M.resolveKeyframe(k, poses), k.airborne || 0);
    least = Math.min(least, foldAngle(pose, "l"), foldAngle(pose, "r"));
  }
  return least;
}

function checkMotion(motion, poses, entry) {
  if (motion.generator) return { skipped: `generated (${motion.generator}); the validator samples it` };
  const result = { playbacks: [], findings: [] };
  const foldFloor = keyframeFolds(motion, poses);
  for (const p of playbacks(motion, poses, entry)) {
    result.playbacks.push(p.name);
    const samples = samplePlayback(p);
    let found = floorFindings(samples, p).concat(poseFindings(samples, p));
    found = found.filter((f) => f.kind !== 6 || f.size < foldFloor - 5);
    result.findings.push(...found);
  }
  result.findings = mergeFindings(result.findings);
  return result;
}

// The worst finding per kind and limb across playbacks (a fault of the left
// hand on side_a is the same fault as the right hand on side_b).
function mergeFindings(findings) {
  const best = {};
  for (const f of findings) {
    const mirrored = /mirror/.test(f.playback);
    let joint = mirrored ? MIRROR(f.joint) : f.joint;
    if (LIMB_OF[joint]) joint = LIMB_OF[joint];
    const key = `${f.kind}:${f.code}:${joint}:${f.kind === 7 ? f.message.replace(/ \d+ cm.*$/, "") : ""}`;
    const kindKey = f.kind === 7 ? key : `${f.kind}:${joint}`;
    if (!best[kindKey] || f.size > best[kindKey].size) best[kindKey] = f;
  }
  return Object.values(best).sort((a, b) => a.kind - b.kind || b.size - a.size);
}

function main(argv) {
  const args = argv.slice();
  const take = (name) => {
    const i = args.indexOf(name);
    if (i < 0) return null;
    const v = args[i + 1];
    args.splice(i, 2);
    return v;
  };
  const libraryPath = take("--library");
  const motionsDir = take("--motions");
  const basePosesFile = take("--base-poses") || BASE_POSES_FILE;
  const lib = loadLibrary(libraryPath ? path.resolve(libraryPath) : undefined, motionsDir ? path.resolve(motionsDir) : undefined);
  const poses = JSON.parse(fs.readFileSync(basePosesFile, "utf8")).poses;
  const ids = args.length ? args : Object.keys(lib.motionFiles).sort();
  const files = {};
  for (const id of ids) {
    const file = lib.motionFiles[id];
    if (!file) {
      files[id] = { error: "no motion file" };
      continue;
    }
    try {
      const motion = JSON.parse(fs.readFileSync(file, "utf8"));
      files[id] = checkMotion(motion, poses, lib.moves[id]);
    } catch (error) {
      files[id] = { error: error.message };
    }
  }
  process.stdout.write(JSON.stringify({ thresholds: T, files }));
  return 0;
}

if (require.main === module) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  }
}

module.exports = { T, checkMotion, elbowBends, foldAngle };
