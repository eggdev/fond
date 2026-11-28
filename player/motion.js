/*
 * Fond motion engine: the one implementation of the pose math.
 *
 * The preview tool (through player/motion_cli.js under node) and the workout
 * player (inlined in the browser) both use this file, so what an author sees
 * in a preview is exactly what the player shows. It has no dependencies and
 * no build step: it is a plain script that exports through `module.exports`
 * under node and through `globalThis.FondMotion` in a browser.
 *
 * World: metres, y is up, the floor is y = 0, the mat runs along the x axis.
 * A standing figure at the origin faces +x, so its right side is +z and its
 * left side is -z. A pose is an object { jointName: [x, y, z] }.
 */
(function (root, factory) {
  // The bike rider (player/ride.js) is loaded first; the page inlines it
  // before this file. Without it every other motion still works.
  if (typeof module === "object" && module.exports) module.exports = factory(require("./ride.js"));
  else root.FondMotion = factory(root.FondRide || null);
})(typeof globalThis !== "undefined" ? globalThis : this, function (Ride) {
  "use strict";

  // --- Skeleton ------------------------------------------------------------

  const ROOT_JOINT = "pelvis";

  // [joint, parent, length in metres], in walk order: every parent comes
  // before its children. The lengths make a figure about 1.7 m tall.
  const BONES = [
    ["chest", "pelvis", 0.45],
    ["head", "chest", 0.23],
    ["shoulder_l", "chest", 0.18],
    ["elbow_l", "shoulder_l", 0.29],
    ["hand_l", "elbow_l", 0.27],
    ["shoulder_r", "chest", 0.18],
    ["elbow_r", "shoulder_r", 0.29],
    ["hand_r", "elbow_r", 0.27],
    ["hip_l", "pelvis", 0.09],
    ["knee_l", "hip_l", 0.44],
    ["ankle_l", "knee_l", 0.42],
    ["toe_l", "ankle_l", 0.16],
    ["hip_r", "pelvis", 0.09],
    ["knee_r", "hip_r", 0.44],
    ["ankle_r", "knee_r", 0.42],
    ["toe_r", "ankle_r", 0.16],
  ];

  const JOINTS = [ROOT_JOINT].concat(BONES.map((bone) => bone[0]));

  // How far the body surface is from each joint centre, in metres. A joint
  // touches the floor when its height equals its radius. Without this, a
  // figure lying on its back would have its spine line drawn on the floor
  // line, and a standing figure would stand on its ankle bones.
  const CONTACT_RADIUS = {
    pelvis: 0.1, chest: 0.07, head: 0.1,
    shoulder_l: 0.06, shoulder_r: 0.06, elbow_l: 0.04, elbow_r: 0.04,
    hand_l: 0.03, hand_r: 0.03, hip_l: 0.09, hip_r: 0.09,
    knee_l: 0.05, knee_r: 0.05, ankle_l: 0.06, ankle_r: 0.06,
    toe_l: 0.02, toe_r: 0.02,
  };

  // Drawn radius of the head circle, in metres.
  const HEAD_RADIUS = 0.1;

  // The joint with the same role on the other side of the body.
  const MIRROR_JOINT = {};
  for (const joint of JOINTS) {
    MIRROR_JOINT[joint] = joint.endsWith("_l") ? joint.slice(0, -1) + "r"
      : joint.endsWith("_r") ? joint.slice(0, -1) + "l" : joint;
  }

  // A motion file shows a one-sided move on the figure's left side (side_a,
  // left). These step sides play the mirror image.
  const MIRRORED_SIDES = new Set(["side_b", "right"]);

  // --- Tuning constants ----------------------------------------------------

  // Shorter than this, a vector has no usable direction.
  const EPSILON = 1e-9;
  // Two bone directions with a dot product below this point (nearly)
  // opposite ways, so the shortest rotation between them is undefined. The
  // blend then swings the bone through the front of the body (or downward),
  // the way an arm swings from the sides to overhead.
  const ANTIPARALLEL_DOT = -0.95;
  // A hold "breathes": the shoulders and head rise and fall by this many
  // metres over this period, so that a still figure still looks alive.
  const BREATH_DEPTH_M = 0.012;
  const BREATH_PERIOD_S = 4.5;
  // Pulse defaults: a small fast movement from one keyframe (normally the
  // held one) toward another, by this share of the distance, this many
  // seconds per pulse.
  const PULSE_AMPLITUDE = 0.3;
  const PULSE_CYCLE_S = 0.8;
  const DEFAULT_EASE = "ease_in_out";
  // A joint closer to the floor than this (surface to floor, metres; the
  // same tolerance scripts/validate_motions.py uses for contacts) counts
  // as planted when blending, and stays planted unless it slides farther
  // than PIN_MAX_SLIDE_M between the two poses (then it is meant to move).
  const PIN_TOUCH_M = 0.04;
  const PIN_MAX_SLIDE_M = 0.15;
  // Transition length between two moves: a base time plus a time per metre
  // that the joints move on average, within these limits.
  const TRANSITION_BASE_S = 0.6;
  const TRANSITION_S_PER_M = 1.6;
  const TRANSITION_MIN_S = 0.8;
  const TRANSITION_MAX_S = 3.2;
  // A body counts as lying along the mat when its head is at least this far
  // from the pelvis horizontally (standing and sitting are well below it).
  const LYING_HEAD_OFFSET_M = 0.3;
  // A one-sided motion played on both sides changes sides without a blend
  // when its first pose differs from the mirror image by less than this
  // (metres, average over the joints): it starts from a symmetric pose.
  const SAME_POSE_M = 0.02;
  // Seconds per side for an alternating held step when the step length is
  // not known (the player always knows it; previews do not).
  const ALTERNATING_HOLD_S = 6;
  // A leg joint this far (metres) from the mirror image of its partner on
  // the other side makes the legs one-sided.
  const LIMB_ASYMMETRY_M = 0.08;

  // Camera directions, as the yaw angle (degrees) of the camera around the
  // vertical axis. 0 looks from +z (the figure's right side, figure facing
  // screen right); 90 looks from +x (straight at the face of a standing
  // figure). The player views are turned a little off the pure side and
  // front so that the left and right limbs do not hide each other; the
  // preview also draws the pure views (PREVIEW_VIEWS).
  const CAMERA_YAW = { side: 18, three_quarter: 40, front: 72 };
  const DEFAULT_CAMERA = "side";
  // Body positions (as in the workout steps) in which the front of the body
  // faces sideways across the mat instead of up, down or along it.
  const FACING_SIDEWAYS = new Set(["side_plank", "side_lying"]);
  const PREVIEW_VIEWS = { side: 0, front: 90 };
  // The camera looks down at the floor by this angle, so the mat reads as a
  // surface and the far limbs sit a little higher than the near ones.
  const CAMERA_PITCH = 12;
  // Mat size in metres, centred on the origin, long side along x.
  const MAT_HALF_LENGTH = 1.0;
  const MAT_HALF_WIDTH = 0.32;

  // --- Vector helpers ------------------------------------------------------

  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const length = (a) => Math.sqrt(dot(a, a));
  const lerp = (a, b, w) => a + (b - a) * w;
  const lerpVec = (a, b, w) => [lerp(a[0], b[0], w), lerp(a[1], b[1], w), lerp(a[2], b[2], w)];
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

  function normalize(a) {
    const n = length(a);
    return n < EPSILON ? null : scale(a, 1 / n);
  }

  // Spherical interpolation of two unit vectors. `hint` chooses the path
  // when the two point (nearly) opposite ways.
  function slerpDirection(a, b, w, hint) {
    const d = clamp(dot(a, b), -1, 1);
    if (d < ANTIPARALLEL_DOT) {
      const via = perpendicularToward(a, hint);
      return w < 0.5 ? slerpDirection(a, via, w * 2, hint) : slerpDirection(via, b, w * 2 - 1, hint);
    }
    const angle = Math.acos(d);
    if (angle < 1e-6) return a;
    const s = Math.sin(angle);
    return add(scale(a, Math.sin((1 - w) * angle) / s), scale(b, Math.sin(w * angle) / s));
  }

  // The unit vector perpendicular to `a` that is closest to `hint`.
  // 0 below lo, 1 above hi, a smooth S between.
  function smoothstep(lo, hi, v) {
    const t = clamp((v - lo) / (hi - lo), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function perpendicularToward(a, hint) {
    const candidates = [hint, [0, -1, 0], [1, 0, 0], [0, 0, 1]];
    for (const c of candidates) {
      const p = normalize(sub(c, scale(a, dot(c, a))));
      if (p && Math.abs(dot(c, a)) < 0.9) return p;
    }
    return normalize(cross(a, [0, 0, 1])) || [1, 0, 0];
  }

  // --- Poses ---------------------------------------------------------------

  function copyPose(pose) {
    const out = {};
    for (const joint of JOINTS) out[joint] = pose[joint].slice();
    return out;
  }

  // Rescale every bone to its fixed length, walking out from the pelvis.
  // Each corrected bone points from the corrected parent toward where the
  // author put the child, so joints stay close to the authored positions
  // (a hand placed on the mat stays near the mat).
  function correctBones(raw) {
    const out = { [ROOT_JOINT]: raw[ROOT_JOINT].slice() };
    for (const [joint, parent, len] of BONES) {
      const direction = normalize(sub(raw[joint], out[parent]))
        || normalize(sub(raw[joint], raw[parent])) || [0, -1, 0];
      out[joint] = add(out[parent], scale(direction, len));
    }
    return out;
  }

  // Height of the lowest body surface above what is under it: the floor,
  // or with a world of props (buildWorld) the top of a box, bench, step or
  // parallel bar that the joint is over.
  function floorClearance(pose, world = null) {
    let lowest = Infinity;
    for (const joint of JOINTS) lowest = Math.min(lowest, clearanceOf(pose, joint, world));
    return lowest;
  }

  // Height of one joint's surface above what is under it.
  function clearanceOf(pose, joint, world = null) {
    const p = pose[joint];
    return world ? p[1] - CONTACT_RADIUS[joint] - supportHeight(world, p[0], p[2]) : p[1] - CONTACT_RADIUS[joint];
  }

  // Move the pose vertically so its lowest surface is `lift` metres above
  // the floor (0 = resting on the floor; more for the airborne part of a
  // jump). With a world, "the floor" is whatever surface is under each joint.
  function ground(pose, lift = 0, world = null) {
    const dy = lift - floorClearance(pose, world);
    const out = {};
    for (const joint of JOINTS) out[joint] = [pose[joint][0], pose[joint][1] + dy, pose[joint][2]];
    return out;
  }

  function normalizePose(raw, lift = 0) {
    return ground(correctBones(raw), lift);
  }

  // --- Props: equipment in the world and in the hands ----------------------

  /*
   * A motion file may list `props` (schema/motion.schema.json). Static props
   * stand in the world and can carry the figure: a box, bench or step
   * (blocks: the top is a surface), parallel bars (two bars along x; their
   * tops are surfaces for the hands), a bar or rings (the hands hang from
   * them) and a wall (a vertical plane x = const that the figure can touch;
   * it carries no weight). Held props follow the hands and change nothing
   * in the pose; they are only drawn. A band is a line between two anchors.
   *
   * A keyframe contact "joint@id" says the joint rests on, hangs from or
   * touches prop `id`; a plain joint name still means the floor. A keyframe
   * whose contacts hang a hand from a bar or rings is placed so that those
   * hands are at the grip height. Every other keyframe rests its lowest
   * surface on the floor or on the top of the block under it.
   */
  const PROP_DEFAULTS = {
    barbell: { length: 2.2, plates: 0.225 },
    pvc: { length: 1.5, plates: 0 },
    dumbbell: { grip: "neutral" },
    kettlebell: {},
    ball: { radius: 0.17 },
    plate: { radius: 0.225 },
    band: {},
    box: { size: [0.6, 0.5, 0.75] },
    bench: { size: [1.2, 0.43, 0.3] },
    step: { size: [0.8, 0.15, 0.35] },
    bar: { length: 1.2 },
    rings: { spread: 0.5 },
    parallel_bars: { spread: 0.5, length: 0.5 },
    wall: {},
    // Only the ride generator places it (player/ride.js); it carries
    // nothing in the world: the rider's pose already sits on it.
    stationary_bike: { crank: 0 },
  };
  const BLOCK_TYPES = new Set(["box", "bench", "step"]);
  const STATIC_TYPES = new Set(["box", "bench", "step", "bar", "rings", "parallel_bars", "wall", "stationary_bike"]);
  // A fixed bar (pull-up bar, parallel bars) is this thick (radius, metres).
  const BAR_RADIUS = 0.02;
  // A hand rests on a parallel bar when its centre is within this many
  // metres of the bar's line, across the bar.
  const BAR_SUPPORT_HALF_WIDTH = 0.05;
  // Rings: radius of the drawn ring; the hand holds its lowest point.
  const RING_RADIUS = 0.09;
  // Held weights (metres). Drawn thicknesses are a little over life size,
  // so a bar reads as a solid tube next to the figure's thick limbs.
  const BARBELL_SLEEVE_M = 0.72;     // the inner face of a plate, from the bar centre
  const BARBELL_BAR_M = 0.045;       // drawn thickness of a barbell
  const PVC_BAR_M = 0.035;
  const BARBELL_PLATE_M = 0.065;     // thickness of a plate on a barbell
  // The bar lies across the fingers, a little beyond the hand joint along
  // the forearm, so the drawn fist closes round it instead of poking past.
  const BAR_IN_HAND_M = 0.03;
  const DUMBBELL_HALF_M = 0.17;      // half the length of a dumbbell
  const DUMBBELL_HEAD_M = 0.075;     // length of each head
  const DUMBBELL_HEAD_RADIUS_M = 0.06;
  const DUMBBELL_HANDLE_M = 0.025;   // drawn thickness of the handle
  const KETTLEBELL_RADIUS = 0.1;
  const KETTLEBELL_REACH_M = 0.15;   // handle to the centre of the bell
  // The handle arch: half as wide as this (wider than a fist), reaching this
  // far past the hand, and this thick.
  const KETTLEBELL_HANDLE_HALF_M = 0.095;
  const KETTLEBELL_HANDLE_PAST_M = 0.045;
  const KETTLEBELL_HANDLE_M = 0.03;
  const HELD_PLATE_M = 0.05;         // thickness of a plate held in the hands
  const BAND_M = 0.02;               // drawn thickness of a band
  // A kettlebell rolls over the hand as the forearm turns up through these
  // heights of its direction (0 level, 1 straight up); held in one hand it
  // then rests this much down and this much outside the hand. Held in both
  // hands it stays in line with the arms once the hands are this far over
  // the shoulders.
  const KETTLEBELL_TURN = [0, 0.75];
  const KETTLEBELL_REST_DOWN = 0.75;
  const KETTLEBELL_REST_OUT = 0.65;
  const KETTLEBELL_OVERHEAD_M = 0.25;
  // A plate or ball held against the body is pushed out of the torso and
  // the head in steps, at most this far in all.
  const CLEAR_BODY_MAX_M = 0.3;
  // The torso as player/figure.js draws it: half its width at the hips and
  // at the shoulders, half its depth, and how far it reaches below the hips
  // and above the chest (metres).
  const TORSO_HALF_WIDTH_M = [0.145, 0.18];
  const TORSO_HALF_DEPTH_M = 0.1;
  const TORSO_BELOW_HIPS_M = 0.055;
  const TORSO_ABOVE_CHEST_M = 0.085;
  // Drawn size of static props that are not blocks (metres).
  const WALL_HALF_WIDTH_M = 0.9;
  const WALL_HEIGHT_M = 2.4;
  const STRAP_LENGTH_M = 1.2;
  const POST_OVERHANG_M = 0.12;
  // Drawn thickness of fixed bars, their posts, rings and ring straps: thick
  // enough to read as solid next to the figure's limbs.
  const FIXED_BAR_M = 0.045;
  const FIXED_POST_M = 0.04;
  const RING_M = 0.032;
  const STRAP_M = 0.022;

  const propSpec = (prop) => Object.assign({}, PROP_DEFAULTS[prop.type], prop);
  const isStaticProp = (prop) => STATIC_TYPES.has(prop.type);

  // A contact entry: "ankle_l" (the floor) or "ankle_l@box".
  function parseContact(contact) {
    const at = contact.indexOf("@");
    return at < 0 ? { joint: contact, prop: null } : { joint: contact.slice(0, at), prop: contact.slice(at + 1) };
  }

  /*
   * The supports of a list of props, or null when there is no static prop
   * (then everything works exactly as without props):
   *   surfaces: [{ id, x0, x1, z0, z1, top }], tops the figure can rest on;
   *   grips: { id: { points } or { segment } }, where hands hang;
   *   walls: { id: { x, sign } }, the plane x and the side the room is on.
   */
  function buildWorld(props) {
    const statics = (props || []).filter(isStaticProp).map(propSpec);
    if (!statics.length) return null;
    const world = { surfaces: [], grips: {}, walls: {}, props: {} };
    for (const p of statics) {
      world.props[p.id] = p;
      if (BLOCK_TYPES.has(p.type)) {
        const [lx, h, lz] = p.size;
        world.surfaces.push({ id: p.id, x0: p.at[0] - lx / 2, x1: p.at[0] + lx / 2, z0: p.at[1] - lz / 2, z1: p.at[1] + lz / 2, top: h });
      } else if (p.type === "parallel_bars") {
        for (const s of [-1, 1]) {
          const z = p.at[2] + (s * p.spread) / 2;
          world.surfaces.push({
            id: p.id, x0: p.at[0] - p.length / 2, x1: p.at[0] + p.length / 2,
            z0: z - BAR_SUPPORT_HALF_WIDTH, z1: z + BAR_SUPPORT_HALF_WIDTH, top: p.at[1] + BAR_RADIUS,
          });
        }
      } else if (p.type === "bar") {
        world.grips[p.id] = { segment: [[p.at[0], p.at[1], p.at[2] - p.length / 2], [p.at[0], p.at[1], p.at[2] + p.length / 2]] };
      } else if (p.type === "rings") {
        world.grips[p.id] = { points: [-1, 1].map((s) => [p.at[0], p.at[1], p.at[2] + (s * p.spread) / 2]) };
      } else if (p.type === "wall") {
        world.walls[p.id] = { x: p.x, sign: p.faces === "-x" ? -1 : 1 };
      }
    }
    return world;
  }

  // Height of the highest surface at (x, z): the floor (0) or a block top.
  function supportHeight(world, x, z) {
    let h = 0;
    for (const s of world.surfaces) if (x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1 && s.top > h) h = s.top;
    return h;
  }

  // The point of a grip (bar or rings) nearest to p.
  function gripPoint(grip, p) {
    if (grip.points) {
      return grip.points.reduce((best, q) => (length(sub(q, p)) < length(sub(best, p)) ? q : best));
    }
    const [a, b] = grip.segment;
    const ab = sub(b, a);
    return add(a, scale(ab, clamp(dot(sub(p, a), ab) / dot(ab, ab), 0, 1)));
  }

  // The contacts of a keyframe that hang a joint from a bar or rings.
  function hangingContacts(contacts, world) {
    if (!world) return [];
    return contacts.map(parseContact).filter((c) => c.prop && world.grips[c.prop]);
  }

  // Move the pose vertically so that its hanging joints are, on average, at
  // the height of their grips.
  function hangOn(pose, hangs, world) {
    let dy = 0;
    for (const h of hangs) dy += gripPoint(world.grips[h.prop], pose[h.joint])[1] - pose[h.joint][1];
    dy /= hangs.length;
    const out = {};
    for (const joint of JOINTS) out[joint] = [pose[joint][0], pose[joint][1] + dy, pose[joint][2]];
    return out;
  }

  /*
   * A keyframe's pose as the engine shows it: bones at their fixed length,
   * then hung from its grips, or rested on the floor and block tops (`lift`
   * metres above them for the airborne part of a jump). Without a world it
   * is normalizePose.
   */
  function placePose(raw, lift = 0, world = null, contacts = []) {
    if (!world) return normalizePose(raw, lift);
    const pose = correctBones(raw);
    const hangs = hangingContacts(contacts, world);
    return hangs.length ? hangOn(pose, hangs, world) : ground(pose, lift, world);
  }

  // Put a (changed) pose of a keyframe back on its supports.
  function settle(pose, key, world) {
    return world && key.hangs.length ? hangOn(pose, key.hangs, world) : ground(pose, key.lift, world);
  }

  // A limb end that rests on a surface, or a hand that holds a grip.
  function restsOn(world, pose, end) {
    if (clearanceOf(pose, end, world) < PIN_TOUCH_M) return true;
    return Object.values(world.grips).some((g) => length(sub(gripPoint(g, pose[end]), pose[end])) < PIN_TOUCH_M);
  }

  // A world turned by a heading of a multiple of 180 degrees (the only
  // headings the timeline uses), or null for any other heading.
  function rotateWorld(world, degrees) {
    if (!world) return null;
    const turns = ((Math.round(degrees / 180) % 2) + 2) % 2;
    if (Math.abs(degrees / 180 - Math.round(degrees / 180)) > 1e-9) return null;
    if (!turns) return world;
    const flip = (q) => [-q[0], q[1], -q[2]];
    const grips = {};
    for (const [id, g] of Object.entries(world.grips)) {
      grips[id] = g.points ? { points: g.points.map(flip) } : { segment: g.segment.map(flip) };
    }
    const walls = {};
    for (const [id, w] of Object.entries(world.walls)) walls[id] = { x: -w.x, sign: -w.sign };
    return {
      surfaces: world.surfaces.map((s) => ({ id: s.id, x0: -s.x1, x1: -s.x0, z0: -s.z1, z1: -s.z0, top: s.top })),
      grips, walls, props: world.props,
    };
  }

  // The props mirrored for the other side: z negated, left and right swapped.
  function mirrorProps(props) {
    const hand = { left: "right", right: "left", both: "both" };
    const anchor = (a) => (typeof a === "string" ? MIRROR_JOINT[a] : [a[0], a[1], -a[2]]);
    return (props || []).map((prop) => {
      const out = Object.assign({}, prop);
      if (prop.hand) out.hand = hand[prop.hand];
      if (prop.at) out.at = prop.at.length === 2 ? [prop.at[0], -prop.at[1]] : [prop.at[0], prop.at[1], -prop.at[2]];
      if (prop.from) out.from = anchor(prop.from);
      if (prop.to) out.to = anchor(prop.to);
      return out;
    });
  }

  function mirrorPose(pose) {
    const out = {};
    for (const joint of JOINTS) {
      const p = pose[joint];
      out[MIRROR_JOINT[joint]] = [p[0], p[1], -p[2]];
    }
    return out;
  }

  // Turn the pose around the vertical axis through the origin, by degrees.
  function rotatePose(pose, degrees) {
    if (!degrees) return pose;
    const a = (degrees * Math.PI) / 180;
    const c = Math.cos(a), s = Math.sin(a);
    const out = {};
    for (const joint of JOINTS) {
      const [x, y, z] = pose[joint];
      out[joint] = [x * c + z * s, y, -x * s + z * c];
    }
    return out;
  }

  // The direction the front of the torso faces.
  function bodyForward(pose) {
    const spine = sub(pose.chest, pose.pelvis);
    const right = sub(pose.hip_r, pose.hip_l);
    return normalize(cross(spine, right)) || [1, 0, 0];
  }

  // Blend two bone-correct poses. The pelvis moves in a straight line and
  // every bone turns on the shortest arc, so limbs keep their length and
  // swing naturally instead of shrinking through the joint, as they would
  // if joint positions were blended directly. The result is not grounded;
  // use blendOnFloor for poses that rest on the floor.
  function blendPoses(a, b, w) {
    if (w <= 0) return copyPose(a);
    if (w >= 1) return copyPose(b);
    const hint = normalize(add(bodyForward(a), bodyForward(b))) || bodyForward(a);
    const out = { [ROOT_JOINT]: lerpVec(a[ROOT_JOINT], b[ROOT_JOINT], w) };
    for (const [joint, parent, len] of BONES) {
      const da = normalize(sub(a[joint], a[parent])) || [0, -1, 0];
      const db = normalize(sub(b[joint], b[parent])) || [0, -1, 0];
      const swing = Math.abs(dot(da, hint)) > 0.9 ? [0, -1, 0] : hint;
      out[joint] = add(out[parent], scale(slerpDirection(da, db, w, swing), len));
    }
    return out;
  }

  // Limb chains [root, middle, end] whose end can be pinned to the floor.
  const PIN_CHAINS = {
    hand_l: ["shoulder_l", "elbow_l", "hand_l"],
    hand_r: ["shoulder_r", "elbow_r", "hand_r"],
    ankle_l: ["hip_l", "knee_l", "ankle_l"],
    ankle_r: ["hip_r", "knee_r", "ankle_r"],
  };
  const TOE_ANKLE = { toe_l: "ankle_l", toe_r: "ankle_r" };
  const BONE_LENGTH = Object.fromEntries(BONES.map(([joint, , len]) => [joint, len]));
  // The bike rider for this skeleton (null when player/ride.js is missing).
  const RIDER = Ride ? Ride.createRider(BONE_LENGTH) : null;

  /*
   * Blend two grounded poses and keep planted hands and feet on the floor.
   * Turning every bone on its own arc moves a hand that is on the mat in
   * both poses through the air in between (a vinyasa from upward dog to
   * downward dog lifts the hands). So a hand, ankle or toe that touches the
   * floor in both poses, and slides less than PIN_MAX_SLIDE_M between them,
   * is put back on the straight path between its two positions by bending
   * its limb (shoulder-elbow-hand or hip-knee-ankle).
   */
  function blendOnFloor(a, b, w, lift = 0, world = null) {
    if (world) return blendInWorld(a, b, w, world);
    if (w <= 0 || w >= 1) return ground(w <= 0 ? a : b, lift);
    const planted = LIMB_ENDS.filter((end) => touchesFloor(a, end) && touchesFloor(b, end)
      && Math.hypot(a[end][0] - b[end][0], a[end][2] - b[end][2]) <= PIN_MAX_SLIDE_M);
    const out = blendPoses(a, b, w);
    // Rest the pose on its planted hands and feet. Resting it on its lowest
    // point instead would lift the whole body whenever a swinging foot
    // dips below the floor (the knee drive of a mountain climber).
    shiftUp(out, lift - lowestClearance(out, planted.length ? planted : JOINTS));
    for (const end of planted) placeLimbEnd(out, end, lerpVec(a[end], b[end], w));
    // A swinging hand or foot that would go through the floor bends up to it.
    for (const end of LIMB_ENDS) {
      const below = CONTACT_RADIUS[end] - out[end][1];
      if (below > 0) placeLimbEnd(out, end, add(out[end], [0, below, 0]));
    }
    // Only when the trunk itself would go through the floor does the whole
    // body lift.
    const clearance = floorClearance(out);
    if (clearance < lift) shiftUp(out, lift - clearance);
    return out;
  }

  /*
   * The same blend among static props. The two poses are already placed
   * (placePose), so the body keeps the height of the straight path between
   * them: resting the blend on its lowest point would drop a jump onto the
   * floor in front of a box, or a hanging body onto the floor. Hands and
   * feet that rest on a surface or hold a grip in both poses stay on their
   * straight path, as on the floor; the lowest of them sets the height of
   * the body. A limb end, or the body, that would go into a surface is
   * lifted onto it.
   */
  function blendInWorld(a, b, w, world) {
    if (w <= 0 || w >= 1) return copyPose(w <= 0 ? a : b);
    const planted = LIMB_ENDS.filter((end) => restsOn(world, a, end) && restsOn(world, b, end)
      && Math.hypot(a[end][0] - b[end][0], a[end][2] - b[end][2]) <= PIN_MAX_SLIDE_M);
    const out = blendPoses(a, b, w);
    const targets = planted.map((end) => lerpVec(a[end], b[end], w));
    if (planted.length) shiftUp(out, Math.max(...planted.map((end, i) => targets[i][1] - out[end][1])));
    planted.forEach((end, i) => placeLimbEnd(out, end, targets[i]));
    for (const end of LIMB_ENDS) {
      if (planted.includes(end)) continue;
      const below = -clearanceOf(out, end, world);
      if (below > 0) placeLimbEnd(out, end, add(out[end], [0, below, 0]));
    }
    const clearance = floorClearance(out, world);
    if (clearance < 0) shiftUp(out, -clearance);
    return out;
  }

  const LIMB_ENDS = ["hand_l", "hand_r", "ankle_l", "ankle_r", "toe_l", "toe_r"];

  function touchesFloor(pose, joint) {
    return pose[joint][1] - CONTACT_RADIUS[joint] < PIN_TOUCH_M;
  }

  function lowestClearance(pose, joints) {
    return Math.min(...joints.map((joint) => pose[joint][1] - CONTACT_RADIUS[joint]));
  }

  function shiftUp(pose, dy) {
    for (const joint of JOINTS) pose[joint][1] += dy;
  }

  // Move a hand, ankle or toe to a target by bending its limb. A toe moves
  // with its ankle, keeping the foot's direction.
  function placeLimbEnd(pose, end, target) {
    const ankle = TOE_ANKLE[end];
    if (ankle) {
      const foot = sub(pose[end], pose[ankle]);
      moveLimbEnd(pose, PIN_CHAINS[ankle], sub(target, foot));
      pose[end] = add(pose[ankle], foot);
      return;
    }
    const toe = Object.keys(TOE_ANKLE).find((t) => TOE_ANKLE[t] === end);
    const foot = toe ? sub(pose[toe], pose[end]) : null;
    moveLimbEnd(pose, PIN_CHAINS[end], target);
    if (toe) pose[toe] = add(pose[end], foot);
  }

  // Two-bone solve: move the end of a limb to the target (or as close as the
  // limb reaches), keeping the bend in the plane it already bends in.
  function moveLimbEnd(pose, [root, middle, end], target) {
    const l1 = BONE_LENGTH[middle], l2 = BONE_LENGTH[end];
    const toTarget = sub(target, pose[root]);
    const u = normalize(toTarget);
    if (!u) return;
    const dist = clamp(length(toTarget), Math.abs(l1 - l2) + 1e-4, l1 + l2 - 1e-4);
    const bend = sub(pose[middle], pose[root]);
    const pole = normalize(sub(bend, scale(u, dot(bend, u)))) || perpendicularToward(u, bodyForward(pose));
    const along = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
    const out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
    pose[middle] = add(add(pose[root], scale(u, along)), scale(pole, out));
    pose[end] = add(pose[middle], scale(normalize(sub(target, pose[middle])) || u, l2));
  }

  // Average distance in metres that the joints move between two poses.
  function meanJointDistance(a, b) {
    let total = 0;
    for (const joint of JOINTS) total += length(sub(a[joint], b[joint]));
    return total / JOINTS.length;
  }

  // The shoulders and head rise and fall a little with the breath.
  function breathe(pose, seconds) {
    const up = normalize(sub(pose.chest, pose.pelvis)) || [0, 1, 0];
    const rise = scale(up, BREATH_DEPTH_M * Math.sin((2 * Math.PI * seconds) / BREATH_PERIOD_S));
    const raw = copyPose(pose);
    for (const joint of ["shoulder_l", "shoulder_r", "head"]) raw[joint] = add(raw[joint], rise);
    return correctBones(raw);
  }

  // --- Easing --------------------------------------------------------------

  const EASINGS = {
    linear: (t) => t,
    ease_in: (t) => t * t,
    ease_out: (t) => 1 - (1 - t) * (1 - t),
    ease_in_out: (t) => 0.5 - 0.5 * Math.cos(Math.PI * t),
  };

  function ease(name, t) {
    return (EASINGS[name] || EASINGS[DEFAULT_EASE])(clamp(t, 0, 1));
  }

  // --- Keyframes and clips -------------------------------------------------

  // A keyframe's pose before correction: its base pose, then the absolute
  // joint positions in `joints`, then the offsets in `shift`.
  function resolveKeyframe(keyframe, basePoses) {
    const base = basePoses[keyframe.base];
    if (!base) throw new Error(`unknown base pose "${keyframe.base}"`);
    const raw = copyPose(base.joints);
    for (const [joint, p] of Object.entries(keyframe.joints || {})) raw[joint] = p.slice();
    for (const [joint, d] of Object.entries(keyframe.shift || {})) raw[joint] = add(raw[joint], d);
    return raw;
  }

  // The joints that should touch the floor in a keyframe: its own list, or
  // the base pose's list without the joints that the keyframe moves.
  function keyframeContacts(keyframe, basePoses) {
    if (keyframe.contacts) return keyframe.contacts;
    const moved = new Set(Object.keys(keyframe.joints || {}).concat(Object.keys(keyframe.shift || {})));
    return (basePoses[keyframe.base].contacts || []).filter((joint) => !moved.has(joint));
  }

  // A base pose, bone-corrected and resting on the floor.
  function basePose(name, basePoses) {
    return normalizePose(basePoses[name].joints);
  }

  // How a clip plays for a step mode. A held step of a rep move stays at the
  // move's hold keyframe; a pulse step makes small fast moves around it.
  function choosePlayback(loop, mode) {
    if (loop === "hold" || mode === "hold") return "hold";
    if (mode === "pulse") return "pulse";
    return loop === "once" ? "once" : "loop";
  }

  // The keyframe to stay at for a held step, when the file does not say:
  // the first for a hold, the last for a move played once, otherwise the one
  // farthest from the first keyframe (the end of the range of motion).
  function defaultHoldKey(keys, loop) {
    if (loop === "hold") return 0;
    if (loop === "once") return keys.length - 1;
    let best = 0;
    keys.forEach((key, i) => {
      if (meanJointDistance(key.pose, keys[0].pose) > meanJointDistance(keys[best].pose, keys[0].pose)) best = i;
    });
    return best;
  }

  // The pose at cycle position s (0..1) along the keyframes. A cycle wraps
  // from the last keyframe back to the first; other loops stop at the last.
  function samplePath(keys, loop, s, world = null) {
    const wraps = loop === "cycle";
    let i = 0;
    while (i + 1 < keys.length && keys[i + 1].t <= s) i += 1;
    const from = keys[i];
    const isLast = i === keys.length - 1;
    if (isLast && !wraps) return settle(from.pose, from, world);
    const to = isLast ? keys[0] : keys[i + 1];
    const toT = isLast ? 1 : to.t;
    const w = ease(to.ease, (s - from.t) / (toT - from.t));
    return blendOnFloor(from.pose, to.pose, w, lerp(from.lift, to.lift, w), world);
  }

  /*
   * A clip plays one motion for one step. `poseAt(seconds)` gives the
   * grounded pose that many seconds after the clip starts.
   *   mode: the step mode (reps, pulse, hold, flow); decides the playback.
   *   side: the step side (both, alternating, side_a, side_b, left, right).
   *   durationS: the step length, used to split an alternating hold in two.
   *
   * What a step shows depends on the file's `sides` and the step side:
   *
   *   file sides  | side_a, left | side_b, right   | alternating, both
   *   none        | as written   | as written      | as written
   *   one (left)  | as written   | mirror image    | left, right, left ... with a
   *               |              |                 | blend where the sides change
   *   both (L, R) | left half    | left half,      | as written
   *               |              | mirror image    |
   *
   * The mirror image of the left half is used for side_b (not the file's
   * right half) so that both sides of a step are exact mirror images.
   */
  function createClip(motion, basePoses, { mode = "reps", side = "both", durationS = null, ride = null, track = null, startS = 0 } = {}) {
    if (motion.generator) return generatedClip(motion, { ride, track, startS });
    const content = motion.sides || "none";
    const wantsBothSides = side === "alternating" || side === "both";
    const mirrored = content !== "none" && MIRRORED_SIDES.has(side);
    const view = content === "both" && !wantsBothSides ? leftHalf(motion) : motion;
    let clip;
    if (content === "none" || (content === "both" && wantsBothSides)) clip = sideClip(view, basePoses, mode, false);
    else if (wantsBothSides) clip = alternatingClip(view, basePoses, mode, durationS);
    else clip = sideClip(view, basePoses, mode, mirrored);
    if (!clip.propsAt) {
      const props = mirrored ? mirrorProps(motion.props) : motion.props || [];
      clip.propsAt = () => props;
    }
    const worlds = new Map();
    const worldOf = (props) => {
      if (!worlds.has(props)) worlds.set(props, buildWorld(props));
      return worlds.get(props);
    };
    return Object.assign(clip, {
      content,
      mirrored,
      // The props at a time of the clip (mirrored on the right side), the
      // world they make (null without static props), and what to draw for
      // them with the pose turned by `heading` degrees.
      hasProps: Boolean(motion.props && motion.props.length),
      worldAt: (seconds) => worldOf(clip.propsAt(seconds)),
      sceneAt: (seconds, heading = 0) => {
        const scene = propScene(clip.propsAt(seconds), heading);
        const handoff = clip.handoffAt ? clip.handoffAt(seconds) : null;
        return scene && handoff !== null ? Object.assign(scene, { handoff }) : scene;
      },
      alternates: content !== "none" && wantsBothSides,
      limb: content === "none" ? null : workingLimb(view, basePoses),
      camera: motion.camera || DEFAULT_CAMERA,
      sideSwitchVia: motion.side_switch_via || null,
    });
  }

  /*
   * A clip computed by a generator instead of keyframes. The only generator
   * is "ride": a rider on a stationary bike (player/ride.js), for bike-erg
   * and bike. `ride` is the step's ride object (null: DEFAULT_RIDE). In a
   * workout the timeline passes `track` (the ride track the step belongs to,
   * shared by consecutive ride steps) and `startS` (the workout time at which
   * this clip starts), so poseAt(seconds) reads the track at startS +
   * seconds and the crank turns on across steps.
   *
   * The world of a ride has no surfaces: the pose already sits on the bike,
   * and a blend into or out of it keeps the straight path between the poses
   * instead of resting the body on the floor.
   */
  const RIDE_WORLD = { surfaces: [], grips: {}, walls: {}, props: {} };

  function generatedClip(motion, { ride = null, track = null, startS = 0 } = {}) {
    if (motion.generator !== "ride") throw new Error(`unknown motion generator "${motion.generator}"`);
    if (!RIDER) throw new Error("the ride generator needs player/ride.js, loaded before player/motion.js");
    const own = track || Ride.singleTrack(ride);
    // Not clamped at 0: a track is defined before a step starts too, so a
    // gap between two ride steps keeps pedalling.
    const stateAt = (seconds) => own.stateAt(startS + seconds);
    const bike = (state) => [{ id: "bike", type: "stationary_bike", crank: state.crank }];
    const turnS = 60 / Ride.targetRpm(ride);
    const poseAt = (seconds) => RIDER.pose(stateAt(seconds));
    const propsAt = (seconds) => bike(stateAt(seconds));
    return {
      playback: "loop",
      generator: motion.generator,
      ride: true,
      track: own,
      startS,
      stateAt,
      firstPose: poseAt(0),
      world: RIDE_WORLD,
      repS: turnS,
      spanS: turnS,
      keyTimes: [],
      poseAt,
      propsAt,
      content: "none",
      mirrored: false,
      hasProps: true,
      worldAt: () => RIDE_WORLD,
      sceneAt: (seconds, heading = 0) => propScene(propsAt(seconds), heading),
      alternates: false,
      limb: null,
      camera: motion.camera || DEFAULT_CAMERA,
      sideSwitchVia: null,
    };
  }

  // The left-side half of a file with sides "both" (keyframes before
  // t = 0.5), as a one-sided motion of half the cycle time.
  function leftHalf(motion) {
    const keyframes = motion.keyframes.filter((k) => k.t < 0.5).map((k) => Object.assign({}, k, { t: k.t * 2 }));
    const inRange = (i) => (i !== undefined && i < keyframes.length ? i : undefined);
    const pulse = motion.pulse && Object.assign({}, motion.pulse, {
      at_key: inRange(motion.pulse.at_key), toward_key: inRange(motion.pulse.toward_key),
    });
    return Object.assign({}, motion, {
      keyframes,
      loop: keyframes.length > 1 ? motion.loop : "hold",
      cycle_s: motion.cycle_s / 2,
      hold_key: inRange(motion.hold_key),
      pulse,
    });
  }

  // Which limb a one-sided motion is about ("leg" or "arm"). As in the
  // left-side convention ("the left leg leads; the left arm when no leg
  // works"), it is the leg unless the legs stay symmetric in every keyframe.
  function workingLimb(motion, basePoses) {
    const legs = ["knee_l", "ankle_l", "toe_l"];
    const legsDiffer = motion.keyframes.some((keyframe) => {
      const pose = normalizePose(resolveKeyframe(keyframe, basePoses));
      const mirror = mirrorPose(pose);
      return legs.some((j) => length(sub(pose[j], mirror[j])) > LIMB_ASYMMETRY_M);
    });
    return legsDiffer ? "leg" : "arm";
  }

  /*
   * One side of a motion: { playback, repS, spanS, keyTimes, poseAt }.
   * repS is the time of one repetition; spanS and keyTimes describe one
   * pass for a preview sheet (the forward half for pingpong).
   */
  function sideClip(motion, basePoses, mode, mirrored) {
    // Keyframes are placed among the props as written, then mirrored; the
    // blends between them use the mirrored props.
    const writtenWorld = buildWorld(motion.props);
    const world = mirrored && writtenWorld ? buildWorld(mirrorProps(motion.props)) : writtenWorld;
    const keys = motion.keyframes.map((keyframe) => {
      const lift = keyframe.airborne || 0;
      const contacts = writtenWorld ? keyframeContacts(keyframe, basePoses) : [];
      const pose = placePose(resolveKeyframe(keyframe, basePoses), lift, writtenWorld, contacts);
      const hangs = hangingContacts(contacts, writtenWorld);
      return {
        t: keyframe.t,
        pose: mirrored ? mirrorPose(pose) : pose,
        lift,
        hangs: mirrored ? hangs.map((h) => ({ joint: MIRROR_JOINT[h.joint], prop: h.prop })) : hangs,
        ease: keyframe.ease || DEFAULT_EASE,
      };
    });
    const playback = choosePlayback(motion.loop, mode);
    const holdIndex = motion.hold_key !== undefined ? motion.hold_key : defaultHoldKey(keys, motion.loop);
    const held = keys[holdIndex];
    const pulse = motion.pulse || {};
    const pulseIndex = pulse.at_key !== undefined ? pulse.at_key : holdIndex;
    const pulseAt = keys[pulseIndex];
    const pulseToward = keys[pulse.toward_key !== undefined ? pulse.toward_key : pulseIndex === 0 ? 1 : 0] || pulseAt;
    const pulseAmplitude = pulse.amplitude !== undefined ? pulse.amplitude : PULSE_AMPLITUDE;
    const pulseCycle = pulse.cycle_s || PULSE_CYCLE_S;
    const cycle = motion.cycle_s;

    function poseAt(seconds) {
      const t = Math.max(0, seconds);
      switch (playback) {
        case "hold":
          return settle(breathe(held.pose, t), held, world);
        case "pulse": {
          const w = pulseAmplitude * 0.5 * (1 - Math.cos((2 * Math.PI * t) / pulseCycle));
          return blendOnFloor(pulseAt.pose, pulseToward.pose, w, pulseAt.lift, world);
        }
        case "once":
          if (t >= cycle) return settle(breathe(keys[keys.length - 1].pose, t - cycle), keys[keys.length - 1], world);
          return samplePath(keys, motion.loop, t / cycle, world);
        default: {
          const u = (t / cycle) % 1;
          const s = motion.loop === "pingpong" ? (u < 0.5 ? u * 2 : 2 - u * 2) : u;
          return samplePath(keys, motion.loop, s, world);
        }
      }
    }

    const keyed = playback === "loop" || playback === "once";
    const span = { hold: BREATH_PERIOD_S, pulse: pulseCycle }[playback]
      || (motion.loop === "pingpong" ? cycle / 2 : cycle);
    return {
      playback,
      firstPose: settle(keys[0].pose, keys[0], world),
      world,
      repS: { hold: BREATH_PERIOD_S, pulse: pulseCycle }[playback] || cycle,
      spanS: span,
      keyTimes: keyed ? keys.map((k) => k.t * span) : [],
      poseAt,
    };
  }

  /*
   * A one-sided motion played on both sides: left, change, right, change,
   * and so on. A held or pulsed step does its first half on the left and
   * its second half on the right; a move played once does the left, then
   * the right, then holds.
   *
   * A change goes back through the move's first keyframe on the old side,
   * then to the first keyframe on the new side, then on: a bird dog returns
   * to all fours before it reaches with the other arm. Blending directly
   * from one side's extended pose to the other's leaves nothing supporting
   * the body halfway, and it sinks to the mat. Waypoints that are the same
   * pose are skipped, so a rep that starts from a symmetric pose (a plank)
   * changes sides with no extra time.
   */
  // The shortest time a weight takes to pass from one hand to the other.
  const HANDOFF_MIN_S = 0.5;
  // Share of the travel at each end over which a travelling weight moves out
  // in front of the body and back to the hand.
  const HANDOFF_EASE = 0.3;

  function alternatingClip(motion, basePoses, mode, durationS) {
    const left = sideClip(motion, basePoses, mode, false);
    const right = sideClip(motion, basePoses, mode, true);
    const via = motion.side_switch_via ? basePose(motion.side_switch_via, basePoses) : null;
    // Among props, each leg of a change uses the props of the side it starts
    // on, and the last leg (into the new side's rep) those of the new side.
    const change = (from, fromSide, toSide, to) => {
      const points = [[from, fromSide.world], [fromSide.firstPose, fromSide.world]]
        .concat(via ? [[via, fromSide.world]] : [], [[toSide.firstPose, toSide.world], [to, toSide.world]])
        .filter(([pose], i, all) => i === 0 || meanJointDistance(pose, all[i - 1][0]) >= SAME_POSE_M);
      const worlds = points.slice(1).map(([, world], i) => (i === points.length - 2 ? toSide.world : points[i][1]));
      return points.length > 1 ? planTransition(points.map(([pose]) => pose), worlds) : null;
    };
    const playsOnce = left.playback !== "loop";
    // Time spent on one side before changing.
    const sideS = left.playback === "once" ? motion.cycle_s
      : playsOnce ? (durationS ? durationS / 2 : ALTERNATING_HOLD_S) : left.repS;
    const toRight = change(left.poseAt(sideS), left, right, right.poseAt(0));
    const toLeft = change(right.poseAt(sideS), right, left, left.poseAt(0));
    const toRightS = toRight ? toRight.seconds : 0, toLeftS = toLeft ? toLeft.seconds : 0;
    const periodS = 2 * sideS + toRightS + toLeftS;

    function poseAt(seconds) {
      let t = Math.max(0, seconds);
      if (!playsOnce) t %= periodS;
      if (t < sideS) return left.poseAt(t);
      t -= sideS;
      if (t < toRightS) return transitionPoseAt(toRight, t);
      t -= toRightS;
      if (playsOnce || t < sideS) return right.poseAt(t);
      return transitionPoseAt(toLeft, t - sideS);
    }

    const rightStart = sideS + toRightS;
    /*
     * The props change sides during each change. Fixed props (a box) change
     * when the change's last leg starts, which is when the pose starts to
     * rest on the new side's world. Held props change halfway, except a
     * move's only one-handed weight: it travels to the other hand (handoffAt,
     * read by propShapes) and belongs to the new side once it gets there. A
     * weight in each hand does not travel: the two are one object mirrored.
     * A band whose ends move to other points (tied to a post, or round a
     * foot) is left out while the change lasts: it is re-tied on the other
     * side, and would otherwise jump across the body.
     */
    const leftProps = motion.props || [], rightProps = mirrorProps(motion.props);
    const endsOf = (prop) => [prop.from, prop.to].map((a) => JSON.stringify(a)).sort().join();
    const movingBand = (prop, i) => prop.type === "band" && endsOf(prop) !== endsOf(rightProps[i]);
    const swapOf = (plan) => (plan ? plan.seconds - plan.legs[plan.legs.length - 1].seconds : 0);
    const swapRight = swapOf(toRight), swapLeft = swapOf(toLeft);
    const oneHanded = leftProps.filter((prop) => (prop.type === "dumbbell" || prop.type === "kettlebell") && prop.hand !== "both");
    const travels = oneHanded.length === 1;
    /*
     * The time the weight travels: the change, or the last HANDOFF_MIN_S
     * before the change ends when the change is shorter (a rep that starts
     * from a pose with both sides alike changes in no time at all). Only
     * changes that play: the change back to the left only in a loop, and it
     * ends exactly at the end of the period, so at time 0 the weight is in
     * the starting hand.
     */
    const windowOf = (endS, seconds) => [Math.max(0, endS - Math.max(seconds, HANDOFF_MIN_S)), endS];
    const handRight = travels ? windowOf(sideS + toRightS, toRightS) : null;
    const handLeft = travels && !playsOnce ? windowOf(periodS, toLeftS) : null;
    const into = (t, w) => (w && t >= w[0] && t < w[1] ? smoothstep(w[0], w[1], t) : null);
    // One list per mix of sides, made once, so the worlds built from them are too.
    const mixes = new Map();
    const mix = (fixedRight, heldRight, changing) => {
      const key = `${fixedRight}${heldRight}${changing}`;
      if (!mixes.has(key)) {
        mixes.set(key, leftProps.map((prop, i) => {
          if (changing && movingBand(prop, i)) return null;
          return (isStaticProp(prop) ? fixedRight : heldRight) ? rightProps[i] : prop;
        }).filter(Boolean));
      }
      return mixes.get(key);
    };
    function propsAt(seconds) {
      let t = Math.max(0, seconds);
      if (!playsOnce) t %= periodS;
      // The travelling weight belongs to the side it set out from.
      if (into(t, handRight) !== null) return mix(t >= sideS + swapRight, false, t >= sideS);
      if (into(t, handLeft) !== null) return mix(t < 2 * sideS + toRightS + swapLeft, true, t >= 2 * sideS + toRightS);
      if (t < sideS) return leftProps;
      if (t < sideS + toRightS) return mix(t - sideS >= swapRight, travels || t - sideS >= toRightS / 2, true);
      if (playsOnce || t < 2 * sideS + toRightS) return rightProps;
      const u = t - 2 * sideS - toRightS;
      return mix(u < swapLeft, !travels && u < toLeftS / 2, true);
    }
    // How far the move's only one-handed weight has travelled to the other
    // hand: 0 to 1 while it travels, null otherwise.
    function handoffAt(seconds) {
      let t = Math.max(0, seconds);
      if (!playsOnce) t %= periodS;
      const right = into(t, handRight);
      return right !== null ? right : into(t, handLeft);
    }
    return {
      playback: left.playback,
      propsAt,
      handoffAt,
      repS: left.repS,
      spanS: playsOnce ? 2 * sideS + toRightS : periodS,
      keyTimes: left.keyTimes.concat(right.keyTimes.map((t) => t + rightStart)),
      poseAt,
    };
  }

  // --- Transitions between moves -------------------------------------------

  /*
   * The legs and length of a blend through a list of poses: the last pose
   * of one move, optionally a pose to pass through, and the first pose of
   * the next move. Passing through a pose is needed when a direct blend
   * turns the body over by 180 degrees (the two sides of a side plank):
   * such a blend has no clear path and collapses.
   */
  // `worlds` (optional): the props world of each leg (buildWorld).
  function planTransition(waypoints, worlds = null) {
    const legs = [];
    let total = 0;
    for (let i = 0; i + 1 < waypoints.length; i += 1) {
      const d = meanJointDistance(waypoints[i], waypoints[i + 1]);
      const seconds = clamp(TRANSITION_BASE_S + TRANSITION_S_PER_M * d, TRANSITION_MIN_S, TRANSITION_MAX_S);
      legs.push({ from: waypoints[i], to: waypoints[i + 1], seconds, world: worlds ? worlds[i] : null });
      total += seconds;
    }
    return { legs, seconds: total };
  }

  // The pose `seconds` into a planned transition.
  function transitionPoseAt(plan, seconds) {
    let t = clamp(seconds, 0, plan.seconds);
    for (const leg of plan.legs) {
      if (t <= leg.seconds) return blendOnFloor(leg.from, leg.to, ease(DEFAULT_EASE, t / leg.seconds), 0, leg.world);
      t -= leg.seconds;
    }
    const last = plan.legs[plan.legs.length - 1];
    return last.world ? copyPose(last.to) : ground(last.to);
  }

  // --- Workout timeline ----------------------------------------------------

  /*
   * Everything the player needs to show a workout at any time t (seconds
   * from the start of the first step). For each step: its clip (null when
   * the move has no motion file), the transition into it, and the heading.
   *
   * The transition into a step starts when the previous step ends. When the
   * body position changes, the workout has a gap before the next step, and
   * the transition plays in it. Otherwise it plays at the start of the step,
   * and the step's own clip starts when the transition is over.
   *
   * Heading: each step's poses may be turned 180 degrees around the
   * vertical axis when the head would otherwise swap ends of the mat. Lying on the back (head toward -x) into a plank (head toward +x)
   * then rolls over instead of spinning the whole body around. The camera
   * turns with the heading, so the move still appears as authored.
   */
  function createTimeline(workout, motions, basePoses) {
    const entries = [];
    let previous = null;
    workout.steps.forEach((step, index) => {
      const motion = motions[step.exercise_id];
      const durationS = step.end_s - step.start_s;
      const ride = step.ride || null;
      let clip = motion ? createClip(motion, basePoses, { mode: step.mode, side: step.side, durationS, ride }) : null;
      const transitionStart = previous ? previous.step.end_s : step.start_s;
      const entry = { step, index, clip, heading: 0, transition: null, transitionStart, clipStart: step.start_s };
      // Consecutive ride steps share one ride track and have no transition:
      // the crank turns on, and the cadence and the posture ramp
      // (player/ride.js).
      const rideGoesOn = Boolean(clip && clip.ride && previous && previous.clip && previous.clip.ride);
      if (clip && previous && previous.clip && !rideGoesOn) {
        const fromPose = previous.endPose;
        const first = clip.poseAt(0);
        // A rider leaning over the bars is not lying down: getting on or off
        // keeps the heading (the figure passes through standing).
        const rideChange = Boolean(clip.ride || previous.clip.ride);
        entry.heading = rideChange ? previous.heading : closerHeading(fromPose, first, previous.heading);
        if (rideChange) {
          entry.transition = rideTransition(previous, clip, fromPose, rotatePose(first, entry.heading), entry.heading);
        } else {
          const waypoints = [fromPose];
          const switchesSide = previous.step.exercise_id === step.exercise_id && previous.step.side !== step.side;
          if (switchesSide && clip.sideSwitchVia) {
            waypoints.push(rotatePose(basePose(clip.sideSwitchVia, basePoses), entry.heading));
          }
          waypoints.push(rotatePose(first, entry.heading));
          entry.transition = planTransition(waypoints);
        }
        entry.clipStart = Math.max(step.start_s, transitionStart + entry.transition.seconds);
      }
      if (rideGoesOn) entry.heading = previous.heading;
      if (clip && clip.ride) {
        // The track starts when the clip starts, at crank angle 0, so the
        // first pose is the one the transition above blended into.
        const track = rideGoesOn ? previous.clip.track : Ride.createTrack();
        track.add(entry.clipStart, ride);
        clip = entry.clip = createClip(motion, basePoses, { ride, track, startS: entry.clipStart });
      }
      entry.endPose = clip ? rotatePose(clip.poseAt(step.end_s - entry.clipStart), entry.heading) : null;
      entry.yaw = clip ? cameraYaw(clip, step) + entry.heading : null;
      entries.push(entry);
      previous = entry;
    });

    // The entry shown at time t: the step whose transition or step time
    // contains t (gaps belong to the step after them).
    function entryAt(t) {
      let i = 0;
      while (i + 1 < entries.length && entries[i + 1].transitionStart <= t) i += 1;
      return entries[i];
    }

    // What to draw at time t: the step entry, the grounded pose (null when
    // the move has no motion file), the camera yaw in degrees and the props
    // to draw (a propScene, null without props). Transitions between moves
    // rest on the floor, so they show only the held props of the next move.
    function frameAt(t) {
      const entry = entryAt(t);
      if (!entry.clip) return { entry, pose: null, yaw: null, scene: null };
      if (entry.transition && t < entry.clipStart) {
        const into = t - entry.transitionStart;
        const before = entries[entry.index - 1];
        const w = ease(DEFAULT_EASE, into / entry.transition.seconds);
        return {
          entry,
          pose: transitionPoseAt(entry.transition, into),
          yaw: before.yaw + shortestAngle(before.yaw, entry.yaw) * w,
          scene: transitionScene(entry, into),
        };
      }
      const clipT = t - entry.clipStart;
      return {
        entry, pose: rotatePose(entry.clip.poseAt(clipT), entry.heading), yaw: entry.yaw,
        scene: entry.clip.sceneAt(clipT, entry.heading),
      };
    }

    // The first pose of a step, as the player shows it in "up next".
    function firstPose(index) {
      const entry = entries[index];
      return entry && entry.clip ? rotatePose(entry.clip.poseAt(0), entry.heading) : null;
    }

    // The props drawn with firstPose(index).
    function firstScene(index) {
      const entry = entries[index];
      return entry && entry.clip ? entry.clip.sceneAt(0, entry.heading) : null;
    }

    return { entries, totalS: workout.total_s, entryAt, frameAt, firstPose, firstScene };
  }

  /*
   * The transition into or out of a ride step. Getting on goes through a
   * standing pose beside the bike, then onto the saddle; getting off goes
   * the other way. The bike is drawn only on the legs between the bike and
   * that standing pose, so it never appears under a figure that is still
   * on the floor. Those legs blend in the ride's world (no surfaces), so
   * the body follows the straight path to the saddle instead of resting on
   * the floor. A leg between two (nearly) equal poses is left out.
   */
  function rideTransition(previous, clip, fromPose, toPose, heading) {
    const into = Boolean(clip.ride);
    const bikeHeading = into ? heading : previous.heading;
    const stand = ground(rotatePose(RIDER.standBeside(), bikeHeading));
    const legs = into
      ? [[fromPose, stand, null, false], [stand, toPose, RIDE_WORLD, true]]
      : [[fromPose, stand, RIDE_WORLD, true], [stand, toPose, null, false]];
    let kept = legs.filter(([a, b]) => meanJointDistance(a, b) >= SAME_POSE_M);
    if (!kept.length) kept = [into ? legs[1] : legs[0]];
    const plan = planTransition([kept[0][0]].concat(kept.map((leg) => leg[1])), kept.map((leg) => leg[2]));
    const crank = into ? clip.stateAt(0).crank : previous.clip.stateAt(previous.step.end_s - previous.clipStart).crank;
    plan.bikeLegs = kept.map((leg) => leg[3]);
    plan.bike = { id: "bike", type: "stationary_bike", crank, heading: bikeHeading };
    return plan;
  }

  // The props to draw `into` seconds into the transition of an entry: the
  // held props of the next move, and the bike on the legs of getting on or
  // off a bike.
  function transitionScene(entry, into) {
    const held = propScene(entry.clip.propsAt(0), entry.heading, true);
    const plan = entry.transition;
    if (!plan.bikeLegs) return held;
    let t = clamp(into, 0, plan.seconds);
    let leg = 0;
    while (leg + 1 < plan.legs.length && t > plan.legs[leg].seconds) { t -= plan.legs[leg].seconds; leg += 1; }
    if (!plan.bikeLegs[leg]) return held;
    return propScene([plan.bike].concat(held ? held.props : []), entry.heading);
  }

  // The heading for the next step: the previous heading, or turned 180
  // degrees when both bodies lie along the mat with their heads pointing
  // opposite ways (lying on the back into a plank). A plain "closest pose"
  // test is not enough: it also turns a chair pose, whose hips sit behind
  // the feet, into a plank facing backward.
  // The camera direction for a step. In a side position the mirrored side
  // faces the other way (a right-side plank shows its back to a camera on
  // the figure's right), so the camera moves to the other side of the mat:
  // the viewer again sees the front of the body and the working side.
  function cameraYaw(clip, step) {
    const yaw = CAMERA_YAW[clip.camera];
    return clip.mirrored && FACING_SIDEWAYS.has(step.position) ? 180 - yaw : yaw;
  }

  function closerHeading(fromPose, toPose, previousHeading) {
    const along = (pose) => {
      const d = sub(pose.head, pose.pelvis);
      return [d[0], d[2]];
    };
    const a = along(fromPose);
    const b = along(rotatePose(toPose, previousHeading));
    const lying = (v) => Math.hypot(v[0], v[1]) > LYING_HEAD_OFFSET_M;
    const opposite = a[0] * b[0] + a[1] * b[1] < 0;
    return (lying(a) && lying(b) && opposite ? previousHeading + 180 : previousHeading) % 360;
  }

  // Signed difference b - a in degrees, the short way round.
  function shortestAngle(a, b) {
    return ((((b - a) % 360) + 540) % 360) - 180;
  }

  // --- Camera and drawing --------------------------------------------------

  /*
   * Orthographic projection. Returns { joint: [sx, sy, depth] } in metres:
   * sx to the right of the screen, sy up, larger depth nearer the camera.
   */
  function projectPose(pose, yawDegrees, pitchDegrees = CAMERA_PITCH) {
    const out = {};
    for (const joint of Object.keys(pose)) out[joint] = projectPoint(pose[joint], yawDegrees, pitchDegrees);
    return out;
  }

  function projectPoint(p, yawDegrees, pitchDegrees = CAMERA_PITCH) {
    const yaw = (yawDegrees * Math.PI) / 180;
    const pitch = (pitchDegrees * Math.PI) / 180;
    const right = [Math.cos(yaw), 0, -Math.sin(yaw)];
    const toward = [Math.sin(yaw), 0, Math.cos(yaw)];
    const h = dot(p, toward);
    return [dot(p, right), p[1] * Math.cos(pitch) - h * Math.sin(pitch), h * Math.cos(pitch) + p[1] * Math.sin(pitch)];
  }

  // Lines of the stick figure: [from, to, side, kind]. side is l, r or c
  // (centre); kind is torso or limb.
  const FIGURE_LINES = [
    ["pelvis", "chest", "c", "torso"],
    ["chest", "head", "c", "torso"],
    ["chest", "shoulder_l", "l", "girdle"],
    ["chest", "shoulder_r", "r", "girdle"],
    ["pelvis", "hip_l", "l", "girdle"],
    ["pelvis", "hip_r", "r", "girdle"],
    ["shoulder_l", "elbow_l", "l", "limb"],
    ["elbow_l", "hand_l", "l", "limb"],
    ["shoulder_r", "elbow_r", "r", "limb"],
    ["elbow_r", "hand_r", "r", "limb"],
    ["hip_l", "knee_l", "l", "limb"],
    ["knee_l", "ankle_l", "l", "limb"],
    ["ankle_l", "toe_l", "l", "limb"],
    ["hip_r", "knee_r", "r", "limb"],
    ["knee_r", "ankle_r", "r", "limb"],
    ["ankle_r", "toe_r", "r", "limb"],
  ];

  /*
   * Everything to draw for one pose from one camera, far to near, in
   * projected metres. Items:
   *   { type: "line", from, to, side, kind, depth }
   *   { type: "head", at, radius, face, depth }  face: a point on the head
   *     toward the face, drawn as a small mark so that lying face up and
   *     face down can be told apart.
   * Also returns the projected mat corners and the floor height (sy of the
   * floor under the figure).
   */
  function drawList(pose, yawDegrees, pitchDegrees = CAMERA_PITCH, scene = null) {
    const p = projectPose(pose, yawDegrees, pitchDegrees);
    const items = FIGURE_LINES.map(([a, b, side, kind]) => ({
      type: "line", from: p[a].slice(0, 2), to: p[b].slice(0, 2), side, kind, depth: (p[a][2] + p[b][2]) / 2,
    }));
    const faceDirection = normalize(cross(sub(pose.head, pose.chest), sub(pose.shoulder_r, pose.shoulder_l))) || [1, 0, 0];
    const face = projectPoint(add(pose.head, scale(faceDirection, HEAD_RADIUS * 0.75)), yawDegrees, pitchDegrees);
    items.push({ type: "head", at: p.head.slice(0, 2), radius: HEAD_RADIUS, face: face.slice(0, 2), depth: p.head[2] });
    const mat = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) =>
      projectPoint([sx * MAT_HALF_LENGTH, 0, sz * MAT_HALF_WIDTH], yawDegrees, pitchDegrees).slice(0, 2));
    if (!scene) {
      items.sort((x, y) => x.depth - y.depth);
      return { items, mat };
    }
    // Static props are drawn first, behind the figure, so a box or a bench
    // never hides the feet on it; held props sort with the figure's lines.
    const shapes = propShapes(scene, pose).flatMap((shape) => projectShape(shape, yawDegrees, pitchDegrees));
    const back = shapes.filter((item) => item.layer === "back").sort((x, y) => x.depth - y.depth);
    const front = items.concat(shapes.filter((item) => item.layer !== "back")).sort((x, y) => x.depth - y.depth);
    return { items: back.concat(front), mat };
  }

  // --- Drawing props -------------------------------------------------------

  /*
   * What to draw for a list of props: { props, heading }, or null when there
   * is nothing to draw. `heading` (degrees) turns the static props the way
   * the timeline turns the poses of a step; held props follow the hands of
   * the (already turned) pose. heldOnly keeps only the props that follow the
   * body (for transitions, which rest on the floor).
   */
  function propScene(props, heading = 0, heldOnly = false) {
    const shown = (props || []).filter((prop) => !heldOnly || !isStaticProp(prop));
    return shown.length ? { props: shown.map(propSpec), heading } : null;
  }

  // A point turned around the vertical axis through the origin, as rotatePose.
  function turnPoint(p, degrees) {
    if (!degrees) return p;
    const a = (degrees * Math.PI) / 180;
    const c = Math.cos(a), s = Math.sin(a);
    return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c];
  }

  // A circle of points around centre c, in the plane across unit normal n.
  function circlePoints(c, n, r, count = 32) {
    const u = perpendicularToward(n, [0, 1, 0]);
    const v = cross(n, u);
    return Array.from({ length: count }, (_, i) => {
      const a = (2 * Math.PI * i) / count;
      return add(c, add(scale(u, r * Math.cos(a)), scale(v, r * Math.sin(a))));
    });
  }

  // The faces of an upright block [x0, x1] x [y0, y1] x [z0, z1], each with
  // its outward normal (the projection keeps the faces seen by the camera).
  function blockFaces(x0, x1, y0, y1, z0, z1) {
    const c = (x, y, z) => [x, y, z];
    return [
      { normal: [0, 1, 0], points: [c(x0, y1, z0), c(x1, y1, z0), c(x1, y1, z1), c(x0, y1, z1)] },
      { normal: [1, 0, 0], points: [c(x1, y0, z0), c(x1, y1, z0), c(x1, y1, z1), c(x1, y0, z1)] },
      { normal: [-1, 0, 0], points: [c(x0, y0, z0), c(x0, y1, z0), c(x0, y1, z1), c(x0, y0, z1)] },
      { normal: [0, 0, 1], points: [c(x0, y0, z1), c(x1, y0, z1), c(x1, y1, z1), c(x0, y1, z1)] },
      { normal: [0, 0, -1], points: [c(x0, y0, z0), c(x1, y0, z0), c(x1, y1, z0), c(x0, y1, z0)] },
    ];
  }

  /*
   * The blend of two lines (directions without a sign, such as a dumbbell's
   * handle), w1 and w2 their weights: the angle between them is doubled,
   * averaged and halved, so the sign of either line does not matter.
   */
  function blendLines(v1, w1, v2, w2) {
    if (w2 <= 0) return v1;
    if (w1 <= 0) return v2;
    const c = dot(v1, v2);
    const along = c < 0 ? scale(v2, -1) : v2;
    const e = normalize(sub(along, scale(v1, Math.abs(c))));
    if (!e) return v1;
    const theta = Math.acos(clamp(Math.abs(c), 0, 1));
    const phi = 0.5 * Math.atan2(w2 * Math.sin(2 * theta), w1 + w2 * Math.cos(2 * theta));
    return add(scale(v1, Math.cos(phi)), scale(e, Math.sin(phi)));
  }

  // The direction across a hand that a dumbbell's handle points: along the
  // body's forward direction (neutral grip) or along the shoulders (across),
  // turned square to the forearm. (Rules that also turn the handle up for an
  // arm reaching forward were tried against every motion file: each one adds
  // a jump somewhere else, so this simplest rule flips least.)
  function dumbbellAxis(pose, side, grip) {
    const forearm = normalize(sub(pose[`hand_${side}`], pose[`elbow_${side}`])) || [0, -1, 0];
    const across = normalize(sub(pose.shoulder_r, pose.shoulder_l)) || [0, 0, 1];
    const wanted = grip === "across" ? across : bodyForward(pose);
    const square = (d) => normalize(sub(d, scale(forearm, dot(d, forearm))));
    return square(wanted) || square(grip === "across" ? bodyForward(pose) : across) || [1, 0, 0];
  }

  /*
   * The direction from a kettlebell's handle to the centre of its bell. With
   * the forearm pointing down or level (a deadlift, a swing, a row) the bell
   * hangs on along the arm. With the forearm pointing up the bell rolls over
   * the hand: held in one hand (a rack, a press, a snatch lockout) it rests
   * on the outside of the forearm, below and outside the hand; held in both
   * hands by the horns (a goblet, a curl) it hangs straight down, unless the
   * hands are over the head (the top of an American swing), where it stays
   * in line with the arms.
   */
  function kettlebellReach(pose, arms) {
    const down = [0, -1, 0];
    const forearm = normalize(arms.map((s) => sub(pose[`hand_${s}`], pose[`elbow_${s}`])).reduce(add)) || down;
    const hand = scale(arms.map((s) => pose[`hand_${s}`]).reduce(add), 1 / arms.length);
    let over;
    if (arms.length === 2) {
      const aboveShoulders = hand[1] - (pose.shoulder_l[1] + pose.shoulder_r[1]) / 2;
      over = lerpVec(down, forearm, smoothstep(0, KETTLEBELL_OVERHEAD_M, aboveShoulders));
    } else {
      const side = arms[0];
      const centre = lerpVec(pose.shoulder_l, pose.shoulder_r, 0.5);
      const outward = sub(hand, centre);
      const outside = normalize(sub(outward, scale(forearm, dot(outward, forearm)))) || normalize(sub(pose[`shoulder_${side}`], centre)) || [0, 0, 1];
      over = add(scale(down, KETTLEBELL_REST_DOWN), scale(outside, KETTLEBELL_REST_OUT));
    }
    const up = smoothstep(KETTLEBELL_TURN[0], KETTLEBELL_TURN[1], forearm[1]);
    return normalize(lerpVec(forearm, normalize(over) || down, up)) || down;
  }

  // Shapes in world coordinates: { shape: line | poly | face | ball |
  // cylinder, layer }, with tone, group and solid where needed (see
  // projectShape). A cylinder { a, b, r } is a solid disc or drum: a plate,
  // a dumbbell head.
  function propShapes(scene, pose) {
    const shapes = [];
    const line = (a, b, width, layer = "held") => shapes.push({ shape: "line", a, b, width, layer });
    const poly = (points, fill, layer = "held", width = 0.02) => shapes.push({ shape: "poly", points, fill, layer, width });
    const ball = (c, r, layer = "held") => shapes.push({ shape: "ball", c, r, layer });
    const cylinder = (a, b, r, layer = "held") => shapes.push({ shape: "cylinder", a, b, r, layer });
    // The shapes of one piece: the first (a handle) ranks 0 and paints
    // first, the rest rank 1 and paint far to near over it.
    const grouped = (first, group) => shapes.slice(first).forEach((shape, i) => Object.assign(shape, { group, rank: i ? 1 : 0 }));
    const mid = lerpVec(pose.hand_l, pose.hand_r, 0.5);
    // During a change of sides (scene.handoff, 0 to 1) a weight held in one
    // hand travels to the other hand (see alternatingClip).
    const handoff = typeof scene.handoff === "number" ? scene.handoff : null;
    const other = { l: "r", r: "l" };
    const handOf = (hand) => {
      if (hand === "both") return mid;
      const side = hand === "right" ? "r" : "l";
      return handoff === null ? pose[`hand_${side}`] : lerpVec(pose[`hand_${side}`], pose[`hand_${other[side]}`], handoff);
    };
    /*
     * While it travels the weight passes in front of the body: it moves out
     * along the body's forward direction until all its points (offsets
     * around it, with thickness radius) are clear of the front of the
     * torso, as far as the nearer hand needs, on a smooth arch that is full
     * over the middle of the travel and zero at both hands, so the path has
     * no step and never flips to the back.
     */
    const travelOut = (offsets, radius) => {
      if (handoff === null) return [0, 0, 0];
      const forward = bodyForward(pose);
      const depthOf = (q) => dot(sub(q, pose.pelvis), forward);
      const reach = Math.max(...offsets.map((o) => -dot(o, forward)));
      const need = TORSO_HALF_DEPTH_M + radius + reach - Math.min(depthOf(pose.hand_l), depthOf(pose.hand_r));
      const arch = Math.min(1, Math.sin(Math.PI * handoff) / Math.sin(Math.PI * HANDOFF_EASE));
      return scale(forward, Math.max(0, need) * arch);
    };
    const anchor = (a) => (typeof a === "string" ? pose[a] : turnPoint(a, scene.heading));
    scene.props.forEach((p, index) => {
      const turn = (q) => turnPoint(q, scene.heading);
      const firstShape = shapes.length;
      switch (p.type) {
        case "barbell":
        case "pvc": {
          const u = normalize(sub(pose.hand_r, pose.hand_l)) || [0, 0, 1];
          const fingers = normalize(add(sub(pose.hand_l, pose.elbow_l), sub(pose.hand_r, pose.elbow_r)));
          const c = fingers ? add(mid, scale(normalize(sub(fingers, scale(u, dot(fingers, u)))) || [0, 0, 0], BAR_IN_HAND_M)) : mid;
          line(add(c, scale(u, -p.length / 2)), add(c, scale(u, p.length / 2)), p.type === "pvc" ? PVC_BAR_M : BARBELL_BAR_M);
          if (p.plates > 0) {
            for (const s of [-1, 1]) {
              const first = shapes.length;
              cylinder(add(c, scale(u, s * BARBELL_SLEEVE_M)), add(c, scale(u, s * (BARBELL_SLEEVE_M + BARBELL_PLATE_M))), p.plates);
              grouped(first, `plate_${index}_${s}`);
              shapes[first].rank = 1;
            }
          }
          break;
        }
        case "dumbbell": {
          const side = p.hand === "right" ? "r" : "l";
          const u = handoff === null ? dumbbellAxis(pose, side, p.grip)
            : normalize(blendLines(dumbbellAxis(pose, side, p.grip), 1 - handoff, dumbbellAxis(pose, other[side], p.grip), handoff));
          const at = handOf(p.hand);
          const c = add(at, travelOut([scale(u, -DUMBBELL_HALF_M), [0, 0, 0], scale(u, DUMBBELL_HALF_M)], DUMBBELL_HEAD_RADIUS_M));
          const first = shapes.length;
          line(add(c, scale(u, -DUMBBELL_HALF_M)), add(c, scale(u, DUMBBELL_HALF_M)), DUMBBELL_HANDLE_M);
          for (const s of [-1, 1]) {
            cylinder(add(c, scale(u, s * (DUMBBELL_HALF_M - DUMBBELL_HEAD_M))), add(c, scale(u, s * DUMBBELL_HALF_M)), DUMBBELL_HEAD_RADIUS_M);
          }
          // One dumbbell paints as one piece: the heads over the handle.
          grouped(first, `dumbbell_${index}`);
          break;
        }
        case "kettlebell": {
          const arms = p.hand === "both" ? ["l", "r"] : [p.hand === "right" ? "r" : "l"];
          const reach = handoff === null || arms.length === 2 ? kettlebellReach(pose, arms)
            : normalize(lerpVec(kettlebellReach(pose, arms), kettlebellReach(pose, [other[arms[0]]]), handoff)) || [0, -1, 0];
          const at = handOf(p.hand);
          const handle = arms.length === 2 ? at : add(at, travelOut([[0, 0, 0], scale(reach, KETTLEBELL_REACH_M)], KETTLEBELL_RADIUS));
          // The handle: an arch from the bell through the hand, drawn facing
          // the camera (see projectShape), so it reads from every side.
          const centre = add(handle, scale(reach, KETTLEBELL_REACH_M));
          const first = shapes.length;
          // Held in both hands it is wide enough to show outside both fists.
          const half = arms.length === 2 ? Math.max(KETTLEBELL_HANDLE_HALF_M, length(sub(pose.hand_l, pose.hand_r)) / 2 + KETTLEBELL_HANDLE_HALF_M * 0.7) : KETTLEBELL_HANDLE_HALF_M;
          shapes.push({ shape: "arch", hand: handle, bell: centre, r: KETTLEBELL_RADIUS, half, width: KETTLEBELL_HANDLE_M, layer: "held" });
          ball(centre, KETTLEBELL_RADIUS);
          grouped(first, `kettlebell_${index}`);
          break;
        }
        case "ball":
          ball(clearOfBody(pose, mid, [], p.radius), p.radius);
          break;
        case "plate": {
          const u = normalize(sub(pose.hand_r, pose.hand_l)) || [0, 0, 1];
          const n = normalize(sub(bodyForward(pose), scale(u, dot(bodyForward(pose), u)))) || [1, 0, 0];
          const rim = circlePoints([0, 0, 0], n, p.radius, 16).concat([scale(n, HELD_PLATE_M / 2), scale(n, -HELD_PLATE_M / 2)]);
          const c = clearOfBody(pose, mid, rim, HELD_PLATE_M / 2);
          const first = shapes.length;
          cylinder(add(c, scale(n, -HELD_PLATE_M / 2)), add(c, scale(n, HELD_PLATE_M / 2)), p.radius);
          grouped(first, `plate_${index}`);
          shapes[first].rank = 1;
          break;
        }
        case "band":
          line(anchor(p.from), anchor(p.to), BAND_M);
          // The joints it is tied to, so a painter can keep it behind them.
          shapes[shapes.length - 1].joints = [p.from, p.to].filter((a) => typeof a === "string");
          break;
        case "box":
        case "bench":
        case "step": {
          const [lx, h, lz] = p.size;
          const [x, z] = p.at;
          const block = (x0, x1, y0, y1, z0, z1) => {
            for (const f of blockFaces(x0, x1, y0, y1, z0, z1)) {
              shapes.push({ shape: "face", points: f.points.map(turn), normal: turn(f.normal), layer: "back", solid: `${p.type}_${index}` });
            }
          };
          if (p.type === "bench") {
            const slab = Math.min(0.07, h / 3);
            block(x - lx / 2, x + lx / 2, h - slab, h, z - lz / 2, z + lz / 2);
            for (const s of [-1, 1]) {
              const legX = x + s * (lx / 2 - 0.12);
              line(turn([legX, 0, z]), turn([legX, h - slab, z]), 0.05, "back");
              line(turn([legX, 0, z - lz / 2]), turn([legX, 0, z + lz / 2]), 0.03, "back");
            }
          } else block(x - lx / 2, x + lx / 2, 0, h, z - lz / 2, z + lz / 2);
          break;
        }
        case "bar": {
          const [x, y, z] = p.at;
          line(turn([x, y, z - p.length / 2]), turn([x, y, z + p.length / 2]), FIXED_BAR_M, "back");
          for (const s of [-1, 1]) {
            const end = z + (s * p.length) / 2;
            line(turn([x, 0, end]), turn([x, y + POST_OVERHANG_M, end]), FIXED_POST_M, "back");
          }
          break;
        }
        case "rings": {
          const [x, y, z] = p.at;
          for (const s of [-1, 1]) {
            const zz = z + (s * p.spread) / 2;
            const centre = [x, y + RING_RADIUS, zz];
            poly(circlePoints(centre, [0, 0, 1], RING_RADIUS, 16).map(turn), false, "back", RING_M);
            line(turn([x, y + 2 * RING_RADIUS, zz]), turn([x, y + 2 * RING_RADIUS + STRAP_LENGTH_M, zz]), STRAP_M, "back");
          }
          break;
        }
        case "parallel_bars": {
          const [x, y, z] = p.at;
          for (const s of [-1, 1]) {
            const zz = z + (s * p.spread) / 2;
            line(turn([x - p.length / 2, y, zz]), turn([x + p.length / 2, y, zz]), FIXED_BAR_M, "back");
            for (const e of [-1, 1]) {
              const xx = x + e * (p.length / 2 - 0.04);
              line(turn([xx, 0, zz]), turn([xx, y, zz]), FIXED_POST_M, "back");
            }
          }
          break;
        }
        case "stationary_bike": {
          // The bike stands where the rider module drew it; a bike shown
          // during a change of move keeps the heading of the ride step.
          const heading = p.heading !== undefined ? p.heading : scene.heading;
          // The pedals sort with the figure (layer "held") but are part of
          // the bike: every bike shape has the tone of fixed equipment.
          // The flywheel guard is a solid disc the legs pass on either side of.
          for (const s of RIDER.bikeShapes(p.crank)) {
            const t = (q) => turnPoint(q, heading);
            shapes.push(s.shape === "line" ? Object.assign({}, s, { a: t(s.a), b: t(s.b), tone: "fixed" })
              : Object.assign({}, s, { points: s.points.map(t), tone: "fixed" }, s.fill ? { solid: `bike_${index}` } : {}));
          }
          break;
        }
        case "wall": {
          const w = WALL_HALF_WIDTH_M;
          shapes.push({
            shape: "face", layer: "back", normal: turn([p.faces === "-x" ? -1 : 1, 0, 0]),
            points: [[p.x, 0, -w], [p.x, 0, w], [p.x, WALL_HEIGHT_M, w], [p.x, WALL_HEIGHT_M, -w]].map(turn), always: true,
          });
          break;
        }
        default:
          break;
      }
      if (!isStaticProp(p) && p.type !== "band") liftOffFloor(shapes.slice(firstShape));
    });
    return shapes;
  }

  // The lowest point of a world shape.
  function lowestOf(shape) {
    if (shape.shape === "line") return Math.min(shape.a[1], shape.b[1]) - shape.width / 2;
    if (shape.shape === "ball") return shape.c[1] - shape.r;
    if (shape.shape === "arch") return shape.bell[1];
    if (shape.shape === "cylinder") {
      const axis = normalize(sub(shape.b, shape.a)) || [0, 1, 0];
      return Math.min(shape.a[1], shape.b[1]) - shape.r * Math.sqrt(Math.max(0, 1 - axis[1] * axis[1]));
    }
    return Math.min(...shape.points.map((q) => q[1])) - (shape.width || 0) / 2;
  }

  // A held weight never sinks into the floor: where it would (a dumbbell in
  // a hand on the floor, a barbell's plates at the bottom of a deadlift), all
  // its shapes rise until it rests on the floor.
  function liftOffFloor(shapes) {
    if (!shapes.length) return;
    const low = Math.min(...shapes.map(lowestOf));
    if (low >= 0) return;
    const up = (q) => [q[0], q[1] - low, q[2]];
    for (const shape of shapes) {
      for (const key of ["a", "b", "c", "hand", "bell"]) if (shape[key]) shape[key] = up(shape[key]);
      if (shape.points) shape.points = shape.points.map(up);
    }
  }

  /*
   * Where to put a plate or a ball held against the body so that it does not
   * pass into the torso or the head: the hands' midpoint, pushed along the
   * body's forward direction out of the torso (drawn as a rounded block, see
   * player/figure.js) and away from the head. offsets: points of the object
   * relative to its centre (a plate's rim and faces); radius: their own
   * thickness (a ball's radius, half a plate).
   */
  // How far point q (an object of thickness radius around it) is inside the
  // torso block, signed by the side it is on (front positive, back
  // negative), or 0 outside it.
  function intoTorso(pose, q, radius) {
    const across = normalize(sub(pose.shoulder_r, pose.shoulder_l)) || [0, 0, 1];
    const spine = normalize(sub(pose.chest, pose.pelvis)) || [0, 1, 0];
    const forward = normalize(cross(spine, across)) || [1, 0, 0];
    const spineLength = length(sub(pose.chest, pose.pelvis));
    const d = sub(q, pose.pelvis);
    const x = Math.abs(dot(d, across)), y = dot(d, spine), z = dot(d, forward);
    const half = TORSO_HALF_WIDTH_M[0] + (TORSO_HALF_WIDTH_M[1] - TORSO_HALF_WIDTH_M[0]) * clamp(y / spineLength, 0, 1);
    const depth = Math.min(half + radius - x, y + TORSO_BELOW_HIPS_M + radius, spineLength + TORSO_ABOVE_CHEST_M + radius - y);
    const through = TORSO_HALF_DEPTH_M + radius - Math.abs(z);
    return depth > 0 && through > 0 ? through * (z < 0 ? -1 : 1) : 0;
  }

  function clearOfBody(pose, centre, offsets, radius) {
    const forward = bodyForward(pose);
    const points = offsets.length ? offsets : [[0, 0, 0]];
    let c = centre, moved = 0;
    for (let step = 0; step < 6 && moved < CLEAR_BODY_MAX_M; step += 1) {
      let push = 0;
      for (const o of points) {
        const into = intoTorso(pose, add(c, o), radius);
        if (Math.abs(into) > Math.abs(push)) push = into;
      }
      let dir = forward, amount = Math.abs(push);
      if (push < 0) dir = scale(forward, -1);
      const toHead = sub(c, pose.head);
      const headInto = Math.max(...points.map((o) => HEAD_RADIUS + radius - length(sub(add(c, o), pose.head))));
      if (headInto > amount) { dir = normalize(toHead) || [0, 1, 0]; amount = headInto; }
      if (amount <= 1e-4) break;
      const by = Math.min(amount, CLEAR_BODY_MAX_M - moved);
      c = add(c, scale(dir, by));
      moved += by;
    }
    return c;
  }

  /*
   * A prop shape projected for drawing: a list of items, empty for a face the
   * camera does not see. Items:
   *   { type: "prop", shape: "line", from, to, width, depth, layer }
   *   { type: "prop", shape: "poly", points, fill, width, depth, layer }
   * width is in metres; fill true means a light fill under the outline.
   * layer "back" (static props) is drawn behind the figure. A shape whose
   * colour does not follow its layer (the bike's pedals) also carries tone:
   * "fixed" or "held". Shapes that paint as one piece in their own order (a
   * dumbbell, a kettlebell, a plate) carry the same group. The faces of one
   * block, and the bike's flywheel guard, carry solid: a painter can put a
   * body part in front of or behind the solid as a whole. A band carries the
   * joints it is tied to. Every item also
   * carries world: its shape in world coordinates (a line's ends a and b; a
   * poly's points, with normal for a face), so a painter can sort and split
   * it. A cylinder becomes two polys: its outline (the hull of its two end
   * discs) and the end disc the camera sees. A kettlebell's handle becomes a
   * poly with open: true (a U, not closed), facing the camera. A wall seen
   * from behind carries seeThrough: true.
   */
  function projectShape(shape, yawDegrees, pitchDegrees) {
    const items = projectShapeItems(shape, yawDegrees, pitchDegrees);
    for (const item of items) {
      if (shape.tone) item.tone = shape.tone;
      if (shape.group) Object.assign(item, { group: shape.group, rank: shape.rank });
      if (shape.solid) item.solid = shape.solid;
      if (shape.joints) item.joints = shape.joints;
    }
    return items;
  }

  // The 2D convex hull of points, counter-clockwise (monotone chain).
  function hull2(points) {
    const ps = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    if (ps.length < 3) return ps;
    const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const half = (list) => {
      const out = [];
      for (const q of list) {
        while (out.length >= 2 && turn(out[out.length - 2], out[out.length - 1], q) <= 0) out.pop();
        out.push(q);
      }
      out.pop();
      return out;
    };
    return half(ps).concat(half(ps.reverse()));
  }

  function projectShapeItems(shape, yawDegrees, pitchDegrees) {
    const proj = (q) => projectPoint(q, yawDegrees, pitchDegrees);
    const meanDepth = (qs) => qs.reduce((sum, q) => sum + q[2], 0) / qs.length;
    const yaw = (yawDegrees * Math.PI) / 180, pitch = (pitchDegrees * Math.PI) / 180;
    const toCamera = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
    if (shape.shape === "line") {
      const a = proj(shape.a), b = proj(shape.b);
      return [{ type: "prop", shape: "line", from: a.slice(0, 2), to: b.slice(0, 2), width: shape.width, depth: (a[2] + b[2]) / 2, layer: shape.layer, world: { a: shape.a, b: shape.b } }];
    }
    if (shape.shape === "arch") {
      // A U in the screen plane: its ends sink into the top of the bell, its
      // curve passes just beyond the hand.
      const h = proj(shape.hand), b = proj(shape.bell);
      let d = [h[0] - b[0], h[1] - b[1]];
      const dl = Math.hypot(d[0], d[1]);
      d = dl > 0.02 ? [d[0] / dl, d[1] / dl] : [0, 1];
      const across = [-d[1], d[0]];
      const base = [b[0] + d[0] * shape.r * 0.6, b[1] + d[1] * shape.r * 0.6];
      const reach = Math.max(Math.hypot(h[0] - base[0], h[1] - base[1]) + KETTLEBELL_HANDLE_PAST_M, KETTLEBELL_HANDLE_HALF_M);
      const points = Array.from({ length: 17 }, (_, i) => {
        const a = (Math.PI * i) / 16;
        const w = shape.half * Math.cos(a), l = reach * Math.sin(a);
        return [base[0] + across[0] * w + d[0] * l, base[1] + across[1] * w + d[1] * l];
      });
      return [{ type: "prop", shape: "poly", points, fill: false, open: true, width: shape.width, depth: h[2], layer: shape.layer, world: { a: shape.bell, b: shape.hand } }];
    }
    if (shape.shape === "ball") {
      const c = proj(shape.c);
      const points = Array.from({ length: 20 }, (_, i) => {
        const a = (2 * Math.PI * i) / 20;
        return [c[0] + shape.r * Math.cos(a), c[1] + shape.r * Math.sin(a)];
      });
      return [{ type: "prop", shape: "poly", points, fill: true, width: 0.02, depth: c[2], layer: shape.layer, world: { c: shape.c, r: shape.r } }];
    }
    if (shape.shape === "cylinder") {
      const axis = normalize(sub(shape.b, shape.a)) || [0, 0, 1];
      const ends = [shape.a, shape.b].map((c) => circlePoints(c, axis, shape.r, 24));
      const qs = ends.flat().map(proj);
      const centre = lerpVec(shape.a, shape.b, 0.5);
      const world = { a: shape.a, b: shape.b, r: shape.r };
      const outline = { type: "prop", shape: "poly", points: hull2(qs.map((q) => q.slice(0, 2))), fill: true, width: 0.02, depth: proj(centre)[2], layer: shape.layer, world };
      // The end facing the camera; none when the drum is seen edge on.
      const facing = dot(axis, toCamera);
      if (Math.abs(facing) < 0.02) return [outline];
      const near = ends[facing > 0 ? 1 : 0].map(proj);
      // Just nearer than the outline, so it paints right after it.
      return [outline, { type: "prop", shape: "poly", points: near.map((q) => q.slice(0, 2)), fill: true, width: 0.02, depth: outline.depth + 1e-6, layer: shape.layer, world }];
    }
    if (shape.shape === "face") {
      const facing = dot(shape.normal, toCamera);
      // A face seen edge-on is drawn as its outline only when it is a wall.
      if (facing <= 1e-6 && !shape.always) return [];
      const qs = shape.points.map(proj);
      // A wall seen from behind is see-through (seeThrough), so the figure
      // in front of it on the far side makes sense.
      const item = { type: "prop", shape: "poly", points: qs.map((q) => q.slice(0, 2)), fill: true, width: 0.015, depth: meanDepth(qs), layer: shape.layer, world: { points: shape.points, normal: shape.normal, wall: Boolean(shape.always) } };
      if (shape.always && facing <= 1e-6) item.seeThrough = true;
      return [item];
    }
    const qs = shape.points.map(proj);
    return [{ type: "prop", shape: "poly", points: qs.map((q) => q.slice(0, 2)), fill: shape.fill, width: shape.width, depth: meanDepth(qs), layer: shape.layer, world: { points: shape.points } }];
  }

  // --- Checks for authors --------------------------------------------------

  // Authored bone lengths compared with the fixed lengths. share is the
  // relative difference (0.2 = 20 percent too long or too short).
  function boneLengthErrors(raw) {
    return BONES.map(([joint, parent, len]) => {
      const authored = length(sub(raw[joint], raw[parent]));
      return { joint, parent, authored, expected: len, share: Math.abs(authored - len) / len };
    });
  }

  // Signed knee bend in degrees per leg: positive when the knee bends the
  // natural way (the shin folds behind the thigh), negative when it bends
  // backward, which a real knee cannot do.
  function kneeBends(pose) {
    const right = normalize(sub(pose.hip_r, pose.hip_l)) || [0, 0, 1];
    const bend = (hip, knee, ankle) => {
      const thigh = normalize(sub(pose[knee], pose[hip]));
      const shin = normalize(sub(pose[ankle], pose[knee]));
      return (-Math.asin(clamp(dot(cross(thigh, shin), right), -1, 1)) * 180) / Math.PI;
    };
    return { left: bend("hip_l", "knee_l", "ankle_l"), right: bend("hip_r", "knee_r", "ankle_r") };
  }

  // Height of each joint's surface above the floor, in metres.
  function jointClearances(pose) {
    const out = {};
    for (const joint of JOINTS) out[joint] = pose[joint][1] - CONTACT_RADIUS[joint];
    return out;
  }

  // The public interface: what the player, player/motion_cli.js and checks use.
  return {
    BONES, JOINTS, CONTACT_RADIUS, HEAD_RADIUS, CAMERA_YAW, CAMERA_PITCH, PREVIEW_VIEWS,
    correctBones, ground, normalizePose, floorClearance, mirrorPose, blendOnFloor,
    meanJointDistance, resolveKeyframe, keyframeContacts, basePose, createClip, createTimeline, cameraYaw,
    projectPose, projectPoint, drawList, boneLengthErrors, kneeBends, jointClearances,
    PROP_DEFAULTS, propSpec, isStaticProp, parseContact, buildWorld, supportHeight, gripPoint, clearanceOf,
    placePose, mirrorProps, propScene, rotateWorld, propShapes,
    // The bike rider of the ride generator (player/ride.js), or null.
    RIDER, Ride,
  };
});
