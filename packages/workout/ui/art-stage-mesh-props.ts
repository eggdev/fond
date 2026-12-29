import type { Pose, PropScene, Vec3 } from '@repo/workout/types/mannequin-core';
import * as HandGrip from '@repo/workout/ui/art-stage-hand-grip';
import * as MeshGeo from '@repo/workout/ui/art-stage-mesh-geo';
import type { Cut3dMeshBuilder, TorsoFrame3D } from '@repo/workout/ui/art-stage-mesh-geo';
import * as PelotonMesh from '@repo/workout/ui/art-stage-mesh-peloton';
import type { MuscleActivationProfile } from '@repo/workout/ui/art-stage-muscles';
import * as PropsShapes from '@repo/workout/ui/mannequin-props-shapes';
import * as Vec from '@repo/workout/ui/mannequin-vec';

export type ActiveMuscleCallout3D = {
  readonly point: Vec3;
  readonly normal: Vec3;
  readonly label: string;
  readonly score: number;
};

export type ScreenCalloutLeader = {
  readonly anchorX: number;
  readonly anchorY: number;
  readonly elbowX: number;
  readonly elbowY: number;
  readonly endX: number;
  readonly labelX: number;
  readonly labelY: number;
  readonly alignRight: boolean;
  readonly label: string;
};

function emitPolygonProp3D(
  mb: Cut3dMeshBuilder,
  points: ReadonlyArray<Vec3>,
  matRole: number,
): void {
  if (points.length < 3) {
    return;
  }
  let cx = 0;
  let cy = 0;
  let cz = 0;
  for (const pt of points) {
    cx += pt[0];
    cy += pt[1];
    cz += pt[2];
  }
  const inv = 1 / points.length;
  const center: Vec3 = [cx * inv, cy * inv, cz * inv];
  const p0 = points[0];
  const p1 = points[1];
  const p2 = points[2];
  const fallbackUp: Vec3 = [0, 1, 0];
  const n =
    p0 && p1 && p2
      ? (Vec.normalize(Vec.cross(Vec.sub(p1, p0), Vec.sub(p2, p0))) ?? fallbackUp)
      : fallbackUp;
  const zeroF: Vec3 = [0, 0, 0];
  for (let i = 0; i < points.length; i += 1) {
    const cur = points[i];
    const nxt = points[(i + 1) % points.length];
    if (cur && nxt) {
      mb.pushTri(center, cur, nxt, n, n, n, zeroF, zeroF, zeroF, matRole, 0, 0.3, 1);
    }
  }
}

function emitChamferedWeightHead3D(
  mb: Cut3dMeshBuilder,
  a: Vec3,
  b: Vec3,
  radius: number,
  sides: number,
  refV: Vec3,
): void {
  MeshGeo.emitSculptedPlate3D(mb, {
    a,
    b,
    refV,
    sides,
    rings: 3,
    rA: radius * 0.85,
    rMid: radius * 1.03,
    rB: radius * 0.85,
    peakT: 0.5,
    aspectVW: 1,
    offsetV: 0,
    offsetW: 0,
    reserveM: 0,
    twist: 0,
    fanFiber: false,
    matRole: MeshGeo.MAT_IRON,
    heat: 0,
    alpha: 1,
  });
}

function emitGobletDumbbell3D(mb: Cut3dMeshBuilder, pose: Pose): void {
  const { topHeadBottom, topHeadTop, botHeadTop, botHeadBottom, axisUp, headRadius } =
    HandGrip.resolveGobletDumbbellPlacement(pose);
  const refV: Vec3 = [1, 0, 0];
  const emitCollar = (a: Vec3, b: Vec3, sides: number, rings: number, rA: number, rMid: number) =>
    MeshGeo.emitSculptedPlate3D(mb, {
      a,
      b,
      refV,
      sides,
      rings,
      rA,
      rMid,
      rB: rA,
      peakT: 0.5,
      aspectVW: 1,
      offsetV: 0,
      offsetW: 0,
      reserveM: 0,
      twist: 0,
      fanFiber: false,
      matRole: MeshGeo.MAT_STEEL,
      heat: 0,
      alpha: 1,
    });

  emitCollar(botHeadTop, topHeadBottom, 14, 4, 0.0138, 0.0168);
  emitCollar(
    Vec.add(topHeadBottom, Vec.scale(axisUp, -0.008)),
    Vec.add(topHeadBottom, Vec.scale(axisUp, 0.003)),
    12,
    1,
    0.025,
    0.026,
  );
  emitCollar(
    Vec.add(botHeadTop, Vec.scale(axisUp, -0.003)),
    Vec.add(botHeadTop, Vec.scale(axisUp, 0.008)),
    12,
    1,
    0.025,
    0.026,
  );
  emitChamferedWeightHead3D(mb, topHeadBottom, topHeadTop, headRadius, 8, refV);
  emitChamferedWeightHead3D(mb, botHeadBottom, botHeadTop, headRadius, 8, refV);
}

function emitCurvedKettlebellHorn3D(
  mb: Cut3dMeshBuilder,
  pose: Pose,
  handPt: Vec3,
  bellPt: Vec3,
  bellR: number,
  halfW: number,
): void {
  const up = Vec.normalize(Vec.sub(handPt, bellPt)) ?? [0, 1, 0];
  const dL = Vec.length(Vec.sub(pose.hand_l, handPt));
  const dR = Vec.length(Vec.sub(pose.hand_r, handPt));
  const twoHanded = dL < 0.16 && dR < 0.16;
  const nearSide: 'l' | 'r' = dL <= dR ? 'l' : 'r';
  const right = HandGrip.resolveKettlebellHornAxis(pose, handPt, bellPt, twoHanded, nearSide);
  const fwd = Vec.normalize(Vec.cross(up, right)) ?? [1, 0, 0];

  const topH = Vec.length(Vec.sub(handPt, bellPt));
  const baseH = bellR * 0.58;
  const midH = Vec.lerp(baseH, topH, 0.56);
  const pt = (lat: number, h: number): Vec3 =>
    Vec.add(Vec.add(bellPt, Vec.scale(right, lat)), Vec.scale(up, h));

  const stations: ReadonlyArray<readonly [Vec3, number]> = [
    [pt(-halfW * 0.66, baseH), 0.02],
    [pt(-halfW * 0.94, midH), 0.017],
    [pt(-halfW * 0.88, Vec.lerp(midH, topH, 0.68)), 0.0158],
    [pt(-halfW * 0.62, topH), 0.015],
    [handPt, 0.015],
    [pt(halfW * 0.62, topH), 0.015],
    [pt(halfW * 0.88, Vec.lerp(midH, topH, 0.68)), 0.0158],
    [pt(halfW * 0.94, midH), 0.017],
    [pt(halfW * 0.66, baseH), 0.02],
  ];
  MeshGeo.emitCurvedTube3D(mb, stations, 10, fwd, MeshGeo.MAT_STEEL);
}

export function emitEquipmentProps3D(
  mb: Cut3dMeshBuilder,
  pose: Pose,
  scene: PropScene | null,
): void {
  if (!scene || scene.props.length === 0) {
    return;
  }
  if (HandGrip.isGobletDumbbellScene(pose, scene)) {
    emitGobletDumbbell3D(mb, pose);
    return;
  }

  let hasBike = false;
  for (const prop of scene.props) {
    if (prop.type === 'stationary_bike') {
      PelotonMesh.emitPelotonBike3D(mb, prop, scene);
      hasBike = true;
    }
  }
  const activeScene: PropScene = hasBike
    ? { ...scene, props: scene.props.filter((p) => p.type !== 'stationary_bike') }
    : scene;
  if (activeScene.props.length === 0) {
    return;
  }

  for (const shape of PropsShapes.propShapes(activeScene, pose)) {
    if (shape.shape === 'ball') {
      const top: Vec3 = [shape.c[0], shape.c[1] + shape.r * 0.96, shape.c[2]];
      const bot: Vec3 = [shape.c[0], shape.c[1] - shape.r * 0.88, shape.c[2]];
      MeshGeo.emitSculptedPlate3D(mb, {
        a: bot,
        b: top,
        refV: [1, 0, 0],
        sides: 16,
        rings: 7,
        rA: shape.r * 0.56,
        rMid: shape.r * 1.03,
        rB: shape.r * 0.4,
        peakT: 0.52,
        aspectVW: 1,
        offsetV: 0,
        offsetW: 0,
        reserveM: 0,
        twist: 0,
        fanFiber: false,
        matRole: MeshGeo.MAT_IRON,
        heat: 0,
        alpha: 1,
      });
    } else if (shape.shape === 'cylinder') {
      if (shape.r >= 0.09) {
        PelotonMesh.emitOlympicPlateStack3D(mb, shape.a, shape.b, shape.r);
      } else {
        emitChamferedWeightHead3D(mb, shape.a, shape.b, shape.r, 8, [0, 1, 0]);
      }
    } else if (shape.shape === 'arch') {
      emitCurvedKettlebellHorn3D(mb, pose, shape.hand, shape.bell, shape.r, shape.half);
    } else if (shape.shape === 'line') {
      const r = Math.max(0.011, shape.width * 0.48);
      MeshGeo.emitSculptedPlate3D(mb, {
        a: shape.a,
        b: shape.b,
        refV: [0, 1, 0],
        sides: shape.layer === 'held' ? 12 : 8,
        rings: 2,
        rA: r,
        rMid: r,
        rB: r,
        peakT: 0.5,
        aspectVW: 1,
        offsetV: 0,
        offsetW: 0,
        reserveM: 0,
        twist: 0,
        fanFiber: false,
        matRole: shape.layer === 'back' ? MeshGeo.MAT_IRON : MeshGeo.MAT_STEEL,
        heat: 0,
        alpha: 1,
      });
    } else {
      emitPolygonProp3D(
        mb,
        shape.points,
        shape.layer === 'back' ? MeshGeo.MAT_IRON : MeshGeo.MAT_STEEL,
      );
    }
  }
}

function legAnteriorDir(pose: Pose, side: 'l' | 'r', fallbackFwd: Vec3): Vec3 {
  const hip = side === 'l' ? pose.hip_l : pose.hip_r;
  const knee = side === 'l' ? pose.knee_l : pose.knee_r;
  const ankle = side === 'l' ? pose.ankle_l : pose.ankle_r;
  const toe = side === 'l' ? pose.toe_l : pose.toe_r;
  const footFwd = Vec.normalize(Vec.sub(toe, ankle)) ?? fallbackFwd;
  const femurDir = Vec.normalize(Vec.sub(knee, hip)) ?? [0, -1, 0];
  return (
    Vec.normalize(Vec.sub(footFwd, Vec.scale(femurDir, Vec.dot(footFwd, femurDir)))) ?? fallbackFwd
  );
}

export function resolvePrimaryMuscleCallout(
  pose: Pose,
  muscles: MuscleActivationProfile,
  frame: TorsoFrame3D,
  camPos: Vec3,
  gain: number,
): ActiveMuscleCallout3D | null {
  const { torsoRight, torsoFwd } = frame;
  const backDir = Vec.scale(torsoFwd, -1);
  const legAntL = legAnteriorDir(pose, 'l', torsoFwd);
  const legAntR = legAnteriorDir(pose, 'r', torsoFwd);
  const legBackL = Vec.scale(legAntL, -1);
  const legBackR = Vec.scale(legAntR, -1);

  const quadSym = Math.abs(muscles.legs[0] - muscles.legs[1]) < 0.14;
  const hamSym = Math.abs(muscles.legs[2] - muscles.legs[3]) < 0.14;
  const gluteSym = Math.abs(muscles.trunk[0] - muscles.trunk[1]) < 0.14;
  const latSym = Math.abs(muscles.upper[0] - muscles.upper[1]) < 0.14;
  const deltSym = Math.abs(muscles.upper[2] - muscles.upper[3]) < 0.14;

  const floorHands = pose.hand_l[1] < 0.11 && pose.hand_r[1] < 0.11;
  let coreCalloutLabel = 'Core';
  if (floorHands && pose.pelvis[1] > 0.49) {
    coreCalloutLabel = 'Flex core';
  } else if (muscles.trunk[3] >= 0.52) {
    coreCalloutLabel = 'Brace core';
  }
  let coreBoost = 0.98;
  if (floorHands) {
    coreBoost = 1.18;
  } else if (muscles.trunk[3] >= 0.8) {
    coreBoost = 1.08;
  }

  const raw: ActiveMuscleCallout3D[] = [
    {
      label: quadSym ? 'Quads' : 'Left quad',
      score: muscles.legs[0] * gain,
      point: Vec.add(Vec.lerpVec(pose.hip_l, pose.knee_l, 0.46), Vec.scale(legAntL, 0.058)),
      normal: legAntL,
    },
    {
      label: quadSym ? 'Quads' : 'Right quad',
      score: muscles.legs[1] * gain,
      point: Vec.add(Vec.lerpVec(pose.hip_r, pose.knee_r, 0.46), Vec.scale(legAntR, 0.058)),
      normal: legAntR,
    },
    {
      label: hamSym ? 'Hamstrings' : 'Left hamstring',
      score: muscles.legs[2] * gain,
      point: Vec.add(Vec.lerpVec(pose.hip_l, pose.knee_l, 0.46), Vec.scale(legBackL, 0.058)),
      normal: legBackL,
    },
    {
      label: hamSym ? 'Hamstrings' : 'Right hamstring',
      score: muscles.legs[3] * gain,
      point: Vec.add(Vec.lerpVec(pose.hip_r, pose.knee_r, 0.46), Vec.scale(legBackR, 0.058)),
      normal: legBackR,
    },
    {
      label: gluteSym ? 'Glutes' : 'Left glute',
      score: muscles.trunk[0] * gain,
      point: Vec.add(
        Vec.add(pose.pelvis, Vec.scale(backDir, 0.072)),
        Vec.scale(torsoRight, -0.072),
      ),
      normal: backDir,
    },
    {
      label: gluteSym ? 'Glutes' : 'Right glute',
      score: muscles.trunk[1] * gain,
      point: Vec.add(Vec.add(pose.pelvis, Vec.scale(backDir, 0.072)), Vec.scale(torsoRight, 0.072)),
      normal: backDir,
    },
    {
      label: 'Spinal erectors',
      score: muscles.trunk[2] * gain * 0.94,
      point: Vec.add(Vec.lerpVec(pose.pelvis, pose.chest, 0.42), Vec.scale(backDir, 0.072)),
      normal: backDir,
    },
    {
      label: coreCalloutLabel,
      score: muscles.trunk[3] * gain * coreBoost,
      point: Vec.add(Vec.lerpVec(pose.pelvis, pose.chest, 0.48), Vec.scale(torsoFwd, 0.088)),
      normal: torsoFwd,
    },
    {
      label: latSym ? 'Lats' : 'Left lat',
      score: muscles.upper[0] * gain,
      point: Vec.add(
        Vec.lerpVec(pose.pelvis, pose.chest, 0.62),
        Vec.add(Vec.scale(torsoRight, -0.112), Vec.scale(backDir, 0.048)),
      ),
      normal: backDir,
    },
    {
      label: latSym ? 'Lats' : 'Right lat',
      score: muscles.upper[1] * gain,
      point: Vec.add(
        Vec.lerpVec(pose.pelvis, pose.chest, 0.62),
        Vec.add(Vec.scale(torsoRight, 0.112), Vec.scale(backDir, 0.048)),
      ),
      normal: backDir,
    },
    {
      label: deltSym ? 'Deltoids' : 'Left deltoid',
      score: muscles.upper[2] * gain,
      point: Vec.add(
        Vec.lerpVec(pose.shoulder_l, pose.elbow_l, 0.24),
        Vec.scale(torsoRight, -0.032),
      ),
      normal: Vec.scale(torsoRight, -1),
    },
    {
      label: deltSym ? 'Deltoids' : 'Right deltoid',
      score: muscles.upper[3] * gain,
      point: Vec.add(
        Vec.lerpVec(pose.shoulder_r, pose.elbow_r, 0.24),
        Vec.scale(torsoRight, 0.032),
      ),
      normal: torsoRight,
    },
  ];

  const camDirFromPelvis = Vec.normalize(Vec.sub(camPos, pose.pelvis)) ?? [0, 0, 1];
  const scored = raw.map((item) => {
    const toCam = Vec.normalize(Vec.sub(camPos, item.point)) ?? camDirFromPelvis;
    const visWeight = Vec.dot(item.normal, toCam) >= -0.25 ? 1 : 0.72;
    const nearDepth = Vec.clamp(
      Vec.dot(Vec.sub(item.point, pose.pelvis), camDirFromPelvis),
      -0.4,
      0.4,
    );
    const nearBonus = 1 + nearDepth * 0.22;
    return { ...item, score: item.score * visWeight * nearBonus };
  });

  scored.sort((a, b) => b.score - a.score);
  const top = scored[0];
  return top && top.score >= 0.32 ? top : null;
}

function projectWorldNdc(point: Vec3, vp: Float32Array): readonly [number, number] | null {
  const [px, py, pz] = point;
  const clipW = (vp[3] ?? 0) * px + (vp[7] ?? 0) * py + (vp[11] ?? 0) * pz + (vp[15] ?? 0);
  if (clipW <= 0.15) {
    return null;
  }
  const clipX = (vp[0] ?? 0) * px + (vp[4] ?? 0) * py + (vp[8] ?? 0) * pz + (vp[12] ?? 0);
  const clipY = (vp[1] ?? 0) * px + (vp[5] ?? 0) * py + (vp[9] ?? 0) * pz + (vp[13] ?? 0);
  const ndcX = clipX / clipW;
  const ndcY = clipY / clipW;
  if (Math.abs(ndcX) > 0.92 || Math.abs(ndcY) > 0.92) {
    return null;
  }
  return [ndcX, ndcY];
}

export function formatLeaderFromAnchor(
  anchorX: number,
  anchorY: number,
  label: string,
  width: number,
  height: number,
): ScreenCalloutLeader {
  const placeRight = anchorX >= width * 0.5;
  const dir = placeRight ? 1 : -1;
  const diagDx = Math.min(46, width * 0.1) * dir;
  const horizDx = Math.min(34, width * 0.075) * dir;
  const dy = anchorY > height * 0.34 ? -24 : 24;

  const elbowX = Vec.clamp(anchorX + diagDx, 28, width - 28);
  const elbowY = Vec.clamp(anchorY + dy, 24, height - 28);
  const endX = Vec.clamp(elbowX + horizDx, 32, width - 32);
  const estLabelW = Math.max(72, label.length * 7.2 + 20);
  const rawLabelX = placeRight ? endX + 6 : endX - estLabelW - 6;
  const labelX = Vec.clamp(rawLabelX, 10, Math.max(10, width - estLabelW - 10));
  const labelY = Vec.clamp(elbowY - 12, 10, Math.max(10, height - 30));

  return {
    anchorX,
    anchorY,
    elbowX,
    elbowY,
    endX,
    labelX,
    labelY,
    alignRight: !placeRight,
    label,
  };
}

export function projectCalloutLeader(
  callout: ActiveMuscleCallout3D | null,
  viewProj: Float32Array,
  width: number,
  height: number,
): ScreenCalloutLeader | null {
  if (!callout || width < 180 || height < 120) {
    return null;
  }
  const ndc = projectWorldNdc(callout.point, viewProj);
  if (!ndc) {
    return null;
  }
  const anchorX = (ndc[0] * 0.5 + 0.5) * width;
  const anchorY = (0.5 - ndc[1] * 0.5) * height;
  return formatLeaderFromAnchor(anchorX, anchorY, callout.label, width, height);
}
