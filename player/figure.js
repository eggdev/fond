/*
 * Fond figure: draws the mannequin of a workout session on a canvas.
 *
 * All pose math (clips, transitions, projection) comes from FondMotion in
 * player/motion.js. This file only decides which pose to show for the
 * session's state, frames it, and paints it. It exports `globalThis.FondFigure`.
 *
 * The body is painted as volumes: thick round tubes for the limbs, a rounded
 * block for the torso and a disc for the head, each with an even dark
 * outline, far to near, so a nearer part's outline cuts across the part
 * behind it. At the elbow, knee and ankle, where two parts of one tone form
 * one tube, the outline seam is painted over, so an arm or a leg reads as
 * one tube; at the shoulder, hip and neck each part keeps its whole outline.
 * The two sides of the body differ by tone (light and dark), not by hue.
 *
 * Colours come from CSS custom properties on the canvas or its parents, so
 * the page styles the figure in CSS: --left and --right (the two sides of
 * the body), --figure-torso, --figure-head, --figure-outline, --figure-held
 * (equipment the person holds or loads), --figure-fixed (benches, boxes,
 * bars, the bike), --floor-line and --figure-shadow (the floor under a live
 * figure). The stage behind the canvas is the page's.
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
  // Body part thickness in metres, so it scales with the figure. Arms are a
  // little thinner than legs, as in a real body; the foot is a short stub so
  // the leg still ends in a round tube.
  const WIDTH_M = { arm: 0.095, leg: 0.12, foot: 0.075, neck: 0.075 };
  // The torso is the hull of both shoulders and both hips, set this far in
  // front of and behind the joints and then stroked with TORSO_ROUND_M: a
  // rounded block from the front and a slab (0.2 m) from the side.
  const TORSO_HALF_DEPTH_M = 0.045;
  const TORSO_ROUND_M = 0.11;
  // The hull's shoulder corners: pulled toward the chest, so the arms hang
  // at the torso's edge, and raised along the spine, so the neck is short.
  const TORSO_SHOULDER_INSET = 0.3;
  const TORSO_SHOULDER_RAISE_M = 0.03;
  // Where torso and a limb are equally near (a standing figure seen from the
  // front), the torso is drawn last, so it covers the tops of the legs. The
  // head gets the same lead, so it stays over the torso when lying.
  const TORSO_DEPTH_BIAS_M = 0.05;
  // Outline width outside each part, in metres; never under one device pixel
  // so thumbnails stay clean.
  const OUTLINE_M = 0.02;
  const MIN_OUTLINE_PX = 1;
  // A joint's seam is painted over a little past the outline's edge, so its
  // anti-aliased rim leaves no faint arc.
  const SEAM_BLEED_PX = 1.5;
  // The face mark: a small dark dot on the head toward the face, shown while
  // the face turns to the camera (fading out as it turns away), so a figure
  // lying face up shows it and one lying face down does not.
  const FACE_MARK_M = 0.022;
  const FACE_MARK_AT = 0.6;
  const FACE_MARK_FADE = [-0.15, 0.05];
  // Floor: thin lines over the mat's footprint, at these shares of its
  // length and width.
  const FLOOR_LINES_ACROSS = [0, 0.25, 0.5, 0.75, 1];
  const FLOOR_LINES_ALONG = [0, 0.5, 1];
  const FLOOR_LINE_M = 0.006;
  // Contact shadow: a soft ellipse around the joints' footprint, this much
  // wider, fading as the lowest joint leaves the floor (a hang, a jump).
  const SHADOW_MARGIN_M = 0.16;
  const SHADOW_FADE_HEIGHT_M = 0.9;
  // Drag to turn: degrees of camera yaw per canvas width, and the movement
  // (CSS px) before a press becomes a drag rather than a tap.
  const ORBIT_DEG_PER_WIDTH = 180;
  const ORBIT_START_PX = 6;
  // A long bar (a barbell, a fixed bar, a bench leg) is cut into pieces about
  // this long that each take their own place among the body parts, so a bar
  // can pass behind one arm and in front of the other. A thin band is not
  // cut: lying along an arm it would break into dashes. A piece's fill runs
  // this many pixels into its neighbour, so no hairline shows at the cut.
  const PIECE_M = 0.2;
  const PIECE_MIN_WIDTH_M = 0.03;
  const PIECE_OVERLAP_PX = 1;
  // A body part counts as in front of a solid (a box, a bench top, the bike's
  // flywheel guard) when it lies on the camera's side of one of the solid's
  // visible faces, or within this distance behind it (a rider on the
  // flywheel's own plane).
  const SOLID_FRONT_M = 1e-3;
  // A wall seen from behind: a faint fill under a thin line.
  const SEE_THROUGH_ALPHA = 0.18;
  // A bar or band is in front of the torso, the neck or the head when it lies
  // on the side of the part the camera sees (its front or its back). Where
  // the camera sees the part nearly edge on (less than this share of the
  // front faces the camera), depth decides instead.
  const EDGE_ON = 0.1;
  // The parts of the body that keep their own order with each other whatever
  // the equipment does: the neck before the torso and the head, the torso
  // over the tops of the limbs that start at it.
  const CORE = new Set(["torso", "head"]);
  // Framing a move: poses sampled over one cycle, plus room above the
  // highest joint (head radius and a little air) and below the floor (the
  // front edge of the mat).
  const FRAMING_SAMPLES = 24;
  // A move with equipment is framed for every camera turn: its extent is
  // taken at these turns of the camera, and its widest view must fit this
  // share of the canvas width, so a turn never cuts off a barbell's plates
  // and the figure keeps one size while it turns.
  const FRAMING_TURNS = [0, 45, 90, 135, 180, 225, 270, 315];
  const FRAMING_WIDTH_SHARE = 0.9;
  const FRAMING_TOP_M = 0.12;
  const FRAMING_BOTTOM_M = -0.08;
  // Changes that put the figure somewhere new at once: the move's own
  // transition (from the previous step's end pose) would show a pose the
  // person never saw, so the figure starts from the move's first pose.
  const JUMPS = new Set(["next", "previous", "jump", "restart"]);

  // Limb tubes: [from, to, side, width]. A part's joints name the parts it
  // meets; see sharesSeam for where the seam between them is hidden.
  const LIMBS = [
    ["shoulder_l", "elbow_l", "l", "arm"],
    ["elbow_l", "hand_l", "l", "arm"],
    ["shoulder_r", "elbow_r", "r", "arm"],
    ["elbow_r", "hand_r", "r", "arm"],
    ["hip_l", "knee_l", "l", "leg"],
    ["knee_l", "ankle_l", "l", "leg"],
    ["ankle_l", "toe_l", "l", "foot"],
    ["hip_r", "knee_r", "r", "leg"],
    ["knee_r", "ankle_r", "r", "leg"],
    ["ankle_r", "toe_r", "r", "foot"],
  ];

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
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const times = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (a) => {
    const n = Math.hypot(a[0], a[1], a[2]);
    return n > 1e-9 ? times(a, 1 / n) : null;
  };

  // Camera yaw after a horizontal drag of dxPx across a canvas widthPx wide.
  // Dragging right turns the figure's near side to the right, as if the
  // figure itself were turned by the finger.
  function orbitYaw(startDeg, dxPx, widthPx) {
    return startDeg - (dxPx / Math.max(1, widthPx)) * ORBIT_DEG_PER_WIDTH;
  }

  // The convex hull of 2D points, counter-clockwise (monotone chain).
  function hull(points) {
    const ps = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    if (ps.length < 3) return ps;
    const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const half = (list) => {
      const out = [];
      for (const p of list) {
        while (out.length >= 2 && turn(out[out.length - 2], out[out.length - 1], p) <= 0) out.pop();
        out.push(p);
      }
      out.pop();
      return out;
    };
    return half(ps).concat(half(ps.reverse()));
  }

  /*
   * The body as paintable parts, far to near, in projected metres:
   *   { kind: "capsule", a, b, width, tone, joints: [a, b], depth }
   *   { kind: "hull", points, width, tone: "torso", joints, depth }
   *   { kind: "disc", at, radius, tone: "head", joints: ["head"], depth,
   *     face: { at, alpha } }
   * tone is l, r, torso or head. Parts that share a joint name meet there.
   */
  function bodyParts(pose, yawDegrees, pitchDegrees = M.CAMERA_PITCH) {
    const proj = (q) => M.projectPoint(q, yawDegrees, pitchDegrees);
    const p = M.projectPose(pose, yawDegrees, pitchDegrees);
    const at = (joint) => p[joint].slice(0, 2);
    const mid3 = (a, b) => [(pose[a][0] + pose[b][0]) / 2, (pose[a][1] + pose[b][1]) / 2, (pose[a][2] + pose[b][2]) / 2];
    const parts = LIMBS.map(([a, b, side, size]) => ({
      kind: "capsule", a: at(a), b: at(b), width: WIDTH_M[size], tone: side, joints: [a, b], depth: (p[a][2] + p[b][2]) / 2, at3: mid3(a, b),
    }));

    const across = sub(pose.shoulder_r, pose.shoulder_l);
    const spine = unit(sub(pose.chest, pose.pelvis)) || [0, 1, 0];
    const forward = unit(cross(spine, across)) || [1, 0, 0];
    const corners = [
      add(add(pose.shoulder_l, times(sub(pose.chest, pose.shoulder_l), TORSO_SHOULDER_INSET)), times(spine, TORSO_SHOULDER_RAISE_M)),
      add(add(pose.shoulder_r, times(sub(pose.chest, pose.shoulder_r), TORSO_SHOULDER_INSET)), times(spine, TORSO_SHOULDER_RAISE_M)),
      pose.hip_l, pose.hip_r,
    ];
    const box = corners.flatMap((c) => [add(c, times(forward, TORSO_HALF_DEPTH_M)), add(c, times(forward, -TORSO_HALF_DEPTH_M))]).map(proj);
    const torso = {
      kind: "hull", points: hull(box.map((q) => q.slice(0, 2))), width: TORSO_ROUND_M, tone: "torso",
      joints: ["shoulder_l", "shoulder_r", "hip_l", "hip_r", "chest"],
      depth: box.reduce((sum, q) => sum + q[2], 0) / box.length + TORSO_DEPTH_BIAS_M,
      at3: times(corners.reduce(add), 1 / corners.length), forward3: forward,
    };
    parts.push(torso);

    // The face: as in drawList, the direction the head faces.
    const facing = unit(cross(sub(pose.head, pose.chest), across)) || [1, 0, 0];
    const toCamera = proj(facing)[2];
    const head = { kind: "disc", at: at("head"), radius: M.HEAD_RADIUS, tone: "head", joints: ["head"], depth: p.head[2] + TORSO_DEPTH_BIAS_M, at3: pose.head, forward3: facing };
    head.face = {
      at: proj(add(pose.head, times(facing, M.HEAD_RADIUS * FACE_MARK_AT))).slice(0, 2),
      alpha: clamp((toCamera - FACE_MARK_FADE[0]) / (FACE_MARK_FADE[1] - FACE_MARK_FADE[0]), 0, 1),
    };
    // The neck goes before both the torso and the head, which cover its ends.
    parts.push({
      kind: "capsule", a: at("chest"), b: at("head"), width: WIDTH_M.neck, tone: "head", joints: ["chest", "head"],
      depth: Math.min(torso.depth, head.depth) - 1e-4, at3: mid3("chest", "head"), forward3: forward,
    });
    parts.push(head);
    return parts.sort((x, y) => x.depth - y.depth);
  }

  // Whether the seam between two body parts is painted over: only between
  // two tubes of one tone that meet at a joint (an elbow, a knee, an ankle).
  // A limb against the torso, or the neck against torso and head, keeps its
  // outline, so an arm in front of the torso is a whole outlined tube.
  function sharesSeam(part, other) {
    return part.kind === "capsule" && other.kind === "capsule" && part.tone === other.tone
      && part.joints.some((joint) => other.joints.includes(joint));
  }

  // Distance from screen point p to the segment a-b.
  function segmentDistance(p, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len2 = dx * dx + dy * dy;
    const t = len2 > 0 ? clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2, 0, 1) : 0;
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
  }

  // Whether a body part's fill comes within `reach` (metres) of the screen
  // point p. A part painted between two tubes of a limb and near their joint
  // (the torso between an upper arm behind it and a forearm in front) keeps
  // its place: the seam there is not painted over.
  function comesNear(part, p, reach) {
    if (part.kind === "capsule") return segmentDistance(p, part.a, part.b) < part.width / 2 + reach;
    if (part.kind === "disc") return Math.hypot(p[0] - part.at[0], p[1] - part.at[1]) < part.radius + reach;
    const points = part.points;
    let inside = false, nearest = Infinity;
    for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
      const a = points[i], b = points[j];
      if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < a[0] + ((p[1] - a[1]) * (b[0] - a[0])) / (b[1] - a[1])) inside = !inside;
      nearest = Math.min(nearest, segmentDistance(p, a, b));
    }
    return inside || nearest < part.width / 2 + reach;
  }

  // Equipment colour: held or loaded equipment is the accent; fixed
  // equipment (benches, boxes, bars, rings, the bike, a wall) is neutral.
  function toneOf(item) {
    if (item.tone) return item.tone;
    return item.layer === "back" ? "fixed" : "held";
  }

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
      outline: get("--figure-outline", "#16171b"),
      l: get("--left", "#ffffff"),
      r: get("--right", "#5c5f68"),
      torso: get("--figure-torso", "#b4b7bf"),
      head: get("--figure-head", "#c2c4ca"),
      held: get("--figure-held", "#1f7ae8"),
      fixed: get("--figure-fixed", "#8d9098"),
      floor: get("--floor-line", "rgb(30 40 60 / 0.12)"),
      shadow: get("--figure-shadow", "rgb(25 30 40 / 0.2)"),
    };
  }

  const pathOf = (ctx, points, toPx) => {
    ctx.beginPath();
    points.forEach((q, i) => (i ? ctx.lineTo(...toPx(q)) : ctx.moveTo(...toPx(q))));
  };

  // The region of a capsule (a segment widened to radius r px), for clipping.
  function capsulePath(ctx, a, b, r) {
    const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
    ctx.beginPath();
    ctx.arc(a[0], a[1], r, angle + Math.PI / 2, angle + (3 * Math.PI) / 2);
    ctx.arc(b[0], b[1], r, angle - Math.PI / 2, angle + Math.PI / 2);
    ctx.closePath();
  }

  /*
   * Paint a pose: floor and shadow (live stage only), a wall, then the body
   * and its equipment in paintOrder, each with its outline. toPx maps
   * projected metres to canvas pixels; scale is pixels per metre.
   */
  function paint(ctx, pose, yaw, scene, toPx, scale, colours, withFloor) {
    const list = M.drawList(pose, yaw, undefined, scene);
    const props = list.items.filter((item) => item.type === "prop");
    const o = Math.max(OUTLINE_M * scale, MIN_OUTLINE_PX);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.globalAlpha = 1;
    if (withFloor) {
      paintFloor(ctx, list.mat, toPx, scale, colours);
      paintShadow(ctx, pose, yaw, toPx, colours);
    }
    const painted = [];
    for (const item of paintOrder(bodyParts(pose, yaw), props, yaw)) {
      if (item.solid && item.items) { for (const face of item.items) paintProp(ctx, face, toPx, scale, o, colours); continue; }
      if (item.group) { for (const shape of item.items) paintProp(ctx, shape, toPx, scale, o, colours); continue; }
      if (item.type === "prop") { paintProp(ctx, item, toPx, scale, o, colours); continue; }
      paintPart(ctx, item, toPx, scale, o, colours, painted);
      painted.push(item);
    }
  }

  const isWall = (item) => Boolean(item.world && item.world.wall);

  // A world reference point of a body part, a piece of equipment or a group.
  function anchorOf(item) {
    if (item.at3) return item.at3;
    if (item.items) return times(item.items.map(anchorOf).reduce(add), 1 / item.items.length);
    const w = item.world || {};
    if (w.a && w.b) return times(add(w.a, w.b), 0.5);
    if (w.c) return w.c;
    if (w.points) return times(w.points.reduce(add), 1 / w.points.length);
    return null;
  }

  // Cut a long line into pieces of at most PIECE_M, each with its own depth.
  // A piece keeps round caps only at the ends of the whole line.
  function linePieces(item, yaw, pitch) {
    const w = item.world;
    if (!w || !w.a || item.width < PIECE_MIN_WIDTH_M) return [item];
    const length = Math.hypot(...sub(w.b, w.a));
    const n = Math.max(1, Math.ceil(length / PIECE_M));
    if (n === 1) return [item];
    const lerp3 = (t) => add(w.a, times(sub(w.b, w.a), t));
    return Array.from({ length: n }, (_, i) => {
      const a = lerp3(i / n), b = lerp3((i + 1) / n);
      const pa = M.projectPoint(a, yaw, pitch), pb = M.projectPoint(b, yaw, pitch);
      return Object.assign({}, item, {
        from: pa.slice(0, 2), to: pb.slice(0, 2), depth: (pa[2] + pb[2]) / 2, world: { a, b }, caps: [i === 0, i === n - 1],
      });
    });
  }

  /*
   * The order to paint a pose in, far to near: body parts, groups (one
   * dumbbell, one plate), pieces of long equipment and other equipment sort
   * by depth; a solid (the visible faces of one block, or the bike's flywheel
   * guard) goes in as a whole, after everything that lies behind it and
   * before everything on the camera's side of one of its faces. So feet on a
   * box, a body on a bench and the rider's near leg show in front from any
   * side, and a far leg hides behind the box or the flywheel. A wall keeps
   * the old rule, always behind the figure: it is a backdrop, and seen from
   * behind it would hide the whole figure.
   */
  function paintOrder(parts, props, yaw, pitch = M.CAMERA_PITCH) {
    const yawR = (yaw * Math.PI) / 180, pitchR = (pitch * Math.PI) / 180;
    const toCamera = [Math.sin(yawR) * Math.cos(pitchR), Math.sin(pitchR), Math.cos(yawR) * Math.cos(pitchR)];
    const walls = props.filter(isWall);
    const rest = props.filter((item) => !isWall(item));
    const solids = new Map();
    for (const item of rest) if (item.solid) {
      if (!solids.has(item.solid)) solids.set(item.solid, { solid: item.solid, items: [] });
      solids.get(item.solid).items.push(item);
    }
    // A band held in a hand or tied to a foot goes just behind the whole limb
    // it is tied to (arm or leg), so it never shows as a stripe along it.
    const limbOf = (joint) => {
      const m = /^(shoulder|elbow|hand|hip|knee|ankle|toe)_([lr])$/.exec(joint);
      if (!m) return null;
      return `${["shoulder", "elbow", "hand"].includes(m[1]) ? "arm" : "leg"}_${m[2]}`;
    };
    const loose = rest.filter((item) => !item.solid).map((item) => {
      if (!item.joints || !item.joints.length) return item;
      const limbs = new Set(item.joints.map(limbOf).filter(Boolean));
      const tied = parts.filter((part) => part.kind === "capsule" && part.joints.some((j) => limbs.has(limbOf(j))));
      return tied.length ? Object.assign({}, item, { depth: Math.min(item.depth, ...tied.map((part) => part.depth - 1e-4)), tiedTo: limbs }) : item;
    });
    const lines = loose.filter((item) => !item.group && item.shape === "line");
    // A bar or band is wholly in front of or wholly behind the torso, the
    // neck and the head: decided once per line and part, from the point of
    // the line nearest the part's middle. A bar in front of the chest stays
    // in front of it through a whole deadlift, and behind it from behind.
    const core = parts.filter((part) => CORE.has(part.tone));
    const sides = new Map();
    for (const line of lines) {
      const side = new Map();
      for (const part of core) {
        const q = part.at3, a = line.world.a, b = line.world.b;
        const ab = sub(b, a);
        const t = clamp(((q[0] - a[0]) * ab[0] + (q[1] - a[1]) * ab[1] + (q[2] - a[2]) * ab[2]) / Math.max(1e-9, ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2), 0, 1);
        const nearest = add(a, times(ab, t));
        const f = part.forward3;
        const seen = f[0] * toCamera[0] + f[1] * toCamera[1] + f[2] * toCamera[2];
        const off = sub(nearest, q);
        const front = off[0] * f[0] + off[1] * f[1] + off[2] * f[2];
        const near = M.projectPoint(nearest, yaw, pitch)[2], mid = M.projectPoint(q, yaw, pitch)[2];
        side.set(part, Math.abs(seen) >= EDGE_ON ? (front * seen > 0 ? 1 : -1) : near > mid ? 1 : -1);
      }
      sides.set(line, side);
    }
    const units = parts.concat(groupProps(loose.filter((item) => item.group)), loose.filter((item) => !item.group && item.shape !== "line"));
    units.sort((x, y) => x.depth - y.depth);
    // Each piece goes in by depth, but never on the wrong side of a part its
    // line was decided against (the torso's decision wins a conflict).
    for (const line of lines) {
      const side = sides.get(line);
      for (const piece of linePieces(line, yaw, pitch).map((p) => Object.assign(p, { source: line }))) {
        let at = units.findIndex((u) => u.depth > piece.depth);
        if (at < 0) at = units.length;
        let lo = 0, hi = units.length;
        for (const [part, s] of side) {
          const i = units.indexOf(part);
          if (s > 0) lo = Math.max(lo, i + 1); else hi = Math.min(hi, i);
        }
        if (lo > hi) {
          // The torso decides for all three: after or before all of them.
          const at3 = [...side.keys()].map((part) => units.indexOf(part));
          [lo, hi] = [...side].some(([part, s]) => part.kind === "hull" && s > 0) ? [Math.max(...at3) + 1, units.length] : [0, Math.min(...at3)];
        }
        // A band never goes over the limb it is tied to: that wins over all.
        if (line.tiedTo) {
          const firstTied = units.findIndex((u) => u.kind === "capsule" && u.joints.some((j) => line.tiedTo.has(limbOf(j))));
          if (firstTied >= 0) { hi = Math.min(hi, firstTied); lo = Math.min(lo, hi); }
        }
        units.splice(clamp(at, lo, hi), 0, piece);
      }
    }
    const ordered = [...solids.values()].map((solid) => {
      solid.items.sort((x, y) => x.depth - y.depth);
      solid.depth = solid.items.reduce((sum, f) => sum + f.depth, 0) / solid.items.length;
      // The planes of its faces, each turned to face the camera.
      solid.planes = solid.items.map((f) => {
        const pts = f.world.points;
        let n = f.world.normal || unit(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]))) || [0, 0, 1];
        if (n[0] * toCamera[0] + n[1] * toCamera[1] + n[2] * toCamera[2] < 0) n = times(n, -1);
        return { n, at: pts[0] };
      });
      return solid;
    }).sort((x, y) => x.depth - y.depth);
    const inFront = (unitItem, solid) => {
      const q = anchorOf(unitItem);
      return Boolean(q) && solid.planes.some(({ n, at }) => (q[0] - at[0]) * n[0] + (q[1] - at[1]) * n[1] + (q[2] - at[2]) * n[2] > -SOLID_FRONT_M);
    };
    const slotOf = new Map();
    for (const u of units) {
      let slot = -1;
      ordered.forEach((solid, i) => { if (inFront(u, solid)) slot = i; });
      slotOf.set(u, slot);
    }
    // The body keeps its own order: the neck and the head go with the torso,
    // and a limb that starts at the torso and lies behind it never goes to a
    // later slot than the torso.
    const torso = parts.find((part) => part.kind === "hull");
    if (torso) {
      const t = slotOf.get(torso);
      for (const part of parts) {
        if (part.tone === "head") slotOf.set(part, t);
        else if (part.kind === "capsule" && slotOf.get(part) > t && part.depth < torso.depth
          && part.joints.some((j) => torso.joints.includes(j))) slotOf.set(part, t);
      }
    }
    const slots = ordered.map(() => []);
    const behindAll = [];
    for (const u of units) (slotOf.get(u) < 0 ? behindAll : slots[slotOf.get(u)]).push(u);
    return walls.concat(behindAll, ordered.flatMap((solid, i) => [solid].concat(slots[i])));
  }

  // The shapes of one piece (a dumbbell, a kettlebell, a plate) become one
  // item at their mean depth, painted by rank (a handle first) and then far
  // to near, so the heads are solid over the handle and a drum's end disc
  // lies on its outline.
  function groupProps(items) {
    const out = [];
    const groups = new Map();
    for (const item of items) {
      if (!item.group) { out.push(item); continue; }
      if (!groups.has(item.group)) {
        groups.set(item.group, { group: item.group, items: [], depth: 0 });
        out.push(groups.get(item.group));
      }
      groups.get(item.group).items.push(item);
    }
    for (const g of groups.values()) {
      g.items.sort((a, b) => (a.rank || 0) - (b.rank || 0) || a.depth - b.depth);
      g.depth = g.items.reduce((sum, i) => sum + i.depth, 0) / g.items.length;
    }
    return out;
  }

  function partOutline(ctx, part, toPx, scale, o, colours) {
    ctx.strokeStyle = ctx.fillStyle = colours.outline;
    if (part.kind === "capsule") {
      ctx.lineWidth = part.width * scale + 2 * o;
      pathOf(ctx, [part.a, part.b], toPx);
      ctx.stroke();
    } else if (part.kind === "hull") {
      ctx.lineWidth = part.width * scale + 2 * o;
      pathOf(ctx, part.points, toPx);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(...toPx(part.at), part.radius * scale + o, 0, 2 * Math.PI);
      ctx.fill();
    }
  }

  function partFill(ctx, part, toPx, scale, colours) {
    ctx.strokeStyle = ctx.fillStyle = colours[part.tone];
    if (part.kind === "capsule") {
      ctx.lineWidth = part.width * scale;
      pathOf(ctx, [part.a, part.b], toPx);
      ctx.stroke();
    } else if (part.kind === "hull") {
      ctx.lineWidth = part.width * scale;
      pathOf(ctx, part.points, toPx);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(...toPx(part.at), part.radius * scale, 0, 2 * Math.PI);
      ctx.fill();
    }
  }

  /*
   * One body part: its outline, then, near each joint where it shares a seam
   * with a part already painted (sharesSeam), that part's fill again inside
   * this part's outline (so the outline's round end leaves no seam across an
   * elbow or a knee), then its fill. A seam is left alone where a third part
   * was painted between the two and comes near the joint: painting over it
   * would put the first part's colour on top of that part.
   */
  function paintPart(ctx, part, toPx, scale, o, colours, painted) {
    partOutline(ctx, part, toPx, scale, o, colours);
    if (part.kind === "capsule") {
      const r = (part.width * scale) / 2 + o;
      painted.forEach((other, index) => {
        part.joints.forEach((joint, end) => {
          if (!other.joints.includes(joint) || !sharesSeam(part, other)) return;
          const at = end === 0 ? part.a : part.b;
          if (painted.slice(index + 1).some((between) => comesNear(between, at, r / scale))) return;
          const j = toPx(at);
          ctx.save();
          capsulePath(ctx, toPx(part.a), toPx(part.b), r + SEAM_BLEED_PX);
          ctx.clip();
          ctx.beginPath();
          ctx.arc(j[0], j[1], r + SEAM_BLEED_PX, 0, 2 * Math.PI);
          ctx.clip();
          partFill(ctx, other, toPx, scale, colours);
          ctx.restore();
        });
      });
    }
    partFill(ctx, part, toPx, scale, colours);
    if (part.kind === "disc" && part.face.alpha > 0) {
      ctx.globalAlpha = part.face.alpha;
      ctx.fillStyle = colours.outline;
      ctx.beginPath();
      ctx.arc(...toPx(part.face.at), Math.max(FACE_MARK_M * scale, o), 0, 2 * Math.PI);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  /*
   * Equipment, outlined like the body. Bars and handles are tubes; a held
   * ring of points (a plate) is a disc with a rim as thick as its width; a
   * fixed ring (gym rings) stays a ring; faces and balls are filled shapes.
   */
  function paintProp(ctx, item, toPx, scale, o, colours) {
    const colour = colours[toneOf(item)];
    const width = item.width * scale;
    if (item.shape === "line" && item.caps) {
      paintPiece(ctx, item, toPx, width, o, colour, colours.outline);
      return;
    }
    if (item.shape === "line") {
      pathOf(ctx, [item.from, item.to], toPx);
      ctx.strokeStyle = colours.outline;
      ctx.lineWidth = width + 2 * o;
      ctx.stroke();
      ctx.strokeStyle = colour;
      ctx.lineWidth = width;
      ctx.stroke();
      return;
    }
    pathOf(ctx, item.points, toPx);
    if (!item.open) ctx.closePath();
    if (item.seeThrough) {
      ctx.globalAlpha = SEE_THROUGH_ALPHA;
      ctx.fillStyle = colour;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = colour;
      ctx.lineWidth = Math.max(o, 1);
      ctx.stroke();
      return;
    }
    const disc = !item.open && (item.fill || toneOf(item) === "held");
    const rim = item.fill ? 0 : width;
    ctx.strokeStyle = ctx.fillStyle = colours.outline;
    ctx.lineWidth = rim + 2 * o;
    ctx.stroke();
    ctx.strokeStyle = ctx.fillStyle = colour;
    if (disc) ctx.fill();
    if (rim) {
      ctx.lineWidth = rim;
      ctx.stroke();
    }
  }

  // One piece of a cut line: flat at a cut, so the pieces join with no
  // outline across the bar, round at the ends of the whole line. The fill
  // runs PIECE_OVERLAP_PX past a cut.
  function paintPiece(ctx, item, toPx, width, o, colour, outline) {
    const a = toPx(item.from), b = toPx(item.to);
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const d = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    const [roundA, roundB] = item.caps;
    const stretch = (p, dir, by) => [p[0] + dir * d[0] * by, p[1] + dir * d[1] * by];
    ctx.lineCap = "butt";
    const stroke = (from, to, w, style) => {
      ctx.strokeStyle = ctx.fillStyle = style;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(...from);
      ctx.lineTo(...to);
      ctx.stroke();
      for (const [end, round] of [[a, roundA], [b, roundB]]) {
        if (!round) continue;
        ctx.beginPath();
        ctx.arc(end[0], end[1], w / 2, 0, 2 * Math.PI);
        ctx.fill();
      }
    };
    stroke(a, b, width + 2 * o, outline);
    stroke(roundA ? a : stretch(a, -1, PIECE_OVERLAP_PX), roundB ? b : stretch(b, 1, PIECE_OVERLAP_PX), width, colour);
    ctx.lineCap = "round";
  }

  // The floor: thin lines over the mat's footprint. The projection is
  // affine, so a point of the mat is its corners mixed.
  function paintFloor(ctx, mat, toPx, scale, colours) {
    if (!mat || mat.length !== 4) return;
    const [c0, c1, , c3] = mat;
    const point = (u, v) => [c0[0] + (c1[0] - c0[0]) * u + (c3[0] - c0[0]) * v, c0[1] + (c1[1] - c0[1]) * u + (c3[1] - c0[1]) * v];
    ctx.strokeStyle = colours.floor;
    ctx.lineWidth = Math.max(FLOOR_LINE_M * scale, 1);
    ctx.beginPath();
    for (const u of FLOOR_LINES_ACROSS) {
      ctx.moveTo(...toPx(point(u, 0)));
      ctx.lineTo(...toPx(point(u, 1)));
    }
    for (const v of FLOOR_LINES_ALONG) {
      ctx.moveTo(...toPx(point(0, v)));
      ctx.lineTo(...toPx(point(1, v)));
    }
    ctx.stroke();
  }

  // A soft shadow on the floor under the body: an ellipse in the floor
  // plane around the joints' footprint, drawn through the floor-to-pixel map.
  function paintShadow(ctx, pose, yaw, toPx, colours) {
    const joints = Object.values(pose);
    const xs = joints.map((q) => q[0]), zs = joints.map((q) => q[2]);
    const lowest = Math.min(...joints.map((q) => q[1]));
    const strength = clamp(1 - lowest / SHADOW_FADE_HEIGHT_M, 0, 1);
    if (strength <= 0) return;
    const floorPx = (x, z) => toPx(M.projectPoint([x, 0, z], yaw));
    const o = floorPx(0, 0), ex = floorPx(1, 0), ez = floorPx(0, 1);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    const rx = (Math.max(...xs) - Math.min(...xs)) / 2 + SHADOW_MARGIN_M;
    const rz = (Math.max(...zs) - Math.min(...zs)) / 2 + SHADOW_MARGIN_M;
    ctx.save();
    ctx.setTransform(ex[0] - o[0], ex[1] - o[1], ez[0] - o[0], ez[1] - o[1], o[0], o[1]);
    ctx.translate(cx, cz);
    ctx.scale(rx, rz);
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    gradient.addColorStop(0, colours.shadow);
    gradient.addColorStop(1, "rgb(0 0 0 / 0)");
    ctx.globalAlpha = strength;
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, 2 * Math.PI);
    ctx.fill();
    ctx.restore();
  }

  // The world points of a pose's equipment (not a wall, a backdrop), each
  // with the radius around it that it covers: [point, radius]. A drum or a
  // handle arch counts as a ball round its ends, a little more than it is.
  function equipmentPoints(pose, scene) {
    const out = [];
    for (const shape of M.propShapes(scene, pose)) {
      if (shape.always) continue;
      if (shape.shape === "line") out.push([shape.a, shape.width / 2], [shape.b, shape.width / 2]);
      else if (shape.shape === "ball") out.push([shape.c, shape.r]);
      else if (shape.shape === "cylinder") out.push([shape.a, shape.r], [shape.b, shape.r]);
      else if (shape.shape === "arch") out.push([shape.hand, shape.half], [shape.bell, shape.r]);
      else for (const q of shape.points) out.push([q, (shape.width || 0) / 2]);
    }
    return out;
  }

  // The projected joints of a pose and the outer points of its equipment,
  // for framing. equipment: from equipmentPoints, so a caller that frames
  // one pose from many cameras gathers it once.
  function framePoints(pose, yaw, scene, equipment = scene ? equipmentPoints(pose, scene) : []) {
    // The camera's axes once, then two dot products a point (as
    // M.projectPoint, without its depth).
    const a = (yaw * Math.PI) / 180, b = (M.CAMERA_PITCH * Math.PI) / 180;
    const rx = Math.cos(a), rz = -Math.sin(a), tx = Math.sin(a), tz = Math.cos(a), cp = Math.cos(b), sp = Math.sin(b);
    const project = (q) => [q[0] * rx + q[2] * rz, q[1] * cp - (q[0] * tx + q[2] * tz) * sp];
    const points = M.JOINTS.map((joint) => project(pose[joint]));
    for (const [q, r] of equipment) {
      const [x, y] = project(q);
      points.push([x - r, y - r], [x + r, y + r]);
    }
    return points;
  }

  // The points of a body part or drawList prop, for fitting a still.
  function itemPoints(item) {
    if (item.kind === "capsule") return [item.a, item.b];
    if (item.kind === "hull") return item.points;
    if (item.kind === "disc") return [[item.at[0], item.at[1] + item.radius], [item.at[0], item.at[1] - item.radius]];
    if (item.shape === "poly") return item.points;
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
   *   orbit: a horizontal drag on the canvas turns the camera around the
   *     figure (ORBIT_DEG_PER_WIDTH per canvas width). The turn holds for the
   *     step; on a step change the camera glides back to the step's own view.
   *     A press that does not move stays a tap; after a drag the click that
   *     follows is swallowed.
   *   onMode(mode, index): "motion" (figure drawn), "rest" (the next move's
   *     first pose drawn on a rest step) or "none" (no motion file: the page
   *     shows its fallback). Called when the mode or the step changes.
   */
  function create(canvas, session, timeline, options) {
    const opts = Object.assign({
      viewWidthM: VIEW_WIDTH_M, viewHeightM: VIEW_HEIGHT_M, region: { top: 0, bottom: 0.85, anchor: 0.55 },
      catchUpMs: 600, restShowsNext: true, orbit: false, onMode: null,
    }, options);
    const entries = timeline.entries;
    const extents = new Map();
    let colours = readColours(canvas);
    let camera = null;          // { x, floor } in projected metres, smoothed
    let floorPx = null;         // smoothed floor line in canvas pixels
    let size = null;            // smoothed share of the window's scale the figure is drawn at
    let shown = null;           // { pose, yaw } drawn last frame (yaw without the orbit)
    let blend = null;           // { from, fromYaw, startMs }
    let mode = null, modeIndex = -1, lastIndex = -1;
    let jumpedTo = -1;          // step entered by a jump: skip its transition
    let orbit = 0;              // degrees the person turned the camera this step
    let orbitApplied = 0;       // the orbit the camera position was last placed for
    let gesture = null;         // { id, x0, y0, x, orbit0, active }
    let swallowClick = false;

    const unsubscribe = session.subscribe((state, change) => {
      if (JUMPS.has(change)) jumpedTo = state.index;
      if (JUMPS.has(change) || change === "complete") startBlend();
    });
    const scheme = window.matchMedia("(prefers-color-scheme: dark)");
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onScheme = () => { colours = readColours(canvas); };
    scheme.addEventListener("change", onScheme);

    function startBlend() {
      if (shown) blend = { from: shown.pose, fromYaw: shown.yaw, startMs: performance.now() };
      releaseOrbit();
    }

    // A step change gives the camera back to the step: the turn becomes the
    // start of the yaw blend (so it glides back), or, with reduced motion,
    // ends at once while the figure stays in place.
    function releaseOrbit() {
      if (!orbit) return;
      if (blend && !reduceMotion.matches) {
        blend.fromYaw += orbit;
        orbitApplied -= orbit;
      }
      orbit = 0;
      if (gesture && gesture.active) { gesture.x0 = gesture.x; gesture.orbit0 = 0; }
    }

    // The press is captured at once, so its release reaches the canvas from
    // anywhere on the page and a press never outlives its pointer.
    function onPointerDown(event) {
      if (event.button !== 0 || !event.isPrimary || gesture) return;
      swallowClick = false;
      gesture = { id: event.pointerId, x0: event.clientX, y0: event.clientY, x: event.clientX, orbit0: orbit, active: false };
      canvas.setPointerCapture(event.pointerId);
    }

    function endGesture() {
      if (!gesture) return;
      const { id } = gesture;
      gesture = null;
      delete canvas.dataset.orbiting;
      if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    }

    function onPointerMove(event) {
      if (!gesture || event.pointerId !== gesture.id) return;
      gesture.x = event.clientX;
      const dx = event.clientX - gesture.x0;
      if (!gesture.active) {
        if (Math.abs(dx) < ORBIT_START_PX) return;
        // A mostly vertical press is not a turn (the page or list scrolls).
        if (Math.abs(event.clientY - gesture.y0) > Math.abs(dx)) { endGesture(); return; }
        gesture.active = true;
        gesture.x0 = event.clientX;
        canvas.dataset.orbiting = "true";
        return;
      }
      orbit = orbitYaw(gesture.orbit0, dx, canvas.clientWidth);
    }

    function onPointerEnd(event) {
      if (!gesture || event.pointerId !== gesture.id) return;
      if (gesture.active) swallowClick = event.type === "pointerup";
      endGesture();
    }

    function onClick(event) {
      if (!swallowClick) return;
      swallowClick = false;
      event.stopPropagation();
      event.preventDefault();
    }

    const listeners = opts.orbit ? [
      ["pointerdown", onPointerDown], ["pointermove", onPointerMove], ["pointerup", onPointerEnd],
      ["pointercancel", onPointerEnd], ["lostpointercapture", onPointerEnd], ["click", onClick],
    ] : [];
    for (const [type, fn] of listeners) canvas.addEventListener(type, fn);

    // Range of a move over one cycle: vertical, in metres above the floor
    // under the pelvis, from the step's own camera; for a move with
    // equipment, over every camera turn and with the equipment, plus its
    // widest horizontal span (width).
    function extentOf(entry) {
      if (!extents.has(entry.index)) {
        let lo = FRAMING_BOTTOM_M, hi = 0, width = 0;
        const span = entry.clip.spanS || entry.clip.repS;
        const withProps = entry.clip.hasProps;
        for (let i = 0; i <= FRAMING_SAMPLES; i += 1) {
          const clipT = (span * i) / FRAMING_SAMPLES;
          const pose = rotatePose(entry.clip.poseAt(clipT), entry.heading);
          const scene = withProps && entry.clip.sceneAt ? entry.clip.sceneAt(clipT, entry.heading) : null;
          const equipment = scene ? equipmentPoints(pose, scene) : [];
          for (const turn of withProps ? FRAMING_TURNS : [0]) {
            const yaw = entry.yaw + turn;
            const floor = M.projectPoint([pose.pelvis[0], 0, pose.pelvis[2]], yaw)[1];
            const points = framePoints(pose, yaw, scene, equipment);
            for (const q of points) {
              hi = Math.max(hi, q[1] - floor);
              lo = Math.min(lo, q[1] - floor);
            }
            const xs = points.map((q) => q[0]);
            width = Math.max(width, Math.max(...xs) - Math.min(...xs));
          }
        }
        extents.set(entry.index, { lo, hi: hi + FRAMING_TOP_M, width });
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

    // Where the camera wants to be: centred on the figure and its equipment,
    // level with the floor under the pelvis.
    function cameraGoal(pose, yaw, scene) {
      const xs = framePoints(pose, yaw, scene).map((q) => q[0]);
      return {
        x: (Math.min(...xs) + Math.max(...xs)) / 2,
        floor: M.projectPoint([pose.pelvis[0], 0, pose.pelvis[2]], yaw)[1],
      };
    }

    function followCamera(pose, yaw, scene, dt, snap) {
      // A turn by the person moves the camera with it at once, so the figure
      // turns in place instead of swinging out and drifting back.
      if (camera && orbit !== orbitApplied) {
        const before = cameraGoal(pose, yaw - orbit + orbitApplied, scene), after = cameraGoal(pose, yaw, scene);
        camera.x += after.x - before.x;
        camera.floor += after.floor - before.floor;
      }
      orbitApplied = orbit;
      const goal = cameraGoal(pose, yaw, scene);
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
      // A turned camera restarts a running blend: the turn becomes its start.
      if (state.index !== lastIndex && !firstFrame && (!blend || orbit)) startBlend();
      if (state.index !== lastIndex) releaseOrbit();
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
      const view = yaw + orbit;
      followCamera(pose, view, goal.scene || null, dt, firstFrame);

      const full = Math.min(w / opts.viewWidthM, h / opts.viewHeightM);
      let scale = full;
      const { top, bottom, anchor } = opts.region;
      // Framed from the step's own camera, so a turn never moves the floor.
      const { lo, hi } = extentOf(goal.frame);
      // A move with equipment can be taller or wider than the window (a hang
      // from a bar, a barbell): the figure is then drawn smaller, so the
      // whole move fits from every side.
      if (goal.frame.clip.hasProps) {
        const { width } = extentOf(goal.frame);
        scale = Math.min(scale, (h * (bottom - top)) / Math.max(hi - lo, 1e-6), (w * FRAMING_WIDTH_SHARE) / Math.max(width, 1e-6));
      }
      // The size glides with the floor when the step changes, so a move
      // drawn smaller for its equipment does not pop; at once on the first
      // frame and with reduced motion.
      const goalSize = scale / full;
      size = size === null || firstFrame || reduceMotion.matches ? goalSize : size + (goalSize - size) * follow(dt, FRAMING_GLIDE_S);
      scale = full * size;
      const centre = h * (top + anchor * (bottom - top)) + ((hi + lo) / 2) * scale;
      // Keep the floor inside the band.
      const goalFloorPx = Math.min(centre, h * bottom + FRAMING_BOTTOM_M * scale);
      floorPx = floorPx === null || firstFrame || reduceMotion.matches ? goalFloorPx : floorPx + (goalFloorPx - floorPx) * follow(dt, FRAMING_GLIDE_S);
      const toPx = ([sx, sy]) => [w / 2 + (sx - camera.x) * scale, floorPx - (sy - camera.floor) * scale];
      paint(ctx, pose, view, goal.scene || null, toPx, scale, colours, true);
    }

    return {
      draw,
      get mode() { return mode; },
      get orbit() { return orbit; },
      set(next) { Object.assign(opts, next); colours = readColours(canvas); },
      destroy() {
        unsubscribe();
        scheme.removeEventListener("change", onScheme);
        for (const [type, fn] of listeners) canvas.removeEventListener(type, fn);
        endGesture();
      },
    };
  }

  /*
   * drawStill(canvas, timeline, index) draws the first pose of step `index`,
   * fitted to the canvas without a floor (a thumbnail). Returns false, and
   * draws nothing, when the step has no motion file.
   */
  function drawStill(canvas, timeline, index, { margin = 0.1 } = {}) {
    const { w, h } = fitCanvas(canvas);
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, w, h);
    const pose = timeline.firstPose(index);
    if (!pose) return false;
    const scene = timeline.firstScene ? timeline.firstScene(index) : null;
    const yaw = timeline.entries[index].yaw;
    const props = M.drawList(pose, yaw, undefined, scene).items.filter((item) => item.type === "prop");
    const points = bodyParts(pose, yaw).concat(props).flatMap(itemPoints);
    const xs = points.map((p) => p[0]);
    const ys = points.map((p) => p[1]).concat(0);
    const spanX = Math.max(...xs) - Math.min(...xs);
    const spanY = Math.max(...ys) - Math.min(...ys);
    const scale = (Math.min(w, h) * (1 - 2 * margin)) / Math.max(spanX, spanY, 0.5);
    const cx = (Math.max(...xs) + Math.min(...xs)) / 2;
    const cy = (Math.max(...ys) + Math.min(...ys)) / 2;
    const toPx = ([sx, sy]) => [w / 2 + (sx - cx) * scale, h / 2 - (sy - cy) * scale];
    paint(ctx, pose, yaw, scene, toPx, scale, readColours(canvas), false);
    return true;
  }

  globalThis.FondFigure = { create, drawStill, bodyParts, sharesSeam, comesNear, toneOf, groupProps, paintOrder, linePieces, orbitYaw, ORBIT_DEG_PER_WIDTH };
})();
