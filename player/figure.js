/*
 * Fond figure: draws the stick figure of a workout session on a canvas.
 *
 * All pose math (clips, transitions, projection) comes from FondMotion in
 * player/motion.js. This file only decides which pose to show for the
 * session's state, frames it, and paints it. It exports `globalThis.FondFigure`.
 *
 * Colours come from CSS custom properties on the canvas or its parents, so
 * the page styles the figure in CSS: --figure (lines and head outline),
 * --left and --right (the two sides of the body), --mat, --figure-head
 * (the fill of the head: the colour behind the figure), and --prop and
 * --prop-fill (equipment: outlines and the light fill of boxes and balls).
 */
(function () {
  "use strict";

  const M = globalThis.FondMotion;

  // World window (metres) fitted into the canvas when no option is given.
  const VIEW_WIDTH_M = 2.5;
  const VIEW_HEIGHT_M = 2.05;
  // Time constant (seconds) of the camera following the figure along the
  // mat: small enough to keep up, large enough not to jitter.
  const CAMERA_FOLLOW_S = 0.45;
  // Time constant (seconds) of the floor gliding to a new move's framing.
  const FRAMING_GLIDE_S = 0.6;
  // Line widths in metres, so they scale with the figure.
  const LINE_WIDTH_M = { torso: 0.065, girdle: 0.045, limb: 0.052 };
  // Limbs on the far side of the body are drawn with this opacity.
  const FAR_ALPHA = 0.5;
  // Framing a move: poses sampled over one cycle, plus room above the
  // highest joint (head radius and a little air) and below the floor (the
  // front edge of the mat).
  const FRAMING_SAMPLES = 24;
  const FRAMING_TOP_M = 0.12;
  const FRAMING_BOTTOM_M = -0.08;
  // Changes that put the figure somewhere new at once: the move's own
  // transition (from the previous step's end pose) would show a pose the
  // person never saw, so the figure starts from the move's first pose.
  const JUMPS = new Set(["next", "previous", "jump", "restart"]);

  function rotatePose(pose, degrees) {
    if (!degrees) return pose;
    const a = (degrees * Math.PI) / 180;
    const c = Math.cos(a), s = Math.sin(a);
    const out = {};
    for (const joint of Object.keys(pose)) {
      const [x, y, z] = pose[joint];
      out[joint] = [x * c + z * s, y, -x * s + z * c];
    }
    return out;
  }

  const shortestAngle = (a, b) => ((((b - a) % 360) + 540) % 360) - 180;
  const easeInOut = (t) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, t)));
  const follow = (dt, timeConstant) => 1 - Math.exp(-dt / timeConstant);

  // Fit a canvas's backing store to its displayed size and pixel ratio.
  function fitCanvas(canvas) {
    const ratio = window.devicePixelRatio || 1;
    const w = Math.max(1, Math.round(canvas.clientWidth * ratio));
    const h = Math.max(1, Math.round(canvas.clientHeight * ratio));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    return { w, h };
  }

  function readColours(canvas) {
    const css = getComputedStyle(canvas);
    const get = (name, fallback) => css.getPropertyValue(name).trim() || fallback;
    return {
      c: get("--figure", "#1b1b19"),
      l: get("--left", "#1d5fd6"),
      r: get("--right", "#d4520c"),
      mat: get("--mat", "#dcd9cd"),
      head: get("--figure-head", get("--bg", "#f5f4ef")),
      prop: get("--prop", "#8c897e"),
      propFill: get("--prop-fill", "#e7e4da"),
    };
  }

  // Paint one drawList; toPx maps projected metres to canvas pixels.
  function paint(ctx, list, toPx, scale, colours, withMat) {
    if (withMat && list.mat.length) {
      ctx.fillStyle = colours.mat;
      ctx.beginPath();
      list.mat.forEach((p, i) => (i ? ctx.lineTo(...toPx(p)) : ctx.moveTo(...toPx(p))));
      ctx.closePath();
      ctx.fill();
    }
    const torso = list.items.filter((item) => item.kind === "torso");
    const torsoDepth = torso.reduce((sum, item) => sum + item.depth, 0) / torso.length;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const item of list.items) {
      if (item.type === "prop") {
        paintProp(ctx, item, toPx, scale, colours);
        continue;
      }
      if (item.type === "head") {
        const [x, y] = toPx(item.at);
        ctx.globalAlpha = 1;
        ctx.fillStyle = colours.head;
        ctx.strokeStyle = colours.c;
        ctx.lineWidth = LINE_WIDTH_M.girdle * scale;
        ctx.beginPath();
        ctx.arc(x, y, item.radius * scale, 0, 2 * Math.PI);
        ctx.fill();
        ctx.stroke();
        const [fx, fy] = toPx(item.face);
        ctx.fillStyle = colours.c;
        ctx.beginPath();
        ctx.arc(fx, fy, LINE_WIDTH_M.girdle * scale * 0.7, 0, 2 * Math.PI);
        ctx.fill();
        continue;
      }
      ctx.globalAlpha = item.side !== "c" && item.depth < torsoDepth ? FAR_ALPHA : 1;
      ctx.strokeStyle = colours[item.side];
      ctx.lineWidth = LINE_WIDTH_M[item.kind] * scale;
      ctx.beginPath();
      ctx.moveTo(...toPx(item.from));
      ctx.lineTo(...toPx(item.to));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // Equipment: thinner grey lines, so the figure stays in front.
  function paintProp(ctx, item, toPx, scale, colours) {
    ctx.globalAlpha = 1;
    ctx.strokeStyle = colours.prop;
    ctx.lineWidth = item.width * scale;
    ctx.beginPath();
    if (item.shape === "line") {
      ctx.moveTo(...toPx(item.from));
      ctx.lineTo(...toPx(item.to));
      ctx.stroke();
      return;
    }
    item.points.forEach((p, i) => (i ? ctx.lineTo(...toPx(p)) : ctx.moveTo(...toPx(p))));
    ctx.closePath();
    if (item.fill) {
      ctx.fillStyle = colours.propFill;
      ctx.fill();
    }
    ctx.stroke();
  }

  // The points of a drawList item, for fitting a still.
  function itemPoints(item) {
    if (item.type === "head") return [item.at];
    if (item.type === "prop" && item.shape === "poly") return item.points;
    return [item.from, item.to];
  }

  // The engine time (seconds of the workout file) that shows the session's state.
  function engineTime(entry, state) {
    const step = entry.step;
    switch (state.status) {
      case "ready": return step.start_s;
      case "finished": return step.end_s - 1e-3;
      // The first step's lead-in has no gap in the file: hold the first pose.
      case "position": return entry.index === 0 ? step.start_s : entry.transitionStart + state.phaseElapsed;
      // A waiting step may run past its planned end; its clip keeps looping.
      default: return step.start_s + state.phaseElapsed;
    }
  }

  /*
   * create(canvas, session, timeline, options) draws the session on the
   * canvas each time draw(dt) is called (the page calls it every frame).
   *   viewWidthM, viewHeightM: world window fitted into the canvas.
   *   region: { top, bottom, anchor }, shares of the canvas height. Each move
   *     is framed inside that band: its whole range of motion is centred at
   *     `anchor` (0 = top, 1 = bottom). The figure keeps one size; only the
   *     floor height changes, and it glides when the move changes.
   *   catchUpMs: length of the blend from the shown pose to the new one after
   *     a jump or an early "Done".
   *   restShowsNext: on a rest step, show the next move's first pose.
   *   onMode(mode, index): "motion" (figure drawn), "rest" (the next move's
   *     first pose drawn on a rest step) or "none" (no motion file: the page
   *     shows its fallback). Called when the mode or the step changes.
   */
  function create(canvas, session, timeline, options) {
    const opts = Object.assign({
      viewWidthM: VIEW_WIDTH_M, viewHeightM: VIEW_HEIGHT_M, region: { top: 0, bottom: 0.85, anchor: 0.55 },
      catchUpMs: 600, restShowsNext: true, onMode: null,
    }, options);
    const entries = timeline.entries;
    const extents = new Map();
    let colours = readColours(canvas);
    let camera = null;          // { x, floor } in projected metres, smoothed
    let floorPx = null;         // smoothed floor line in canvas pixels
    let shown = null;           // { pose, yaw } drawn last frame
    let blend = null;           // { from, fromYaw, startMs }
    let mode = null, modeIndex = -1, lastIndex = -1;
    let jumpedTo = -1;          // step entered by a jump: skip its transition

    const unsubscribe = session.subscribe((state, change) => {
      if (JUMPS.has(change)) jumpedTo = state.index;
      if (JUMPS.has(change) || change === "complete") startBlend();
    });
    const scheme = window.matchMedia("(prefers-color-scheme: dark)");
    const onScheme = () => { colours = readColours(canvas); };
    scheme.addEventListener("change", onScheme);

    function startBlend() {
      if (shown) blend = { from: shown.pose, fromYaw: shown.yaw, startMs: performance.now() };
    }

    // Vertical range of a move over one cycle, in metres above the floor
    // under the pelvis.
    function extentOf(entry) {
      if (!extents.has(entry.index)) {
        let lo = FRAMING_BOTTOM_M, hi = 0;
        const span = entry.clip.spanS || entry.clip.repS;
        for (let i = 0; i <= FRAMING_SAMPLES; i += 1) {
          const pose = rotatePose(entry.clip.poseAt((span * i) / FRAMING_SAMPLES), entry.heading);
          const floor = M.projectPoint([pose.pelvis[0], 0, pose.pelvis[2]], entry.yaw)[1];
          for (const q of Object.values(M.projectPose(pose, entry.yaw))) {
            hi = Math.max(hi, q[1] - floor);
            lo = Math.min(lo, q[1] - floor);
          }
        }
        extents.set(entry.index, { lo, hi: hi + FRAMING_TOP_M });
      }
      return extents.get(entry.index);
    }

    // What to show: { pose, yaw, mode, frame, scene, world } (frame: the
    // entry to frame; scene: the props to draw; world: the supports the
    // catch-up blend rests on, null on the floor).
    function target(state) {
      const entry = entries[state.index];
      const atClip = (e, clipT) => ({
        pose: rotatePose(e.clip.poseAt(clipT), e.heading), yaw: e.yaw, frame: e,
        scene: e.clip.sceneAt ? e.clip.sceneAt(clipT, e.heading) : null,
        world: e.clip.worldAt ? M.rotateWorld(e.clip.worldAt(clipT), e.heading) : null,
      });
      if (entry.step.rest && opts.restShowsNext) {
        const next = entries[state.index + 1];
        if (next && next.clip) return Object.assign(atClip(next, 0), { mode: "rest" });
        return { pose: null, mode: "none" };
      }
      if (!entry.clip) return { pose: null, mode: "none" };
      const t = engineTime(entry, state);
      if (t < entry.clipStart) {
        if (jumpedTo === entry.index || t < entry.transitionStart) return Object.assign(atClip(entry, 0), { mode: "motion" });
        const f = timeline.frameAt(t);
        if (f.entry === entry && f.pose) {
          return { pose: f.pose, yaw: f.yaw, mode: "motion", frame: entry, scene: f.scene || null, world: null };
        }
      }
      return Object.assign(atClip(entry, t - entry.clipStart), { mode: "motion" });
    }

    function followCamera(pose, yaw, dt, snap) {
      const p = M.projectPose(pose, yaw);
      const xs = Object.values(p).map((q) => q[0]);
      const goal = {
        x: (Math.min(...xs) + Math.max(...xs)) / 2,
        floor: M.projectPoint([pose.pelvis[0], 0, pose.pelvis[2]], yaw)[1],
      };
      if (snap || !camera) { camera = goal; return; }
      const k = follow(dt, CAMERA_FOLLOW_S);
      camera.x += (goal.x - camera.x) * k;
      camera.floor += (goal.floor - camera.floor) * k;
    }

    function draw(dt) {
      if (!canvas.isConnected || canvas.clientWidth === 0) return;
      const state = session.state;
      const { w, h } = fitCanvas(canvas);
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, w, h);
      const goal = target(state);
      const firstFrame = lastIndex === -1;
      // A natural step change also blends, so a figure that drifted from the
      // planned pose (a waiting step that ran long) never jumps.
      if (state.index !== lastIndex && !firstFrame && !blend) startBlend();
      if (state.index !== lastIndex && jumpedTo !== state.index) jumpedTo = -1;
      lastIndex = state.index;
      if (goal.mode !== mode || state.index !== modeIndex) {
        mode = goal.mode;
        modeIndex = state.index;
        canvas.dataset.figure = mode;
        if (opts.onMode) opts.onMode(mode, state.index);
      }
      if (!goal.pose) { shown = null; blend = null; return; }

      let { pose, yaw } = goal;
      if (blend) {
        const progress = (performance.now() - blend.startMs) / Math.max(1, opts.catchUpMs);
        if (progress >= 1) blend = null;
        else {
          const e = easeInOut(progress);
          pose = M.blendOnFloor(blend.from, goal.pose, e, 0, goal.world || null);
          yaw = blend.fromYaw + shortestAngle(blend.fromYaw, goal.yaw) * e;
        }
      }
      shown = { pose, yaw };
      followCamera(pose, yaw, dt, firstFrame);

      let scale = Math.min(w / opts.viewWidthM, h / opts.viewHeightM);
      const { top, bottom, anchor } = opts.region;
      const { lo, hi } = extentOf(goal.frame);
      // A move with equipment can be taller than the window (a hang from a
      // bar): the figure is then drawn smaller, so the whole move fits.
      if (goal.frame.clip.hasProps) scale = Math.min(scale, (h * (bottom - top)) / Math.max(hi - lo, 1e-6));
      const centre = h * (top + anchor * (bottom - top)) + ((hi + lo) / 2) * scale;
      // Keep the floor, and the mat with it, inside the band.
      const goalFloorPx = Math.min(centre, h * bottom + FRAMING_BOTTOM_M * scale);
      floorPx = floorPx === null || firstFrame ? goalFloorPx : floorPx + (goalFloorPx - floorPx) * follow(dt, FRAMING_GLIDE_S);
      const toPx = ([sx, sy]) => [w / 2 + (sx - camera.x) * scale, floorPx - (sy - camera.floor) * scale];
      paint(ctx, M.drawList(pose, yaw, undefined, goal.scene || null), toPx, scale, colours, true);
    }

    return {
      draw,
      get mode() { return mode; },
      set(next) { Object.assign(opts, next); colours = readColours(canvas); },
      destroy() { unsubscribe(); scheme.removeEventListener("change", onScheme); },
    };
  }

  /*
   * drawStill(canvas, timeline, index) draws the first pose of step `index`,
   * fitted to the canvas without a mat (a thumbnail). Returns false, and
   * draws nothing, when the step has no motion file.
   */
  function drawStill(canvas, timeline, index, { margin = 0.1 } = {}) {
    const { w, h } = fitCanvas(canvas);
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, w, h);
    const pose = timeline.firstPose(index);
    if (!pose) return false;
    const scene = timeline.firstScene ? timeline.firstScene(index) : null;
    const list = M.drawList(pose, timeline.entries[index].yaw, undefined, scene);
    const points = list.items.flatMap(itemPoints);
    const xs = points.map((p) => p[0]);
    const ys = points.map((p) => p[1]).concat(0);
    const spanX = Math.max(...xs) - Math.min(...xs);
    const spanY = Math.max(...ys) - Math.min(...ys);
    const scale = (Math.min(w, h) * (1 - 2 * margin)) / Math.max(spanX, spanY, 0.5);
    const cx = (Math.max(...xs) + Math.min(...xs)) / 2;
    const cy = (Math.max(...ys) + Math.min(...ys)) / 2;
    const toPx = ([sx, sy]) => [w / 2 + (sx - cx) * scale, h / 2 - (sy - cy) * scale];
    paint(ctx, list, toPx, scale, readColours(canvas), false);
    return true;
  }

  globalThis.FondFigure = { create, drawStill };
})();
