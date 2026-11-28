/*
 * Fond ride: a rider pedalling a stationary bike, computed from the crank
 * angle instead of keyframes.
 *
 * The bike exercises (bike-erg, bike) have a motion file with
 * "generator": "ride" in place of keyframes. player/motion.js turns such a
 * file into a clip whose pose comes from this file. A workout step may carry
 * a `ride` object (type, position, cadence_rpm, resistance, effort); the
 * crank turns at the middle of cadence_rpm and the posture follows the
 * position, the effort and the type. A step without `ride` rides seated at
 * 80 rpm, moderate effort (DEFAULT_RIDE).
 *
 * World as in player/motion.js: metres, y up, the floor at y = 0, the rider
 * faces +x, its right side is +z. The bike stands on the centre line z = 0.
 *
 * Over time, a ride is a track: an append-only list of segments, one per
 * workout step. Between two segments the cadence ramps over CADENCE_RAMP_S,
 * and the position and posture blend over POSTURE_BLEND_S, both starting at
 * the boundary. The crank angle is the integral of the cadence, so it never
 * jumps. Everything is a pure function of the time, so the player can jump
 * to any moment.
 *
 * It has no dependencies. It exports through `module.exports` under node and
 * through `globalThis.FondRide` in a browser, like player/motion.js. It is
 * written at the same JavaScript level as the other player files.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.FondRide = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  // --- The ride object ---------------------------------------------------

  const DEFAULT_RIDE = { type: "flat", position: "seated", cadence_rpm: [80, 80], effort: "moderate" };
  const RIDE_TYPES = ["warm_up", "flat", "climb", "sprint", "recovery", "cool_down"];
  const EFFORTS = ["easy", "moderate", "hard", "all_out"];
  // A cadence outside this range (rpm) is clamped: the figure cannot show it.
  const MIN_RPM = 30;
  const MAX_RPM = 140;

  // --- Timing --------------------------------------------------------------

  // Seconds for the cadence to change from one segment to the next.
  const CADENCE_RAMP_S = 2;
  // Seconds for seated to standing (and back), and for posture changes.
  const POSTURE_BLEND_S = 1;

  // --- Bike geometry (metres) ---------------------------------------------

  // Centre of the crank (the bottom bracket): x along the mat, y up.
  const CRANK_X = 0.05;
  const CRANK_Y = 0.3;
  const CRANK_M = 0.17;
  // The pedals are this far from the centre line, one each side; the crank
  // arms a little closer.
  const PEDAL_Z_M = 0.11;
  const CRANK_ARM_Z_M = 0.075;
  const PEDAL_HALF_M = 0.05;
  // Seated, the hip joints are this far behind the crank centre, and the
  // pelvis joint sits this high above the top of the saddle.
  const SEAT_BACK_M = 0.25;
  const PELVIS_ABOVE_SADDLE_M = 0.09;
  // The nose of the saddle is this far in front of the seated hips.
  const SADDLE_NOSE_M = 0.11;
  // The saddle height is chosen so that the knee keeps this bend (degrees)
  // at the bottom of the stroke, seated. Out of the saddle the hips are
  // over the pedals, and at their highest point the knee keeps STAND_*.
  const SEATED_BOTTOM_KNEE_DEG = 30;
  const STAND_HIP_X_M = 0.02;
  const STAND_BOTTOM_KNEE_DEG = 20;
  // Handlebar: each side runs from the back grip (where an upright rider
  // holds it) forward and up to the front end (sprint and standing grip).
  const BAR_BACK = [0.31, 1.0, 0.2];
  const BAR_FRONT = [0.6, 1.08, 0.23];
  // A filled flywheel guard in front of the crank.
  const FLYWHEEL = [0.36, 0.42, 0.21];

  // --- The foot on the pedal ----------------------------------------------

  // The ball of the foot is over the pedal: the ankle is this far behind
  // the pedal along the foot, and this far above the sole.
  const ANKLE_BEHIND_PEDAL_M = 0.07;
  const ANKLE_ABOVE_SOLE_M = 0.045;
  // The toes point down by this many degrees on average (seated, standing),
  // the heel drops by ANKLE_SWING_DEG as the pedal goes forward and down,
  // and the toes point down more by the same as it comes back up.
  const TOE_DOWN_SEATED_DEG = 14;
  const TOE_DOWN_STANDING_DEG = 22;
  const ANKLE_SWING_DEG = 9;

  // --- Body movement with each stroke ---------------------------------------

  // Out of the saddle the body rises and falls twice per crank turn, highest
  // when one pedal is at the bottom, and sways toward the pushing leg.
  const STAND_BOB_M = 0.025;
  const STAND_SWAY_M = 0.03;
  // Seated, the hips rock a little toward the pushing leg (scaled by rock).
  const SEATED_SWAY_M = 0.006;
  const SEATED_ROLL_DEG = 1.5;
  const STAND_ROLL_DEG = 4;
  // The shoulders turn a little with each stroke (degrees, scaled by rock).
  const SEATED_TWIST_DEG = 3;
  const STAND_TWIST_DEG = 6;
  // The chest sways this share of the pelvis sway.
  const CHEST_SWAY_SHARE = 0.4;
  // The head turns from the line of the spine toward upright by this share,
  // so the eyes look ahead.
  const HEAD_UP_SHARE = 0.6;

  /*
   * Posture: lean (degrees forward from upright), bend (degrees the elbows
   * bend), rock (share of the full movement with each stroke). Seated by
   * effort, then changed by the type. Standing has its own table. A climb
   * leans in and rocks more (a heavier stroke); a sprint is low over the
   * bars with bent elbows; recovery, warm up and cool down sit up with
   * relaxed arms.
   */
  const SEATED_BY_EFFORT = {
    easy: { lean: 30, bend: 18, rock: 0.3 },
    moderate: { lean: 36, bend: 22, rock: 0.45 },
    hard: { lean: 42, bend: 28, rock: 0.6 },
    all_out: { lean: 47, bend: 34, rock: 0.75 },
  };
  const SEATED_BY_TYPE = {
    warm_up: { lean: -3, bend: -2, rock: -0.1 },
    recovery: { lean: -5, bend: -4, rock: -0.15 },
    cool_down: { lean: -5, bend: -4, rock: -0.15 },
    flat: { lean: 0, bend: 0, rock: 0 },
    climb: { lean: 4, bend: 6, rock: 0.3 },
    sprint: { lean: 8, bend: 18, rock: 0.1 },
  };
  const STANDING_BY_EFFORT = {
    easy: { lean: 27, bend: 14, rock: 0.8 },
    moderate: { lean: 28, bend: 16, rock: 0.9 },
    hard: { lean: 30, bend: 18, rock: 1 },
    all_out: { lean: 32, bend: 22, rock: 1 },
  };
  const STANDING_BY_TYPE = {
    warm_up: { lean: -2, bend: -2, rock: -0.1 },
    recovery: { lean: -2, bend: -2, rock: -0.1 },
    cool_down: { lean: -2, bend: -2, rock: -0.1 },
    flat: { lean: 0, bend: 0, rock: 0 },
    climb: { lean: 2, bend: 2, rock: 0.1 },
    sprint: { lean: 4, bend: 8, rock: 0 },
  };

  // --- Small helpers -------------------------------------------------------

  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const length = (a) => Math.sqrt(dot(a, a));
  const lerp = (a, b, w) => a + (b - a) * w;
  const lerpVec = (a, b, w) => [lerp(a[0], b[0], w), lerp(a[1], b[1], w), lerp(a[2], b[2], w)];
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  const rad = (deg) => (deg * Math.PI) / 180;
  const normalize = (a) => {
    const n = length(a);
    return n < 1e-9 ? null : scale(a, 1 / n);
  };
  // Ease in and out over u in 0..1, and its integral from 0 to u.
  const ease = (u) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(u, 0, 1));
  const easeIntegral = (u) => u / 2 - Math.sin(Math.PI * u) / (2 * Math.PI);

  // Turn v around the unit axis by an angle (radians).
  function rotateAround(v, axis, angle) {
    const c = Math.cos(angle), s = Math.sin(angle);
    return add(add(scale(v, c), scale(cross(axis, v), s)), scale(axis, dot(axis, v) * (1 - c)));
  }

  // Two-bone limb: the middle joint and the end, with the end on the target
  // when the limb reaches it; the bend points toward `pole`.
  function solveLimb(root, target, l1, l2, pole) {
    const toTarget = sub(target, root);
    const u = normalize(toTarget) || [0, -1, 0];
    const dist = clamp(length(toTarget), Math.abs(l1 - l2) + 1e-4, l1 + l2 - 1e-4);
    const along = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
    const out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
    const side = normalize(sub(pole, scale(u, dot(pole, u)))) || [1, 0, 0];
    const middle = add(add(root, scale(u, along)), scale(side, out));
    const end = add(middle, scale(normalize(sub(target, middle)) || u, l2));
    return [middle, end];
  }

  // --- Reading a ride ----------------------------------------------------

  // The ride a step shows: its own `ride`, with any missing or unknown field
  // taken from DEFAULT_RIDE.
  function rideOf(ride) {
    const r = ride && typeof ride === "object" ? ride : {};
    const cadence = Array.isArray(r.cadence_rpm) && r.cadence_rpm.length === 2
      && r.cadence_rpm.every((v) => typeof v === "number" && isFinite(v)) ? r.cadence_rpm : DEFAULT_RIDE.cadence_rpm;
    return {
      type: RIDE_TYPES.indexOf(r.type) >= 0 ? r.type : DEFAULT_RIDE.type,
      position: r.position === "standing" ? "standing" : "seated",
      cadence_rpm: cadence,
      effort: EFFORTS.indexOf(r.effort) >= 0 ? r.effort : DEFAULT_RIDE.effort,
    };
  }

  // The cadence the crank turns at: the middle of the target range.
  function targetRpm(ride) {
    const c = rideOf(ride).cadence_rpm;
    return clamp((c[0] + c[1]) / 2, MIN_RPM, MAX_RPM);
  }

  // The posture a ride asks for: { standing (0 or 1), lean, bend, rock }.
  function postureOf(ride) {
    const r = rideOf(ride);
    const standing = r.position === "standing";
    const base = (standing ? STANDING_BY_EFFORT : SEATED_BY_EFFORT)[r.effort];
    const change = (standing ? STANDING_BY_TYPE : SEATED_BY_TYPE)[r.type];
    return {
      standing: standing ? 1 : 0,
      lean: clamp(base.lean + change.lean, 20, 58),
      bend: clamp(base.bend + change.bend, 10, 60),
      rock: clamp(base.rock + change.rock, 0, 1),
    };
  }

  const POSTURE_KEYS = ["standing", "lean", "bend", "rock"];

  function blendPosture(a, b, w) {
    const out = {};
    for (const key of POSTURE_KEYS) out[key] = lerp(a[key], b[key], w);
    return out;
  }

  // --- The track: cadence, crank angle and posture over time ---------------

  /*
   * A ride track. add(startS, ride) appends a segment that starts at startS
   * (seconds of the workout, not before the last segment's start); it lasts
   * until the next segment starts. stateAt(t) gives { crank, rpm, standing,
   * lean, bend, rock } at time t. Adding a segment never changes the state
   * before its start.
   */
  function createTrack() {
    const segments = [];

    function segmentAt(t) {
      let i = 0;
      while (i + 1 < segments.length && segments[i + 1].startS <= t) i += 1;
      return segments[i];
    }

    return {
      segments,
      add(startS, ride) {
        const last = segments[segments.length - 1];
        if (last && startS < last.startS) throw new Error("ride segments must be added in time order");
        const rpm = targetRpm(ride);
        const posture = postureOf(ride);
        const before = last ? stateIn(last, startS) : null;
        segments.push({
          startS,
          ride: rideOf(ride),
          rpm,
          rpm0: before ? before.rpm : rpm,
          crank0: before ? before.crank : 0,
          from: before ? before : posture,
          to: posture,
        });
        return this;
      },
      stateAt(t) {
        if (!segments.length) throw new Error("a ride track needs a segment");
        return stateIn(segmentAt(t), t);
      },
      crankAngleAt(t) {
        return crankAngleAt(segmentAt(t), t);
      },
    };
  }

  // The planned cadence (rpm) at time t of a segment: it ramps from the
  // cadence at the segment's start to the segment's target.
  function rpmAt(seg, t) {
    const tau = t - seg.startS;
    if (tau <= 0 || seg.rpm0 === seg.rpm) return tau <= 0 ? seg.rpm0 : seg.rpm;
    return tau >= CADENCE_RAMP_S ? seg.rpm : lerp(seg.rpm0, seg.rpm, ease(tau / CADENCE_RAMP_S));
  }

  /*
   * The crank angle (radians, the right pedal; 0 = top, pi/2 = forward) at
   * time t: the integral of the planned cadence since the segment started.
   * This is the one place that decides how far the crank has turned. Today
   * it reads the plan's target cadence; a live cadence from the bike could
   * replace it here, and the pose would follow.
   */
  function crankAngleAt(seg, t) {
    const tau = t - seg.startS;
    let turnsTimesMin;
    if (tau <= 0 || seg.rpm0 === seg.rpm) turnsTimesMin = (tau <= 0 ? seg.rpm0 : seg.rpm) * tau;
    else {
      const ramp = Math.min(tau, CADENCE_RAMP_S);
      const u = ramp / CADENCE_RAMP_S;
      turnsTimesMin = seg.rpm0 * ramp + (seg.rpm - seg.rpm0) * CADENCE_RAMP_S * easeIntegral(u)
        + seg.rpm * Math.max(0, tau - CADENCE_RAMP_S);
    }
    return seg.crank0 + (2 * Math.PI * turnsTimesMin) / 60;
  }

  function stateIn(seg, t) {
    const w = ease((t - seg.startS) / POSTURE_BLEND_S);
    return Object.assign(blendPosture(seg.from, seg.to, w), { crank: crankAngleAt(seg, t), rpm: rpmAt(seg, t) });
  }

  // A one-segment track for a single ride, starting at time 0.
  function singleTrack(ride) {
    return createTrack().add(0, ride);
  }

  // --- The rider -----------------------------------------------------------

  /*
   * createRider(boneLength) builds the rider for a skeleton: boneLength maps
   * each joint to the length of the bone that ends at it (player/motion.js).
   * The saddle and the standing hip height come from the leg lengths. It
   * returns:
   *   pose(state)      the 17 joints for a track state
   *   pedals(crank)    { r, l }, the two pedal centres
   *   ankleTarget(crank, standing, side)  where the ankle sits on its pedal
   *   bikeShapes(crank) what to draw for the bike (shapes as in propShapes)
   *   standBeside()    a standing pose beside the bike, for getting on and off
   *   geometry         the numbers above, for tests and previews
   */
  function createRider(boneLength) {
    const thigh = boneLength.knee_l, shin = boneLength.ankle_l, foot = boneLength.toe_l;
    const upperArm = boneLength.elbow_l, forearm = boneLength.hand_l;
    const spine = boneLength.chest, neck = boneLength.head;
    const shoulderHalf = boneLength.shoulder_l, hipHalf = boneLength.hip_l;
    const crank = [CRANK_X, CRANK_Y];

    // Hip-to-ankle distance for a knee bent by `deg` degrees.
    const legReach = (deg) => Math.sqrt(thigh * thigh + shin * shin + 2 * thigh * shin * Math.cos(rad(deg)));
    // Elbow: shoulder-to-hand distance for an elbow bent by `deg` degrees.
    const armReach = (deg) => Math.sqrt(upperArm * upperArm + forearm * forearm + 2 * upperArm * forearm * Math.cos(rad(deg)));

    // The pedal of a foot whose crank angle is a (0 = top, pi/2 = forward).
    function pedalAt(a, side) {
      return [crank[0] + CRANK_M * Math.sin(a), crank[1] + CRANK_M * Math.cos(a), side * PEDAL_Z_M];
    }

    // Degrees the toes point down for a foot at crank angle a.
    function toeDown(a, standing) {
      return lerp(TOE_DOWN_SEATED_DEG, TOE_DOWN_STANDING_DEG, standing) - ANKLE_SWING_DEG * Math.sin(a);
    }

    // The foot's direction (heel to toe) and the ankle position on a pedal.
    function footOn(a, standing, side) {
      const down = rad(toeDown(a, standing));
      const along = [Math.cos(down), -Math.sin(down), 0];
      const up = [Math.sin(down), Math.cos(down), 0];
      const ankle = add(add(pedalAt(a, side), scale(along, -ANKLE_BEHIND_PEDAL_M)), scale(up, ANKLE_ABOVE_SOLE_M));
      return { ankle, along };
    }

    // The height of the hip joints at x so that the bottom-of-stroke knee
    // bends by `deg`.
    function hipHeight(hipX, standing, deg) {
      const ankle = footOn(Math.PI, standing, 1).ankle;
      const dx = hipX - ankle[0], dz = hipHalf - ankle[2];
      return ankle[1] + Math.sqrt(legReach(deg) ** 2 - dx * dx - dz * dz);
    }

    const seatedPelvis = [crank[0] - SEAT_BACK_M, hipHeight(crank[0] - SEAT_BACK_M, 0, SEATED_BOTTOM_KNEE_DEG), 0];
    const saddleTop = seatedPelvis[1] - PELVIS_ABOVE_SADDLE_M;
    // Standing: highest when a pedal is at the bottom, so the middle of the
    // bob is one bob lower.
    const standPelvis = [STAND_HIP_X_M, hipHeight(STAND_HIP_X_M, 1, STAND_BOTTOM_KNEE_DEG) - STAND_BOB_M, 0];

    const barPoint = (t, side) => {
      const p = lerpVec(BAR_BACK, BAR_FRONT, t);
      return [crank[0] + p[0], p[1], side * p[2]];
    };

    // The point on the handlebar (one side) at `reach` from the shoulder:
    // the grip slides forward along the bar until the arm has that length.
    // Ends of the bar when no point is at that distance.
    function gripFor(shoulder, reach, side) {
      const d = (t) => length(sub(barPoint(t, side), shoulder));
      if (d(0) >= reach) return barPoint(0, side);
      if (d(1) <= reach) return barPoint(1, side);
      let lo = 0, hi = 1;
      for (let i = 0; i < 40; i += 1) {
        const mid = (lo + hi) / 2;
        if (d(mid) < reach) lo = mid; else hi = mid;
      }
      return barPoint((lo + hi) / 2, side);
    }

    function pose(state) {
      const theta = state.crank;
      const s = clamp(state.standing, 0, 1);
      const rock = clamp(state.rock, 0, 1);
      const push = Math.sin(theta); // > 0 while the right leg pushes down
      const pelvis = lerpVec(seatedPelvis, standPelvis, s);
      pelvis[1] += STAND_BOB_M * s * Math.cos(2 * theta);
      const swayZ = (SEATED_SWAY_M * rock * (1 - s) + STAND_SWAY_M * s) * push;
      pelvis[2] += swayZ;
      const out = { pelvis };

      // Hips: the hip line tips down on the pushing side.
      const roll = rad((SEATED_ROLL_DEG * rock * (1 - s) + STAND_ROLL_DEG * s) * push);
      out.hip_r = add(pelvis, [0, -hipHalf * Math.sin(roll), hipHalf * Math.cos(roll)]);
      out.hip_l = add(pelvis, [0, hipHalf * Math.sin(roll), -hipHalf * Math.cos(roll)]);

      // Trunk and head.
      const lean = rad(state.lean);
      const spineDir = normalize([Math.sin(lean), Math.cos(lean), (-(1 - CHEST_SWAY_SHARE) * swayZ) / spine]);
      out.chest = add(pelvis, scale(spineDir, spine));
      const headDir = normalize(lerpVec(spineDir, normalize([0.3, 1, 0]), HEAD_UP_SHARE));
      out.head = add(out.chest, scale(headDir, neck));
      const twist = rad((SEATED_TWIST_DEG * rock * (1 - s) + STAND_TWIST_DEG * s) * push);
      for (const [side, name] of [[1, "r"], [-1, "l"]]) {
        out[`shoulder_${name}`] = add(out.chest, rotateAround([0, 0, side * shoulderHalf], spineDir, twist));
      }

      // Arms: hands on the bar, elbows bent down and out.
      const reach = armReach(state.bend);
      for (const [side, name] of [[1, "r"], [-1, "l"]]) {
        const shoulder = out[`shoulder_${name}`];
        const grip = gripFor(shoulder, reach, side);
        const [elbow, hand] = solveLimb(shoulder, grip, upperArm, forearm, normalize([-0.3, -1, side * 0.5]));
        out[`elbow_${name}`] = elbow;
        out[`hand_${name}`] = hand;
      }

      // Legs: ankles on the pedals, knees bent forward.
      for (const [side, name, a] of [[1, "r", theta], [-1, "l", theta + Math.PI]]) {
        const { ankle, along } = footOn(a, s, side);
        const [knee, end] = solveLimb(out[`hip_${name}`], ankle, thigh, shin, normalize([1, 0.2, side * 0.05]));
        out[`knee_${name}`] = knee;
        out[`ankle_${name}`] = end;
        out[`toe_${name}`] = add(end, scale(along, foot));
      }
      return out;
    }

    function pedals(theta) {
      return { r: pedalAt(theta, 1), l: pedalAt(theta + Math.PI, -1) };
    }

    function ankleTarget(theta, standing, side) {
      return footOn(side > 0 ? theta : theta + Math.PI, standing, side).ankle;
    }

    /*
     * The bike, in world coordinates, as shapes for player/motion.js
     * (propShapes): { shape: "line", a, b, width, layer } and { shape:
     * "poly", points, fill, width, layer }. The frame is layer "back"
     * (behind the figure); the crank arms and pedals are layer "held", so
     * they sort in depth with the legs.
     */
    function bikeShapes(theta) {
      const shapes = [];
      const cx = crank[0], cy = crank[1];
      const line = (a, b, width, layer = "back") => shapes.push({ shape: "line", a, b, width, layer });
      const circle = (c, r, n = 24) => Array.from({ length: n }, (_, i) => {
        const a = (2 * Math.PI * i) / n;
        return [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a), c[2]];
      });
      // Base and feet on the floor.
      line([cx - 0.5, 0.035, 0], [cx + 0.58, 0.035, 0], 0.05);
      for (const x of [cx - 0.5, cx + 0.58]) line([x, 0.03, -0.27], [x, 0.03, 0.27], 0.05);
      // Flywheel guard, then the frame over it.
      const fly = [cx + FLYWHEEL[0], FLYWHEEL[1], 0];
      shapes.push({ shape: "poly", points: circle(fly, FLYWHEEL[2]), fill: true, width: 0.02, layer: "back" });
      const rearFoot = [cx - 0.42, 0.04, 0];
      const junction = [cx - 0.02, cy + 0.06, 0];
      const saddleUnder = [seatedPelvis[0] + 0.02, saddleTop - 0.05, 0];
      const head = [cx + BAR_BACK[0] - 0.04, BAR_BACK[1] - 0.16, 0];
      const frontFoot = [cx + 0.52, 0.04, 0];
      line(rearFoot, junction, 0.06);
      line([cx, cy, 0], saddleUnder, 0.045);
      line(junction, [cx + 0.4, 0.62, 0], 0.06);
      line(frontFoot, head, 0.06);
      // Saddle: a short thick pad whose top is the saddle top.
      line([seatedPelvis[0] - 0.12, saddleTop - 0.025, 0], [seatedPelvis[0] + SADDLE_NOSE_M, saddleTop - 0.02, 0], 0.05);
      // Handlebar: a stem, a cross bar at the back grips, and the two sides.
      const back = (side) => barPoint(0, side), front = (side) => barPoint(1, side);
      line(head, [back(1)[0], back(1)[1] - 0.02, 0], 0.045);
      line(back(-1), back(1), 0.035);
      for (const side of [-1, 1]) line(back(side), front(side), 0.035);
      // Crank: a chainring, and an arm and a pedal on each side.
      shapes.push({ shape: "poly", points: circle([cx, cy, 0.05], 0.09, 16), fill: false, width: 0.02, layer: "back" });
      const p = pedals(theta);
      for (const [side, pedal] of [[1, p.r], [-1, p.l]]) {
        line([cx, cy, side * CRANK_ARM_Z_M], [pedal[0], pedal[1], side * CRANK_ARM_Z_M], 0.03, "held");
        line([pedal[0] - PEDAL_HALF_M, pedal[1], pedal[2]], [pedal[0] + PEDAL_HALF_M, pedal[1], pedal[2]], 0.03, "held");
      }
      return shapes;
    }

    // Standing tall beside the bike (on its left side, level with the
    // saddle), arms by the sides: where the rider gets on and off.
    function standBeside() {
      const x = seatedPelvis[0] + 0.15, z = -0.45;
      const hipY = 0.06 + thigh + shin + 0.004;
      const out = { pelvis: [x, hipY, z] };
      out.chest = [x, hipY + spine, z];
      out.head = [x, hipY + spine + neck, z];
      for (const [side, name] of [[1, "r"], [-1, "l"]]) {
        out[`shoulder_${name}`] = [x, hipY + spine, z + side * shoulderHalf];
        const [elbow, hand] = solveLimb(out[`shoulder_${name}`], [x + 0.03, hipY + spine - armReach(15), z + side * (shoulderHalf + 0.05)],
          upperArm, forearm, [-1, 0, 0]);
        out[`elbow_${name}`] = elbow;
        out[`hand_${name}`] = hand;
        out[`hip_${name}`] = [x, hipY, z + side * hipHalf];
        const [knee, ankle] = solveLimb(out[`hip_${name}`], [x, hipY - thigh - shin + 0.002, z + side * (hipHalf + 0.01)],
          thigh, shin, [1, 0, 0]);
        out[`knee_${name}`] = knee;
        out[`ankle_${name}`] = ankle;
        out[`toe_${name}`] = add(ankle, scale(normalize([0.95, -0.31, 0]), foot));
      }
      return out;
    }

    return {
      pose, pedals, ankleTarget, bikeShapes, standBeside, gripFor, barPoint,
      geometry: {
        crank: [crank[0], crank[1], 0], crankM: CRANK_M, pedalZ: PEDAL_Z_M, saddleTop,
        saddleX: seatedPelvis[0], saddleNoseX: seatedPelvis[0] + SADDLE_NOSE_M, seatedPelvis, standPelvis, barBack: BAR_BACK, barFront: BAR_FRONT,
      },
    };
  }

  return {
    DEFAULT_RIDE, RIDE_TYPES, EFFORTS, CADENCE_RAMP_S, POSTURE_BLEND_S,
    rideOf, targetRpm, postureOf, createTrack, singleTrack, createRider,
  };
});
