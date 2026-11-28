/*
 * Tests for the figure painter (player/figure.js): the body parts and their
 * order, the colour of equipment, the turn of the camera by a drag, and the
 * painting itself on a fake canvas.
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
const silver = (id) => JSON.parse(fs.readFileSync(path.join(ROOT, "data", "silver", "motions", `${id}.json`), "utf8"));

globalThis.window = {
  devicePixelRatio: 1,
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
};
globalThis.getComputedStyle = () => ({ getPropertyValue: () => "" });
globalThis.FondMotion = M;
require(path.join(ROOT, "player", "figure.js"));
const F = globalThis.FondFigure;

// A 2D context that records every call and every property set.
function fakeContext() {
  const calls = [];
  const ctx = new Proxy({}, {
    get: (target, key) => (key in target ? target[key] : (...args) => calls.push([key, args])),
    set: (target, key, value) => { calls.push([`=${String(key)}`, [value]]); target[key] = value; return true; },
  });
  return { ctx, calls };
}

test("the body is one torso, one head, a neck and ten limb tubes, far to near", () => {
  const parts = F.bodyParts(M.basePose("standing", BASE), 40);
  assert.equal(parts.filter((p) => p.kind === "hull").length, 1);
  assert.equal(parts.filter((p) => p.kind === "disc").length, 1);
  assert.equal(parts.filter((p) => p.kind === "capsule").length, 11);
  for (let i = 1; i < parts.length; i += 1) assert.ok(parts[i - 1].depth <= parts[i].depth, "sorted far to near");
  // Each side's limbs carry that side's tone; the neck is the head's.
  for (const side of ["l", "r"]) {
    const limbs = parts.filter((p) => p.tone === side);
    assert.equal(limbs.length, 5);
    assert.ok(limbs.every((p) => p.joints.every((j) => j.endsWith(`_${side}`))));
  }
  assert.deepEqual(parts.find((p) => p.kind === "capsule" && p.tone === "head").joints, ["chest", "head"]);
});

test("limb tubes meet at their joints and the limbs meet the torso", () => {
  const parts = F.bodyParts(M.basePose("standing", BASE), 18);
  const torso = parts.find((p) => p.kind === "hull");
  const tube = (a, b) => parts.find((p) => p.kind === "capsule" && p.joints[0] === a && p.joints[1] === b);
  assert.deepEqual(tube("shoulder_l", "elbow_l").b, tube("elbow_l", "hand_l").a);
  assert.deepEqual(tube("knee_r", "ankle_r").b, tube("ankle_r", "toe_r").a);
  for (const joint of ["shoulder_l", "shoulder_r", "hip_l", "hip_r"]) assert.ok(torso.joints.includes(joint));
});

test("the seam is hidden at the elbow, knee and ankle, not at the shoulder, hip or neck", () => {
  const parts = F.bodyParts(M.basePose("standing", BASE), 40);
  const tube = (a, b) => parts.find((p) => p.kind === "capsule" && p.joints[0] === a && p.joints[1] === b);
  const torso = parts.find((p) => p.kind === "hull");
  const head = parts.find((p) => p.kind === "disc");
  const neck = tube("chest", "head");
  for (const side of ["l", "r"]) {
    assert.equal(F.sharesSeam(tube(`elbow_${side}`, `hand_${side}`), tube(`shoulder_${side}`, `elbow_${side}`)), true, "elbow");
    assert.equal(F.sharesSeam(tube(`knee_${side}`, `ankle_${side}`), tube(`hip_${side}`, `knee_${side}`)), true, "knee");
    assert.equal(F.sharesSeam(tube(`ankle_${side}`, `toe_${side}`), tube(`knee_${side}`, `ankle_${side}`)), true, "ankle");
    assert.equal(F.sharesSeam(tube(`shoulder_${side}`, `elbow_${side}`), torso), false, "shoulder");
    assert.equal(F.sharesSeam(tube(`hip_${side}`, `knee_${side}`), torso), false, "hip");
  }
  assert.equal(F.sharesSeam(neck, torso), false);
  assert.equal(F.sharesSeam(neck, head), false);
  assert.equal(F.sharesSeam(tube("hip_l", "knee_l"), tube("knee_r", "ankle_r")), false, "no shared joint");
});

test("a dumbbell paints as one piece: the handle, then both heads over it", () => {
  const motion = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "silver", "motions", "dumbbell-hammer-curl.json"), "utf8"));
  const clip = M.createClip(motion, BASE, { mode: "reps", side: "both" });
  const props = M.drawList(clip.poseAt(0), 40, 12, clip.sceneAt(0)).items.filter((i) => i.type === "prop");
  const groups = F.groupProps(props);
  assert.equal(groups.length, 2, "two dumbbells, each one item");
  for (const g of groups) {
    assert.equal(g.items[0].shape, "line", "the handle first");
    const heads = g.items.slice(1);
    assert.ok(heads.length >= 2 && heads.every((i) => i.shape === "poly" && i.fill), "then the solid heads");
    for (let i = 1; i < heads.length; i += 1) assert.ok(heads[i - 1].depth <= heads[i].depth, "heads far to near");
    assert.ok(Math.abs(g.depth - g.items.reduce((s, i) => s + i.depth, 0) / g.items.length) < 1e-12);
  }
});

test("the torso is a slab from the side and wider than deep from the front", () => {
  const pose = M.basePose("standing", BASE);
  const width = (yaw) => {
    const xs = F.bodyParts(pose, yaw).find((p) => p.kind === "hull").points.map((q) => q[0]);
    return Math.max(...xs) - Math.min(...xs);
  };
  // The standing pose faces +x: yaw 90 looks at its front, yaw 0 at its side.
  assert.ok(width(90) > 0.2, `front width ${width(90)}`);
  assert.ok(width(0) > 0.05 && width(0) < width(90), `side depth ${width(0)}`);
});

test("standing seen from the front, the torso covers the tops of the legs", () => {
  const parts = F.bodyParts(M.basePose("standing", BASE), 90);
  const torsoAt = parts.findIndex((p) => p.kind === "hull");
  const thighs = parts.map((p, i) => (p.joints[0].startsWith("hip_") ? i : -1)).filter((i) => i >= 0);
  assert.ok(thighs.every((i) => i < torsoAt));
  // And the neck is painted before the torso and the head.
  const neckAt = parts.findIndex((p) => p.kind === "capsule" && p.tone === "head");
  assert.ok(neckAt < torsoAt && neckAt < parts.findIndex((p) => p.kind === "disc"));
});

test("the face mark shows lying face up and hides lying face down", () => {
  const faceUp = F.bodyParts(M.basePose("supine", BASE), 18).find((p) => p.kind === "disc").face;
  const faceDown = F.bodyParts(M.basePose("prone", BASE), 18).find((p) => p.kind === "disc").face;
  assert.equal(faceUp.alpha, 1);
  assert.equal(faceDown.alpha, 0);
});

test("held equipment takes the accent and fixed equipment the neutral tone", () => {
  const clip = M.createClip(silver("bench-press"), BASE, { mode: "reps", side: "both" });
  const items = M.drawList(clip.poseAt(0), 40, 12, clip.sceneAt(0)).items.filter((i) => i.type === "prop");
  assert.ok(items.some((i) => i.layer === "back") && items.some((i) => i.layer === "held"));
  for (const item of items) assert.equal(F.toneOf(item), item.layer === "back" ? "fixed" : "held");
  // The bike's pedals sort with the rider but are part of the bike.
  const bike = M.createClip(silver("bike-erg"), BASE, {});
  const bikeItems = M.drawList(bike.poseAt(0.2), 18, 12, bike.sceneAt(0.2)).items.filter((i) => i.type === "prop");
  assert.ok(bikeItems.some((i) => i.layer === "held"), "pedals are in the figure's layer");
  assert.ok(bikeItems.every((i) => F.toneOf(i) === "fixed"));
});

test("a drag turns the camera 180 degrees per canvas width, near side following the finger", () => {
  assert.equal(F.ORBIT_DEG_PER_WIDTH, 180);
  assert.equal(F.orbitYaw(0, 0, 390), 0);
  assert.equal(F.orbitYaw(10, 390, 390), 10 - 180);
  assert.equal(F.orbitYaw(0, -195, 390), 90);
  // Dragging right moves a point on the near side of the figure to the right.
  const near = [Math.sin(0), 0, Math.cos(0)];
  const before = M.projectPoint(near, 0)[0];
  const after = M.projectPoint(near, F.orbitYaw(0, 40, 390))[0];
  assert.ok(after > before);
});

test("a still paints outlines first and keeps a one-pixel outline when tiny", () => {
  const motions = { deadlift: silver("deadlift") };
  const tl = M.createTimeline({ steps: [{ exercise_id: "deadlift", side: "both", mode: "reps", position: "standing", start_s: 0, end_s: 10 }], total_s: 10 }, motions, BASE);
  const { ctx, calls } = fakeContext();
  const canvas = { clientWidth: 40, clientHeight: 30, width: 0, height: 0, getContext: () => ctx };
  assert.equal(F.drawStill(canvas, tl, 0), true);
  const widths = calls.filter(([k]) => k === "=lineWidth").map(([, [v]]) => v);
  assert.ok(widths.length > 20);
  // So small that 2 cm of outline is under a pixel: the outline is 1 px a side.
  assert.ok(widths.some((w, i) => i > 0 && Math.abs(widths[i - 1] - w - 2) < 1e-9), "outline = fill + 2 px");
  const styles = calls.filter(([k]) => k === "=strokeStyle").map(([, [v]]) => v);
  assert.ok(styles.includes("#1f7ae8"), "the barbell is painted in the held accent");
  assert.ok(styles.includes("#16171b"), "outlines are painted");
  assert.ok(!calls.some(([k]) => k === "createRadialGradient"), "no floor shadow in a still");
});

test("a seam is left alone where a part painted in between comes near the joint", () => {
  const torso = { kind: "hull", points: [[0, 0], [0.3, 0], [0.3, 0.5], [0, 0.5]], width: 0.1 };
  assert.equal(F.comesNear(torso, [0.15, 0.25], 0.05), true, "inside the hull");
  assert.equal(F.comesNear(torso, [0.38, 0.25], 0.05), true, "within the hull's rounding and the reach");
  assert.equal(F.comesNear(torso, [0.45, 0.25], 0.05), false, "clear of the hull");
  const tube = { kind: "capsule", a: [0, 0], b: [0, 0.4], width: 0.1 };
  assert.equal(F.comesNear(tube, [0.09, 0.2], 0.05), true);
  assert.equal(F.comesNear(tube, [0.11, 0.2], 0.05), false);
  assert.equal(F.comesNear(tube, [0, 0.51], 0.05), false, "past the tube's end");
  const head = { kind: "disc", at: [0, 0], radius: 0.1 };
  assert.equal(F.comesNear(head, [0.14, 0], 0.05), true);
  assert.equal(F.comesNear(head, [0.16, 0], 0.05), false);
});

// A canvas that keeps its listeners and its pointer capture, to drive the
// drag-to-turn gesture without a browser.
function gestureCanvas() {
  const listeners = {};
  const captured = new Set();
  return {
    dataset: {}, clientWidth: 400, clientHeight: 300, isConnected: true, captured,
    addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
    removeEventListener(type, fn) { listeners[type] = (listeners[type] || []).filter((g) => g !== fn); },
    setPointerCapture(id) { captured.add(id); },
    hasPointerCapture: (id) => captured.has(id),
    releasePointerCapture(id) { captured.delete(id); },
    listenerCount: () => Object.values(listeners).flat().length,
    fire(type, event) {
      const e = Object.assign({ type, button: 0, pointerId: 1, isPrimary: true, clientY: 100, stopPropagation() { this.stopped = true; }, preventDefault() {} }, event);
      for (const fn of listeners[type] || []) fn(e);
      return e;
    },
  };
}
const turnable = (canvas) => F.create(canvas, { state: { index: 0 }, subscribe: () => () => {} }, { entries: [] }, { orbit: true });

test("a horizontal drag turns the camera and its click does not reach the page", () => {
  const canvas = gestureCanvas();
  const figure = turnable(canvas);
  canvas.fire("pointerdown", { clientX: 100 });
  assert.ok(canvas.captured.has(1), "the press is captured, so a release anywhere ends it");
  canvas.fire("pointermove", { clientX: 110 });
  assert.equal(canvas.dataset.orbiting, "true");
  canvas.fire("pointermove", { clientX: 210 });
  assert.equal(figure.orbit, F.orbitYaw(0, 100, 400));
  canvas.fire("pointerup", { clientX: 210 });
  assert.equal(canvas.dataset.orbiting, undefined);
  assert.equal(canvas.captured.size, 0);
  assert.equal(canvas.fire("click", {}).stopped, true, "the click after a drag is swallowed");
  assert.equal(canvas.fire("click", {}).stopped, undefined, "the next click is not");
  // The turn stays, and a move without a press does nothing.
  canvas.fire("pointermove", { clientX: 300 });
  assert.equal(figure.orbit, F.orbitYaw(0, 100, 400));
});

test("a tap, a vertical press and a lost capture leave the camera alone", () => {
  const canvas = gestureCanvas();
  const figure = turnable(canvas);
  canvas.fire("pointerdown", { clientX: 100 });
  canvas.fire("pointerup", { clientX: 102 });
  assert.equal(canvas.fire("click", {}).stopped, undefined, "a tap keeps its click");
  canvas.fire("pointerdown", { clientX: 100, clientY: 100 });
  canvas.fire("pointermove", { clientX: 107, clientY: 160 });
  assert.equal(canvas.captured.size, 0, "a vertical press is given back to the page");
  canvas.fire("pointermove", { clientX: 260, clientY: 160 });
  assert.equal(figure.orbit, 0);
  // The browser takes the pointer away mid-drag (the window loses focus).
  canvas.fire("pointerdown", { clientX: 100 });
  canvas.fire("pointermove", { clientX: 120 });
  canvas.fire("pointermove", { clientX: 140 });
  const turned = figure.orbit;
  assert.notEqual(turned, 0);
  canvas.captured.clear();
  canvas.fire("lostpointercapture", {});
  canvas.fire("pointermove", { clientX: 300 });
  assert.equal(figure.orbit, turned, "a hover after the drag ended does not turn");
  assert.equal(canvas.dataset.orbiting, undefined);
});

test("a second finger does not take over a drag, and destroy ends one", () => {
  const canvas = gestureCanvas();
  const figure = turnable(canvas);
  canvas.fire("pointerdown", { pointerId: 5, clientX: 100 });
  canvas.fire("pointermove", { pointerId: 5, clientX: 120 });
  canvas.fire("pointerdown", { pointerId: 6, isPrimary: false, clientX: 300 });
  canvas.fire("pointerup", { pointerId: 5, clientX: 120 });
  canvas.fire("pointerup", { pointerId: 6, clientX: 300 });
  assert.equal(canvas.dataset.orbiting, undefined);
  canvas.fire("pointerdown", { clientX: 100 });
  canvas.fire("pointermove", { clientX: 120 });
  figure.destroy();
  assert.equal(canvas.dataset.orbiting, undefined);
  assert.equal(canvas.captured.size, 0);
  assert.equal(canvas.listenerCount(), 0);
});

// --- Equipment: shapes, order and motion ------------------------------------------------

const clipOf = (id, side = "both") => {
  const motion = silver(id);
  return M.createClip(motion, BASE, { mode: motion.loop === "hold" ? "hold" : "reps", side });
};
const propsAt = (clip, t, yaw = 18) => M.drawList(clip.poseAt(t), yaw, 12, clip.sceneAt(t)).items.filter((i) => i.type === "prop");

test("a barbell plate is a solid drum: an outline and the end disc the camera sees", () => {
  const items = propsAt(clipOf("deadlift"), 0, 108);
  const plates = items.filter((i) => i.group && i.group.startsWith("plate_"));
  assert.equal(new Set(plates.map((i) => i.group)).size, 2, "one group per plate");
  for (const g of new Set(plates.map((i) => i.group))) {
    const parts = plates.filter((i) => i.group === g);
    assert.ok(parts.length === 2 && parts.every((i) => i.shape === "poly" && i.fill), g);
  }
  const bar = items.find((i) => i.shape === "line");
  assert.ok(bar.width >= 0.04, "the bar reads as a tube");
});

test("a held weight never sinks into the floor", () => {
  for (const id of ["deadlift", "devil-press", "kettlebell-deadlift", "plate-ground-to-overhead"]) {
    const clip = clipOf(id);
    const span = clip.spanS || clip.repS;
    for (let i = 0; i <= 40; i += 1) {
      const t = (span * i) / 40;
      for (const shape of M.propShapes(clip.sceneAt(t), clip.poseAt(t))) {
        const ys = shape.shape === "line" ? [shape.a[1] - shape.width / 2, shape.b[1] - shape.width / 2]
          : shape.shape === "ball" ? [shape.c[1] - shape.r] : shape.points ? shape.points.map((q) => q[1]) : [];
        if (shape.shape === "cylinder") {
          const axis = [0, 1, 2].map((k) => shape.b[k] - shape.a[k]), n = Math.hypot(...axis);
          ys.push(Math.min(shape.a[1], shape.b[1]) - shape.r * Math.sqrt(Math.max(0, 1 - (axis[1] / n) ** 2)));
        }
        assert.ok(Math.min(...ys) > -1e-6, `${id} t=${t.toFixed(2)}: ${Math.min(...ys)}`);
      }
    }
  }
});

const weightCentres = (clip, t) => M.propShapes(clip.sceneAt(t), clip.poseAt(t))
  .filter((sh) => sh.group && sh.rank === 0 && /^(dumbbell|kettlebell)/.test(sh.group))
  .map((sh) => (sh.shape === "arch" ? sh.hand : sh.a.map((v, i) => (v + sh.b[i]) / 2)));
const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

test("with a weight in each hand nothing travels: each stays in its hand through a side change", () => {
  for (const id of ["dumbbell-lunge", "renegade-row", "double-kettlebell-front-rack-walk"]) {
    const clip = clipOf(id, "alternating");
    for (let i = 0; i <= 400; i += 1) {
      const t = (clip.spanS * i) / 400;
      assert.equal(clip.handoffAt(t), null, `${id} t=${t.toFixed(2)}`);
      const pose = clip.poseAt(t), centres = weightCentres(clip, t);
      assert.equal(centres.length, 2, `${id} t=${t.toFixed(2)}: both drawn`);
      for (const c of centres) assert.ok(Math.min(gap(c, pose.hand_l), gap(c, pose.hand_r)) < 0.12, `${id} t=${t.toFixed(2)}: in a hand`);
    }
  }
});

test("a single weight starts each clip in the starting hand, also in the step's first scene", () => {
  for (const id of ["single-arm-dumbbell-front-raise", "goblet-lunge", "kettlebell-side-bend", "single-arm-dumbbell-floor-press"]) {
    const motion = silver(id);
    const clip = clipOf(id, "alternating");
    assert.equal(clip.handoffAt(0), null, id);
    assert.equal(clip.sceneAt(0).handoff, undefined, id);
    const start = motion.props.find((p) => p.hand === "left" || p.hand === "right");
    const steps = [{ exercise_id: id, side: "alternating", mode: "reps", position: "standing", start_s: 0, end_s: 30 }];
    const tl = M.createTimeline({ steps, total_s: 30 }, { [id]: motion }, BASE);
    const pose = tl.firstPose(0);
    const shapes = M.propShapes(tl.firstScene(0), pose).filter((sh) => sh.group && sh.rank === 0);
    assert.equal(shapes.length, 1, id);
    const c = shapes[0].shape === "arch" ? shapes[0].hand : shapes[0].a.map((v, i) => (v + shapes[0].b[i]) / 2);
    assert.ok(gap(c, pose[start.hand === "left" ? "hand_l" : "hand_r"]) < 0.05, id);
  }
});

test("a held or once-played alternating clip never travels back to the first hand", () => {
  for (const id of ["single-arm-dumbbell-front-raise", "weighted-side-plank", "kettlebell-side-bend"]) {
    for (const mode of ["hold", "pulse"]) {
      const motion = silver(id);
      const clip = M.createClip(motion, BASE, { mode, side: "alternating", durationS: 40 });
      if (clip.playback === "loop") continue;
      const late = [];
      for (let i = 0; i <= 400; i += 1) { const t = (clip.spanS * i) / 400; if (clip.handoffAt(t) !== null && t > clip.spanS * 0.75) late.push(t); }
      assert.deepEqual(late, [], `${id} ${mode}`);
    }
  }
});

test("a travelling weight is always drawn, passes in front of the body and never jumps", () => {
  for (const id of ["single-arm-dumbbell-floor-press", "single-arm-dumbbell-front-raise", "kettlebell-side-bend", "goblet-lunge", "half-kneeling-dumbbell-strict-press"]) {
    const clip = clipOf(id, "alternating");
    let prev = null, travelled = 0;
    for (let i = 0; i <= 2000; i += 1) {
      const t = (clip.spanS * i) / 2000;
      const centres = weightCentres(clip, t);
      assert.equal(centres.length, 1, `${id} t=${t.toFixed(2)}`);
      const h = clip.handoffAt(t);
      if (h !== null && h > 0.3 && h < 0.7) {
        travelled += 1;
        const pose = clip.poseAt(t);
        const spine = [0, 1, 2].map((k) => pose.chest[k] - pose.pelvis[k]);
        const across = [0, 1, 2].map((k) => pose.shoulder_r[k] - pose.shoulder_l[k]);
        const fwd = [spine[1] * across[2] - spine[2] * across[1], spine[2] * across[0] - spine[0] * across[2], spine[0] * across[1] - spine[1] * across[0]];
        const n = Math.hypot(...fwd);
        const z = [0, 1, 2].reduce((sum, k) => sum + ((centres[0][k] - pose.pelvis[k]) * fwd[k]) / n, 0);
        assert.ok(z > 0.1, `${id} t=${t.toFixed(2)}: in front of the torso (${z.toFixed(2)})`);
      }
      // No faster than the hands themselves move, plus a little.
      const pose = clip.poseAt(t);
      if (prev) {
        const hands = Math.max(gap(prev.hl, pose.hand_l), gap(prev.hr, pose.hand_r));
        assert.ok(gap(prev.c, centres[0]) - hands < 0.03, `${id} t=${t.toFixed(2)}: step ${gap(prev.c, centres[0]).toFixed(3)} vs hands ${hands.toFixed(3)}`);
      }
      prev = { c: centres[0], hl: pose.hand_l, hr: pose.hand_r };
    }
    assert.ok(travelled > 0, `${id}: it travels`);
  }
});

test("a band whose ends move to other points is left out while the sides change", () => {
  const clip = clipOf("side-plank-row", "alternating");
  const counts = new Set();
  for (let i = 0; i <= 200; i += 1) counts.add(clip.propsAt((clip.spanS * i) / 200).length);
  assert.deepEqual([...counts].sort(), [0, 1]);
});

test("a body part in front of a solid's visible face paints after the solid", () => {
  const clip = clipOf("box-jump");
  // Standing on the box (t = 2.4): from the authored camera and turned round,
  // the feet come after the box.
  for (const turn of [0, 90, 180, 270]) {
    const yaw = 18 + turn;
    const pose = clip.poseAt(2.4);
    const order = F.paintOrder(F.bodyParts(pose, yaw), M.drawList(pose, yaw, 12, clip.sceneAt(2.4)).items.filter((i) => i.type === "prop"), yaw);
    const box = order.findIndex((u) => u.solid);
    const feet = order.findIndex((u) => u.joints && u.joints.includes("toe_l"));
    assert.ok(box >= 0 && feet > box, `turn ${turn}`);
  }
});

test("a long bar is cut into pieces with their own depth, round only at its ends", () => {
  const items = propsAt(clipOf("bench-press"), 0, 40);
  const bar = items.find((i) => i.shape === "line" && i.layer === "held");
  const pieces = F.linePieces(bar, 40, 12);
  assert.ok(pieces.length >= 10);
  assert.deepEqual(pieces[0].caps, [true, false]);
  assert.deepEqual(pieces[pieces.length - 1].caps, [false, true]);
  assert.ok(new Set(pieces.map((p) => p.depth.toFixed(4))).size > 1);
  const band = { type: "prop", shape: "line", width: 0.02, from: [0, 0], to: [1, 0], depth: 0, world: { a: [0, 0, 0], b: [1, 0, 0] } };
  assert.equal(F.linePieces(band, 0, 12).length, 1, "a thin band is not cut");
});

test("a plate held at the chest stays out of the torso", () => {
  for (const id of ["plate-front-squat", "weighted-sit-up"]) {
    const clip = clipOf(id);
    for (let i = 0; i <= 20; i += 1) {
      const t = ((clip.spanS || clip.repS) * i) / 20;
      const pose = clip.poseAt(t);
      const plate = M.propShapes(clip.sceneAt(t), pose).find((s) => s.shape === "cylinder");
      const centre = [0, 1, 2].map((k) => (plate.a[k] + plate.b[k]) / 2);
      const spine = [0, 1, 2].map((k) => pose.chest[k] - pose.pelvis[k]);
      const across = [0, 1, 2].map((k) => pose.shoulder_r[k] - pose.shoulder_l[k]);
      const fwd = [spine[1] * across[2] - spine[2] * across[1], spine[2] * across[0] - spine[0] * across[2], spine[0] * across[1] - spine[1] * across[0]];
      const n = Math.hypot(...fwd);
      const z = [0, 1, 2].reduce((s, k) => s + (centre[k] - pose.chest[k]) * fwd[k] / n, 0);
      assert.ok(Math.abs(z) >= 0.1 - 1e-6, `${id} t=${t.toFixed(2)}: ${z}`);
    }
  }
});

const orderAt = (clip, t, yaw) => {
  const pose = clip.poseAt(t);
  return F.paintOrder(F.bodyParts(pose, yaw), M.drawList(pose, yaw, 12, clip.sceneAt(t)).items.filter((i) => i.type === "prop"), yaw);
};

test("with equipment the body keeps its own order: neck before torso and head", () => {
  const cases = [["bike", 0], ["bench-press", 0], ["box-jump", 2.4], ["deadlift", 0.5], ["single-arm-dumbbell-row", 0.5]];
  for (const [id, t] of cases) {
    const clip = M.createClip(silver(id), BASE, { mode: "reps", side: "both" });
    const yaw0 = M.cameraYaw(clip, { position: "standing" });
    for (const turn of [0, 45, 90, 135, 180, 225, 270, 315]) {
      for (const tt of [t, t + 0.2, t + 0.45]) {
        const order = orderAt(clip, tt, yaw0 + turn);
        const neck = order.findIndex((u) => u.kind === "capsule" && u.tone === "head");
        const torso = order.findIndex((u) => u.kind === "hull");
        const head = order.findIndex((u) => u.kind === "disc");
        assert.ok(neck < torso && neck < head, `${id} turn ${turn} t=${tt}`);
      }
    }
  }
});

test("a bar is wholly in front of or wholly behind the torso and the head", () => {
  for (const id of ["pull-up", "deadlift", "bench-press"]) {
    const clip = M.createClip(silver(id), BASE, { mode: "reps", side: "both" });
    const yaw0 = M.cameraYaw(clip, { position: "standing" });
    for (const turn of [0, 90, 180, 270]) {
      for (let i = 0; i <= 12; i += 1) {
        const order = orderAt(clip, ((clip.spanS || clip.repS) * i) / 12, yaw0 + turn);
        const lines = new Set(order.filter((u) => u.source).map((u) => u.source));
        for (const part of order.filter((u) => u.kind === "hull" || u.kind === "disc")) {
          const at = order.indexOf(part);
          for (const line of lines) {
            const sides = new Set(order.map((u, k) => (u.source === line ? k < at : null)).filter((v) => v !== null));
            assert.equal(sides.size, 1, `${id} turn ${turn} frame ${i}`);
          }
        }
      }
    }
  }
});

test("a band held in a hand goes behind the whole arm that holds it", () => {
  const clip = M.createClip(silver("banded-strict-press"), BASE, { mode: "reps", side: "both" });
  for (const yaw of [40, 130, 220, 310]) {
    const order = orderAt(clip, 0.7, yaw);
    for (const band of order.filter((u) => u.type === "prop" && u.joints && u.joints.some((j) => j.startsWith("hand_")))) {
      const side = band.joints.find((j) => j.startsWith("hand_")).slice(-1);
      const arm = order.filter((u) => u.kind === "capsule" && u.joints.some((j) => j === `shoulder_${side}` || j === `elbow_${side}`));
      for (const part of arm) assert.ok(order.indexOf(band) < order.indexOf(part), `yaw ${yaw}`);
    }
  }
});

test("a kettlebell has a handle arch wider than the fist, open toward the bell", () => {
  const clip = M.createClip(silver("kettlebell-swing"), BASE, { mode: "reps", side: "both" });
  for (const yaw of [18, 108, 198, 288]) {
    const arch = M.drawList(clip.poseAt(0.3), yaw, 12, clip.sceneAt(0.3)).items.find((i) => i.open);
    assert.ok(arch && arch.points.length > 8);
    const [a, b] = [arch.points[0], arch.points[arch.points.length - 1]];
    assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.11, `yaw ${yaw}: wider than a fist`);
  }
});

test("a wall seen from behind is see-through, from the room solid", () => {
  const clip = M.createClip(silver("handstand-hold"), BASE, { mode: "hold", side: "both" });
  const wallAt = (yaw) => M.drawList(clip.poseAt(0), yaw, 12, clip.sceneAt(0)).items.find((i) => i.world && i.world.wall);
  const views = [18, 108, 198, 288].map((yaw) => Boolean(wallAt(yaw).seeThrough));
  assert.ok(views.includes(true) && views.includes(false));
});
