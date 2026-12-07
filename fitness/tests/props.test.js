/*
 * Tests for equipment (props) in the motion engine (player/motion.js) and
 * the figure renderer (player/figure.js).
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
const BASE = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "motions", "base_poses.json"), "utf8")).poses;
const readMotion = (dir, id) => JSON.parse(fs.readFileSync(path.join(ROOT, dir, `${id}.json`), "utf8"));
const silver = (id) => readMotion("data/silver/motions", id);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

test("a motion without props gives the same frames as before props existed", () => {
  const fixture = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "engine_before_props.json"), "utf8"));
  assert.ok(fixture.clips.length >= 5);
  for (const c of fixture.clips) {
    // The base poses as they were when the frames were recorded: this test is about the engine, not the poses.
    const clip = M.createClip(readMotion("data/motions", c.file), fixture.base_poses, { mode: c.mode, side: c.side, durationS: c.durationS });
    assert.ok(Math.abs(clip.spanS - c.spanS) < 1e-9, `${c.file} span`);
    c.frames.forEach((expected, i) => {
      const pose = clip.poseAt((clip.spanS * i) / 16);
      const got = M.JOINTS.flatMap((j) => pose[j]);
      got.forEach((v, k) => assert.ok(Math.abs(v - expected[k]) < 1e-8, `${c.file} ${c.side} ${c.mode} frame ${i} value ${k}: ${v} != ${expected[k]}`));
    });
    assert.equal(clip.sceneAt(0), null, "no props, nothing extra to draw");
  }
});

test("drawList without a scene is unchanged by the props code", () => {
  const pose = M.basePose("standing", BASE);
  assert.deepEqual(M.drawList(pose, 40, 12), M.drawList(pose, 40, 12, null));
  assert.ok(M.drawList(pose, 40, 12).items.every((item) => item.type !== "prop"));
});

test("hands that hang from a bar stay at the bar in every frame of a pull up", () => {
  const motion = silver("pull-up");
  const bar = motion.props.find((p) => p.type === "bar");
  const clip = M.createClip(motion, BASE, { mode: "reps", side: "both" });
  for (let i = 0; i <= 40; i += 1) {
    const pose = clip.poseAt((clip.spanS * i) / 40);
    for (const hand of ["hand_l", "hand_r"]) {
      assert.ok(Math.abs(pose[hand][1] - bar.at[1]) < 0.02, `frame ${i}: ${hand} at height ${pose[hand][1]}`);
      assert.ok(Math.abs(pose[hand][0] - bar.at[0]) < 0.05, `frame ${i}: ${hand} at x ${pose[hand][0]}`);
    }
    assert.ok(M.floorClearance(pose) > 0, "the hanging figure is off the floor");
  }
});

test("a figure standing on a box rests on its top, and one in front of it on the floor", () => {
  const motion = silver("box-jump");
  const box = motion.props.find((p) => p.type === "box");
  const world = M.buildWorld(motion.props);
  const onBox = motion.keyframes.find((k) => (k.contacts || []).includes("ankle_l@box"));
  const pose = M.placePose(M.resolveKeyframe(onBox, BASE), 0, world, onBox.contacts);
  assert.ok(Math.abs(pose.ankle_l[1] - M.CONTACT_RADIUS.ankle_l - box.size[1]) < 0.02);
  const start = M.placePose(M.resolveKeyframe(motion.keyframes[0], BASE), 0, world, motion.keyframes[0].contacts);
  assert.ok(Math.abs(start.ankle_l[1] - M.CONTACT_RADIUS.ankle_l) < 0.02);
  // Without the box the same keyframe would stand on the floor.
  const floorOnly = M.normalizePose(M.resolveKeyframe(onBox, BASE));
  assert.ok(Math.abs(floorOnly.ankle_l[1] - M.CONTACT_RADIUS.ankle_l) < 0.02);
});

test("no frame of the box jump or step-over goes into the box", () => {
  for (const id of ["box-jump", "dumbbell-box-step-over"]) {
    const motion = silver(id);
    const world = M.buildWorld(motion.props);
    for (const side of ["side_a", "side_b"]) {
      const clip = M.createClip(motion, BASE, { mode: "reps", side });
      const sideWorld = clip.worldAt(0);
      for (let i = 0; i < 60; i += 1) {
        const pose = clip.poseAt((clip.spanS * i) / 60);
        assert.ok(M.floorClearance(pose, sideWorld) > -1e-6, `${id} ${side} frame ${i}`);
      }
    }
    assert.ok(world.surfaces.length === 1);
  }
});

test("props are mirrored for side_b: hands swap and static props move to the other side", () => {
  const motion = {
    exercise_id: "test-one-sided", note: "test motion", sides: "one", loop: "hold", cycle_s: 4.5,
    props: [
      { id: "dumbbell", type: "dumbbell", hand: "left" },
      { id: "box", type: "box", at: [0.6, -0.3] },
      { id: "band", type: "band", from: "hand_l", to: [0.5, 0.2, -0.4] },
    ],
    keyframes: [{ t: 0, base: "standing" }],
  };
  const a = M.createClip(motion, BASE, { side: "side_a" });
  const b = M.createClip(motion, BASE, { side: "side_b" });
  const [dbA, boxA, bandA] = a.propsAt(0);
  const [dbB, boxB, bandB] = b.propsAt(0);
  assert.equal(dbA.hand, "left");
  assert.equal(dbB.hand, "right");
  assert.deepEqual(boxA.at, [0.6, -0.3]);
  assert.deepEqual(boxB.at, [0.6, 0.3]);
  assert.equal(bandB.from, "hand_r");
  assert.deepEqual(bandB.to, [0.5, 0.2, 0.4]);
  assert.equal(bandA.from, "hand_l");
  // The drawn dumbbell follows the right hand on side_b.
  const poseB = b.poseAt(0);
  const line = M.drawList(poseB, 0, 0, b.sceneAt(0)).items.find((item) => item.type === "prop" && item.shape === "line" && item.width === 0.025);
  const hand = M.projectPoint(poseB.hand_r, 0, 0);
  const mid = [(line.from[0] + line.to[0]) / 2, (line.from[1] + line.to[1]) / 2];
  assert.ok(Math.hypot(mid[0] - hand[0], mid[1] - hand[1]) < 1e-6);
  // The box world is mirrored too: a point over the box on side_a is over it on side_b at -z.
  assert.equal(M.supportHeight(a.worldAt(0), 0.6, -0.3), 0.5);
  assert.equal(M.supportHeight(b.worldAt(0), 0.6, 0.3), 0.5);
  assert.equal(M.supportHeight(b.worldAt(0), 0.6, -0.3), 0);
});

test("an alternating step shows the props of the side being played", () => {
  const motion = silver("dumbbell-box-step-over");
  const asym = Object.assign({}, motion, { props: [{ id: "box", type: "box", at: [0, -0.2] }] });
  const clip = M.createClip(asym, BASE, { mode: "reps", side: "alternating" });
  assert.deepEqual(clip.propsAt(0)[0].at, [0, -0.2]);
  assert.deepEqual(clip.propsAt(motion.cycle_s + 2.5)[0].at, [0, 0.2]);
});

test("static props are drawn behind the figure and turn with the heading", () => {
  const motion = silver("bench-press");
  const clip = M.createClip(motion, BASE, { mode: "reps", side: "both" });
  const list = M.drawList(clip.poseAt(0), 40, 12, clip.sceneAt(0));
  const lastBack = list.items.map((item) => item.layer === "back").lastIndexOf(true);
  const firstOther = list.items.findIndex((item) => item.layer !== "back");
  assert.ok(lastBack >= 0 && lastBack < firstOther, "every static prop comes before the figure and the held props");
  // Turned 180 degrees, the bench is drawn where the turned pose is.
  const turned = M.drawList(clip.poseAt(0), 40, 12, clip.sceneAt(0, 180));
  const backX = (l) => l.items.filter((i) => i.layer === "back").flatMap((i) => (i.points || [i.from, i.to]).map((p) => p[0]));
  const centre = (xs) => (Math.min(...xs) + Math.max(...xs)) / 2;
  assert.ok(Math.abs(centre(backX(list)) + centre(backX(turned))) < 0.05);
});

test("the timeline carries the props of each step, and transitions only the held ones", () => {
  const motions = { "bench-press": silver("bench-press"), squat: readMotion("data/motions", "squat") };
  const steps = [
    { exercise_id: "squat", side: "both", mode: "reps", position: "standing", start_s: 0, end_s: 10 },
    { exercise_id: "bench-press", side: "both", mode: "reps", position: "lying", start_s: 15, end_s: 30 },
  ];
  const tl = M.createTimeline({ steps, total_s: 30 }, motions, BASE);
  assert.equal(tl.frameAt(5).scene, null);
  const during = tl.frameAt(11).scene;
  assert.ok(during.props.every((p) => !M.isStaticProp(p)), "transition: held props only");
  assert.deepEqual(tl.frameAt(25).scene.props.map((p) => p.type).sort(), ["barbell", "bench"]);
  assert.ok(tl.firstScene(1).props.length === 2);
});

test("figure.js paints props in a still without errors", () => {
  const calls = [];
  const ctx = new Proxy({}, {
    get: (target, key) => (key in target ? target[key] : (...args) => calls.push([key, args])),
    set: (target, key, value) => { target[key] = value; return true; },
  });
  const canvas = { clientWidth: 300, clientHeight: 300, width: 0, height: 0, getContext: () => ctx };
  globalThis.window = { devicePixelRatio: 1 };
  globalThis.getComputedStyle = () => ({ getPropertyValue: () => "" });
  globalThis.FondMotion = M;
  require(path.join(ROOT, "player", "figure.js"));
  const motions = { "pull-up": silver("pull-up") };
  const tl = M.createTimeline({ steps: [{ exercise_id: "pull-up", side: "both", mode: "reps", position: "hanging", start_s: 0, end_s: 10 }], total_s: 10 }, motions, BASE);
  assert.equal(globalThis.FondFigure.drawStill(canvas, tl, 0), true);
  assert.equal(ctx.strokeStyle !== undefined, true);
  assert.ok(calls.filter(([k]) => k === "stroke").length > 16, "figure lines and prop lines are stroked");
});

test("loadLibrary reads the silver tier like move_library.py does", () => {
  const { loadLibrary } = require(path.join(ROOT, "player", "motion_cli.js"));
  const library = loadLibrary(path.join(ROOT, "data", "silver", "exercises.json"), path.join(ROOT, "data", "silver", "motions"));
  for (const id of ["deadlift", "dumbbell-box-step-over", "pull-up", "bench-press", "kettlebell-swing", "box-jump"]) {
    assert.ok(library.moves[id], id);
    assert.ok(library.motionFiles[id], id);
  }
  assert.deepEqual(library.moves["pull-up"].usage, { modes: { reps: 1 } });
  assert.equal(library.moves["pull-up"].mode, undefined);
  const hold = Object.values(library.moves).find((m) => m.default_mode === "hold");
  assert.deepEqual(hold.usage, { modes: { hold: 1 } });
});
