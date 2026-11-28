/*
 * Tests for the sampled check (scripts/sampled_check.js): faults between
 * keyframes, measured by playing small motion files through the engine.
 * The fixtures are in tests/fixtures/sampled/. Two are a labelled pair from
 * a review: quadruped-knee-floats.json (the file as the author wrote it) and
 * quadruped-knee-repaired.json (after the reviewer's repair).
 *
 * Run with:  node --test tests/*.test.js
 */
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const M = require(path.join(ROOT, "player", "motion.js"));
const C = require(path.join(ROOT, "scripts", "sampled_check.js"));
const BASE = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "motions", "base_poses.json"), "utf8")).poses;
const FIXTURES = path.join(__dirname, "fixtures", "sampled");
const fixture = (name) => JSON.parse(fs.readFileSync(path.join(FIXTURES, `${name}.json`), "utf8"));
const check = (name) => C.checkMotion(fixture(name), BASE, null);
const kinds = (result) => result.findings.map((f) => f.kind);

test("a planted hand that slides between two keyframes is kind 1, with its size", () => {
  const found = check("planted-hands-slide").findings.filter((f) => f.kind === 1);
  assert.deepEqual(found.map((f) => f.joint).sort(), ["hand_l", "hand_r"]);
  for (const f of found) {
    assert.ok(Math.abs(f.size - 0.12) < 0.01, `slide ${f.size}`);
    assert.equal(f.unit, "m");
    assert.ok(f.t > 0 && f.t <= 1);
    assert.match(f.message, /floor contact in keyframes 0 and 1/);
  }
});

test("a step drawn as a slide is kind 2; the same step with a lift keyframe is clean", () => {
  const drag = check("foot-drags").findings;
  assert.deepEqual(drag.map((f) => [f.kind, f.joint.slice(-2)]), [[2, "_l"]]);
  assert.ok(drag[0].size > C.T.DRAG_M);
  assert.deepEqual(check("foot-lifted").findings, []);
});

test("a knee behind the hip-ankle line is kind 3, an elbow in front of the shoulder-hand line kind 4", () => {
  const knee = check("knee-backward").findings;
  assert.deepEqual(kinds({ findings: knee }), [3]);
  assert.ok(knee[0].size > 10 && knee[0].unit === "deg");
  const elbow = check("elbow-backward").findings;
  assert.deepEqual(elbow.map((f) => [f.kind, f.joint]), [[4, "elbow_l"]]);
});

test("a planted knee that floats between keyframes is found in the original and gone after the repair", () => {
  const before = check("quadruped-knee-floats").findings.filter((f) => f.kind === 5);
  assert.equal(before.length, 1);
  assert.ok(before[0].size > 0.04, `float ${before[0].size}`);
  assert.deepEqual(check("quadruped-knee-repaired").findings.filter((f) => f.kind === 5), []);
});

test("a forearm through the head is kind 7", () => {
  assert.ok(check("forearm-through-head").findings.some((f) => f.kind === 7 && f.joint === "forearm_l"));
});

test("a quiet file has no findings, and a hold is sampled over one breath", () => {
  const result = check("standing-hold");
  assert.deepEqual(result.findings, []);
  assert.deepEqual(result.playbacks, ["as written"]);
});

test("a one-sided file plays both sides, and a fault is reported once, on the side the file shows", () => {
  const result = check("one-sided-knee");
  assert.deepEqual(result.playbacks, ["side_a", "side_b (mirror image)"]);
  const knees = result.findings.filter((f) => f.kind === 3);
  assert.equal(knees.length, 1);
  assert.equal(knees[0].joint, "knee_l");
});

test("a generated file is skipped", () => {
  const result = C.checkMotion({ exercise_id: "bike", note: "", sides: "none", loop: "cycle", cycle_s: 1, generator: "ride" }, BASE, null);
  assert.match(result.skipped, /generated/);
});

test("no base pose bends an elbow or a knee backward", () => {
  const { kneeBends } = require(path.join(ROOT, "player", "motion_cli.js"));
  for (const [name, base] of Object.entries(BASE)) {
    const pose = M.normalizePose(base.joints);
    const elbows = C.elbowBends(pose), knees = kneeBends(pose);
    for (const bend of [elbows.left, elbows.right]) assert.ok(bend > -3, `${name} elbow ${bend}`);
    for (const bend of [knees.left, knees.right]) assert.ok(bend > -3, `${name} knee ${bend}`);
  }
});

test("the command prints JSON for every file of a motions folder", () => {
  const out = JSON.parse(execFileSync("node", [path.join(ROOT, "scripts", "sampled_check.js"), "--library",
    path.join(ROOT, "data", "exercises.json"), "--motions", path.join(ROOT, "data", "motions"), "squat", "high-plank"], { encoding: "utf8" }));
  assert.deepEqual(Object.keys(out.files).sort(), ["high-plank", "squat"]);
  assert.equal(out.thresholds.DRAG_M, C.T.DRAG_M);
  for (const entry of Object.values(out.files)) assert.ok(Array.isArray(entry.findings));
});
