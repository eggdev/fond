import type { Pose, PropScene, PropSpec, Vec3 } from '@repo/workout/types/mannequin-core';
import * as PropsGeom from '@repo/workout/ui/mannequin-props-geom';
import * as PropsShapes from '@repo/workout/ui/mannequin-props-shapes';
import * as Skeleton from '@repo/workout/ui/mannequin-skeleton';
import * as Vec from '@repo/workout/ui/mannequin-vec';

export type HandPoseTarget = {
  /** World-space anatomical wrist joint position. */
  readonly wristPos: Vec3;
  /** Orthonormal palm X: inner palm facing normal (+X in rest pose). */
  readonly palmX: Vec3;
  /** Orthonormal palm Y: wrist-to-MCP-knuckles distal direction. */
  readonly palmY: Vec3;
  /** Orthonormal palm Z: right-handed palmX x palmY. */
  readonly palmZ: Vec3;
  /** Finger curl angle in radians around MCP knuckles (0 = flat plank, ~1.95 = tight bar wrap). */
  readonly fingerCurlRad: number;
  /** Thumb opposition wrap angle in radians. */
  readonly thumbCurlRad: number;
};

export type GobletPlacement = {
  readonly topHeadBottom: Vec3;
  readonly topHeadTop: Vec3;
  readonly botHeadTop: Vec3;
  readonly botHeadBottom: Vec3;
  readonly axisUp: Vec3;
  readonly headRadius: number;
};

function orthoVec(v: Vec3, axis: Vec3, fallback: Vec3): Vec3 {
  return Vec.normalize(Vec.sub(v, Vec.scale(axis, Vec.dot(v, axis)))) ?? fallback;
}

/** True when a single dumbbell is held symmetrically with both hands together in a goblet cradle. */
export function isGobletDumbbellScene(pose: Pose, scene: PropScene | null): boolean {
  if (!scene || scene.props.length !== 1 || typeof scene.handoff === 'number') {
    return false;
  }
  const only = scene.props[0];
  if (!only || only.type !== 'dumbbell') {
    return false;
  }
  const handGap = Vec.length(Vec.sub(pose.hand_r, pose.hand_l));
  const mid = Vec.lerpVec(pose.hand_l, pose.hand_r, 0.5);
  return handGap < 0.175 && mid[1] > pose.pelvis[1] - 0.15;
}

export function resolveGobletDumbbellPlacement(pose: Pose): GobletPlacement {
  const spineUp = Vec.normalize(Vec.sub(pose.chest, pose.pelvis)) ?? [0, 1, 0];
  const thorRight = orthoVec(Vec.sub(pose.shoulder_r, pose.shoulder_l), spineUp, [0, 0, 1]);
  const thorFwd = Vec.normalize(Vec.cross(spineUp, thorRight)) ?? [1, 0, 0];
  const axisUp = Vec.normalize(Vec.lerpVec([0, 1, 0], spineUp, 0.34)) ?? [0, 1, 0];

  const mid = Vec.lerpVec(pose.hand_l, pose.hand_r, 0.5);
  const headRadius = 0.066;
  const headLen = 0.078;
  const handleLen = 0.124;

  // Position top hex head underside directly inside the cupped left & right palms
  const topHeadBottom = Vec.add(Vec.add(mid, Vec.scale(thorFwd, 0.038)), Vec.scale(axisUp, 0.018));
  const topHeadTop = Vec.add(topHeadBottom, Vec.scale(axisUp, headLen));
  const botHeadTop = Vec.add(topHeadBottom, Vec.scale(axisUp, -handleLen));
  const botHeadBottom = Vec.add(botHeadTop, Vec.scale(axisUp, -headLen));

  return { topHeadBottom, topHeadTop, botHeadTop, botHeadBottom, axisUp, headRadius };
}

/** Shared kettlebell horn axis so the 3D curved steel horn and the gripping hand have 0° skew. */
export function resolveKettlebellHornAxis(
  pose: Pose,
  handPt: Vec3,
  bellPt: Vec3,
  twoHanded: boolean,
  side: 'l' | 'r',
): Vec3 {
  const up = Vec.normalize(Vec.sub(handPt, bellPt)) ?? [0, 1, 0];
  if (twoHanded) {
    return orthoVec(Vec.sub(pose.hand_r, pose.hand_l), up, [0, 0, 1]);
  }
  const s = side === 'l' ? -1 : 1;
  const spineUp = Vec.normalize(Vec.sub(pose.chest, pose.pelvis)) ?? [0, 1, 0];
  const across = Vec.normalize(Vec.sub(pose.shoulder_r, pose.shoulder_l)) ?? [0, 0, 1];
  const horizFwd = Vec.normalize([
    pose.head[0] - pose.pelvis[0],
    0,
    pose.head[2] - pose.pelvis[2],
  ]) ?? [1, 0, 0];
  // Hinged rows (Gorilla Row) align 1-hand kettlebell handles front-to-back with slight 20° ergonomic inward cant
  const raw =
    spineUp[1] < 0.68
      ? Vec.add(Vec.scale(horizFwd, 0.92), Vec.scale(across, -s * 0.34))
      : Vec.add(Vec.scale(across, -s * 0.84), Vec.scale(horizFwd, 0.54));
  return orthoVec(raw, up, horizFwd);
}

function makeBarWrapTarget(
  side: 'l' | 'r',
  pose: Pose,
  elbowPos: Vec3,
  gripCenter: Vec3,
  barShaftAxis: Vec3,
  thorRight: Vec3,
  thorFwd: Vec3,
  curlRad: number,
): HandPoseTarget {
  const s = side === 'l' ? -1 : 1;
  const foreU = Vec.normalize(Vec.sub(gripCenter, elbowPos)) ?? [0, -1, 0];
  const latAlign = Math.abs(Vec.dot(barShaftAxis, thorRight));

  let thumbTarget: Vec3;
  let rawDistal: Vec3;
  let thumbRad: number;
  if (latAlign >= 0.48) {
    // Transverse overhand pronated bar (barbell, 2-hand KB, pull-up bar): thumbs point medially
    const medialDir = Vec.scale(thorRight, -s);
    const aligned =
      Vec.dot(barShaftAxis, medialDir) >= -0.02 ? barShaftAxis : Vec.scale(barShaftAxis, -1);
    thumbTarget = Vec.normalize(aligned) ?? medialDir;
    rawDistal = Vec.add(foreU, Vec.scale(thorFwd, 0.25));
    thumbRad = 1.05;
  } else {
    // Longitudinal neutral hammer bar (bike bullhorns, Gorilla Row, neutral DBs): thumbs point toward head/front
    const headAxis = Vec.normalize(Vec.sub(pose.head, pose.pelvis)) ?? thorFwd;
    const neutralFwd =
      Vec.normalize(Vec.add(Vec.scale(headAxis, 0.75), Vec.scale(thorFwd, 0.45))) ?? headAxis;
    const aligned =
      Vec.dot(barShaftAxis, neutralFwd) >= -0.02 ? barShaftAxis : Vec.scale(barShaftAxis, -1);
    thumbTarget = Vec.normalize(aligned) ?? neutralFwd;
    // Follow natural forearm direction with mild 24% pronation tilt so hanging rows never twist 180°
    rawDistal = Vec.add(foreU, Vec.scale(thorRight, s * 0.24));
    thumbRad = 0.76;
  }

  const palmY = orthoVec(rawDistal, thumbTarget, thorFwd);
  const palmX = Vec.normalize(Vec.scale(Vec.cross(thumbTarget, palmY), s)) ?? thorFwd;
  const palmZ = Vec.normalize(Vec.cross(palmX, palmY)) ?? thumbTarget;

  // Seat 15mm-radius bar snugly against the volar inner palm (+17mm palmX, +45mm palmY from wrist)
  const wristPos = Vec.sub(Vec.sub(gripCenter, Vec.scale(palmY, 0.045)), Vec.scale(palmX, 0.017));

  return {
    wristPos,
    palmX,
    palmY,
    palmZ,
    fingerCurlRad: curlRad,
    thumbCurlRad: thumbRad,
  };
}

function makeGobletCupTarget(side: 'l' | 'r', pose: Pose): HandPoseTarget {
  const s = side === 'l' ? -1 : 1;
  const spineUp = Vec.normalize(Vec.sub(pose.chest, pose.pelvis)) ?? [0, 1, 0];
  const thorRight = orthoVec(Vec.sub(pose.shoulder_r, pose.shoulder_l), spineUp, [0, 0, 1]);
  const thorFwd = Vec.normalize(Vec.cross(spineUp, thorRight)) ?? [1, 0, 0];
  const gob = resolveGobletDumbbellPlacement(pose);

  // Palms cup upward and inward underneath the lower bevel & side flats of the top hex weight head
  const palmY =
    Vec.normalize(
      Vec.add(
        Vec.add(Vec.scale(thorFwd, 0.88), Vec.scale(thorRight, s * 0.34)),
        Vec.scale(gob.axisUp, 0.28),
      ),
    ) ?? thorFwd;
  const cupNormal = Vec.add(Vec.scale(gob.axisUp, 0.66), Vec.scale(thorRight, -s * 0.75));
  const palmX = orthoVec(cupNormal, palmY, gob.axisUp);
  const palmZ = Vec.normalize(Vec.cross(palmX, palmY)) ?? thorRight;

  const cupContact = Vec.add(
    Vec.add(gob.topHeadBottom, Vec.scale(thorRight, s * 0.048)),
    Vec.scale(gob.axisUp, 0.002),
  );
  const wristPos = Vec.sub(Vec.sub(cupContact, Vec.scale(palmY, 0.046)), Vec.scale(palmX, 0.008));

  return {
    wristPos,
    palmX,
    palmY,
    palmZ,
    fingerCurlRad: 0.76,
    thumbCurlRad: 0.52,
  };
}

function makeFloorPlantTarget(
  side: 'l' | 'r',
  pose: Pose,
  handPos: Vec3,
  thorRight: Vec3,
): HandPoseTarget {
  const s = side === 'l' ? -1 : 1;
  // Use whole-body ankle-to-head horizontal axis so piked downward-dog poses never flip fingers backward
  const bodyDx = (pose.chest[0] + pose.head[0]) * 0.5 - (pose.ankle_l[0] + pose.ankle_r[0]) * 0.5;
  const bodyDz = (pose.chest[2] + pose.head[2]) * 0.5 - (pose.ankle_l[2] + pose.ankle_r[2]) * 0.5;
  const plankFwd = Vec.normalize([bodyDx, 0, bodyDz]) ?? [1, 0, 0];
  const turnedFwd =
    Vec.normalize([
      plankFwd[0] + thorRight[0] * s * 0.18,
      0,
      plankFwd[2] + thorRight[2] * s * 0.18,
    ]) ?? plankFwd;
  // Natural push-up hand mechanics: 3.6cm wrist height sloping 20° down to MCP knuckles, fingers extended horizontal on y=0
  const slopeSin = 0.34;
  const slopeCos = Math.sqrt(1 - slopeSin * slopeSin);
  const palmY: Vec3 = [turnedFwd[0] * slopeCos, -slopeSin, turnedFwd[2] * slopeCos];
  const palmX: Vec3 = [-turnedFwd[0] * slopeSin, -slopeCos, -turnedFwd[2] * slopeSin];
  const palmZ = Vec.normalize(Vec.cross(palmX, palmY)) ?? [0, 0, 1];
  const wristPos: Vec3 = [
    handPos[0] - turnedFwd[0] * 0.038,
    0.037,
    handPos[2] - turnedFwd[2] * 0.038,
  ];
  return {
    wristPos,
    palmX,
    palmY,
    palmZ,
    fingerCurlRad: -0.35,
    thumbCurlRad: -0.52,
  };
}

function makeFreeHandTarget(
  side: 'l' | 'r',
  elbowPos: Vec3,
  handPos: Vec3,
  armAntX: Vec3,
): HandPoseTarget {
  const s = side === 'l' ? -1 : 1;
  const foreU = Vec.normalize(Vec.sub(handPos, elbowPos)) ?? [0, -1, 0];
  // Natural athletic semi-pronated inward-facing palm (not robotic forward-staring palms)
  const lateral = Vec.normalize(Vec.cross(foreU, armAntX)) ?? [0, 0, 1];
  const naturalPalm = Vec.add(Vec.scale(armAntX, 0.38), Vec.scale(lateral, -s * 0.92));
  const palmX = orthoVec(naturalPalm, foreU, armAntX);
  const palmY = foreU;
  const palmZ = Vec.normalize(Vec.cross(palmX, palmY)) ?? lateral;
  const wristPos = Vec.sub(handPos, Vec.scale(foreU, 0.052));
  return {
    wristPos,
    palmX,
    palmY,
    palmZ,
    fingerCurlRad: 0.48,
    thumbCurlRad: 0.34,
  };
}

function propOwnsSide(prop: PropSpec, side: 'l' | 'r'): boolean {
  if (!('hand' in prop)) {
    return false;
  }
  if (prop.hand === 'both') {
    return true;
  }
  return prop.hand === 'left' ? side === 'l' : side === 'r';
}

function matchHeldWeightProp(
  side: 'l' | 'r',
  prop: PropSpec,
  pose: Pose,
  scene: PropScene,
  shapes: ReturnType<typeof PropsShapes.propShapes>,
  handPos: Vec3,
  thorRight: Vec3,
): { readonly center: Vec3; readonly axis: Vec3; readonly curl: number } | null {
  if ((prop.type === 'barbell' || prop.type === 'pvc') && typeof scene.handoff !== 'number') {
    const fallbackAxis = Vec.normalize(Vec.sub(pose.hand_r, pose.hand_l)) ?? thorRight;
    for (const sh of shapes) {
      if (sh.shape !== 'line' || sh.layer !== 'held') {
        continue;
      }
      const ab = Vec.sub(sh.b, sh.a);
      const t = Vec.clamp(
        Vec.dot(Vec.sub(handPos, sh.a), ab) / Math.max(1e-5, Vec.dot(ab, ab)),
        0,
        1,
      );
      const closest = Vec.add(sh.a, Vec.scale(ab, t));
      if (Vec.length(Vec.sub(closest, handPos)) < 0.14) {
        return { center: closest, axis: Vec.normalize(ab) ?? fallbackAxis, curl: 1.96 };
      }
    }
    return { center: handPos, axis: fallbackAxis, curl: 1.96 };
  }
  if (!propOwnsSide(prop, side)) {
    return null;
  }
  if (prop.type === 'dumbbell') {
    return { center: handPos, axis: PropsGeom.dumbbellAxis(pose, side, prop.grip), curl: 1.98 };
  }
  if (prop.type === 'kettlebell') {
    const arch = shapes.find(
      (s): s is Extract<typeof s, { shape: 'arch' }> =>
        s.shape === 'arch' && Vec.length(Vec.sub(s.hand, handPos)) < 0.22,
    );
    const twoHanded = prop.hand === 'both';
    let center: Vec3 = handPos;
    let bellPt: Vec3 = Vec.add(handPos, [0, -0.18, 0]);
    if (arch) {
      center = twoHanded ? [handPos[0], arch.hand[1], handPos[2]] : arch.hand;
      bellPt = arch.bell;
    }
    const axis = resolveKettlebellHornAxis(
      pose,
      arch ? arch.hand : center,
      bellPt,
      twoHanded,
      side,
    );
    return { center, axis, curl: 1.94 };
  }
  return null;
}

function matchRigOrBikeProp(
  side: 'l' | 'r',
  prop: PropSpec,
  scene: PropScene,
  shapes: ReturnType<typeof PropsShapes.propShapes>,
  handPos: Vec3,
  thorRight: Vec3,
): { readonly center: Vec3; readonly axis: Vec3; readonly curl: number } | null {
  if (prop.type === 'stationary_bike') {
    const heading = prop.heading ?? scene.heading;
    const s = side === 'l' ? -1 : 1;
    const b0 = Vec.turnPoint(Skeleton.RIDER.barPoint(0, s), heading);
    const b1 = Vec.turnPoint(Skeleton.RIDER.barPoint(1, s), heading);
    const barVec = Vec.sub(b1, b0);
    const t = Vec.clamp(
      Vec.dot(Vec.sub(handPos, b0), barVec) / Math.max(1e-5, Vec.dot(barVec, barVec)),
      0,
      1,
    );
    const closest = Vec.add(b0, Vec.scale(barVec, t));
    if (Vec.length(Vec.sub(closest, handPos)) < 0.14) {
      return { center: closest, axis: Vec.normalize(barVec) ?? [1, 0, 0], curl: 1.85 };
    }
  }
  if (prop.type === 'bar' || prop.type === 'parallel_bars' || prop.type === 'rings') {
    for (const sh of shapes) {
      if (sh.shape !== 'line') {
        continue;
      }
      const ab = Vec.sub(sh.b, sh.a);
      const t = Vec.clamp(
        Vec.dot(Vec.sub(handPos, sh.a), ab) / Math.max(1e-5, Vec.dot(ab, ab)),
        0,
        1,
      );
      const closest = Vec.add(sh.a, Vec.scale(ab, t));
      if (Vec.length(Vec.sub(closest, handPos)) < 0.11) {
        return { center: closest, axis: Vec.normalize(ab) ?? thorRight, curl: 1.95 };
      }
    }
  }
  return null;
}

function findHandPropBinding(
  side: 'l' | 'r',
  pose: Pose,
  scene: PropScene,
  thorRight: Vec3,
): { readonly center: Vec3; readonly axis: Vec3; readonly curl: number } | null {
  const handPos = side === 'l' ? pose.hand_l : pose.hand_r;
  const shapes = PropsShapes.propShapes(scene, pose);

  for (const prop of scene.props) {
    const match =
      matchHeldWeightProp(side, prop, pose, scene, shapes, handPos, thorRight) ??
      matchRigOrBikeProp(side, prop, scene, shapes, handPos, thorRight);
    if (match) {
      return match;
    }
  }
  return null;
}

export function resolveHandPoseTarget(
  side: 'l' | 'r',
  pose: Pose,
  scene: PropScene | null,
  armAntX: Vec3,
  thorRight: Vec3,
  thorFwd: Vec3,
): HandPoseTarget {
  const elbowPos = side === 'l' ? pose.elbow_l : pose.elbow_r;
  const handPos = side === 'l' ? pose.hand_l : pose.hand_r;
  if (isGobletDumbbellScene(pose, scene)) {
    return makeGobletCupTarget(side, pose);
  }
  if (scene && scene.props.length > 0) {
    const bound = findHandPropBinding(side, pose, scene, thorRight);
    if (bound) {
      return makeBarWrapTarget(
        side,
        pose,
        elbowPos,
        bound.center,
        bound.axis,
        thorRight,
        thorFwd,
        bound.curl,
      );
    }
  }
  if (handPos[1] < 0.095) {
    return makeFloorPlantTarget(side, pose, handPos, thorRight);
  }
  return makeFreeHandTarget(side, elbowPos, handPos, armAntX);
}
