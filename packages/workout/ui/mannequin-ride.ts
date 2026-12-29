import type {
  BikeShape,
  BoneLengthMap,
  Pose,
  Rider,
  RideState,
  Vec2,
  Vec3,
} from '@repo/workout/types/mannequin-core';
import * as Vec from '@repo/workout/ui/mannequin-vec';

const CRANK_X = 0.05;
const CRANK_Y = 0.3;
const CRANK_M = 0.17;
const PEDAL_Z_M = 0.11;
const CRANK_ARM_Z_M = 0.075;
const PEDAL_HALF_M = 0.05;
const SEAT_BACK_M = 0.25;
const PELVIS_ABOVE_SADDLE_M = 0.09;
const SADDLE_NOSE_M = 0.11;
const SEATED_BOTTOM_KNEE_DEG = 30;
const STAND_HIP_X_M = 0.02;
const STAND_BOTTOM_KNEE_DEG = 20;
const BAR_BACK: Vec3 = [0.31, 1, 0.2];
const BAR_FRONT: Vec3 = [0.6, 1.08, 0.23];
const FLYWHEEL: Vec3 = [0.36, 0.42, 0.21];

const ANKLE_BEHIND_PEDAL_M = 0.07;
const ANKLE_ABOVE_SOLE_M = 0.045;
const TOE_DOWN_SEATED_DEG = 14;
const TOE_DOWN_STANDING_DEG = 22;
const ANKLE_SWING_DEG = 9;

const STAND_BOB_M = 0.025;
const STAND_SWAY_M = 0.03;
const SEATED_SWAY_M = 0.006;
const SEATED_ROLL_DEG = 1.5;
const STAND_ROLL_DEG = 4;
const SEATED_TWIST_DEG = 3;
const STAND_TWIST_DEG = 6;
const CHEST_SWAY_SHARE = 0.4;
const HEAD_UP_SHARE = 0.6;

function toeDown(a: number, standing: number): number {
  return (
    Vec.lerp(TOE_DOWN_SEATED_DEG, TOE_DOWN_STANDING_DEG, standing) - ANKLE_SWING_DEG * Math.sin(a)
  );
}

function bikeCircle(c: Vec3, r: number, n = 24): Vec3[] {
  return globalThis.Array.from({ length: n }, (_, i): Vec3 => {
    const a = (2 * Math.PI * i) / n;
    return [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a), c[2]];
  });
}

export function createRider(boneLength: BoneLengthMap): Rider {
  const thigh = boneLength.knee_l;
  const shin = boneLength.ankle_l;
  const foot = boneLength.toe_l;
  const upperArm = boneLength.elbow_l;
  const forearm = boneLength.hand_l;
  const spine = boneLength.chest;
  const neck = boneLength.head;
  const shoulderHalf = boneLength.shoulder_l;
  const hipHalf = boneLength.hip_l;
  const crank: Vec2 = [CRANK_X, CRANK_Y];

  const legReach = (deg: number): number =>
    Math.sqrt(thigh * thigh + shin * shin + 2 * thigh * shin * Math.cos(Vec.rad(deg)));
  const armReach = (deg: number): number =>
    Math.sqrt(
      upperArm * upperArm + forearm * forearm + 2 * upperArm * forearm * Math.cos(Vec.rad(deg)),
    );

  function pedalAt(a: number, side: 1 | -1): Vec3 {
    return [crank[0] + CRANK_M * Math.sin(a), crank[1] + CRANK_M * Math.cos(a), side * PEDAL_Z_M];
  }

  function footOn(a: number, standing: number, side: 1 | -1): { ankle: Vec3; along: Vec3 } {
    const down = Vec.rad(toeDown(a, standing));
    const along: Vec3 = [Math.cos(down), -Math.sin(down), 0];
    const up: Vec3 = [Math.sin(down), Math.cos(down), 0];
    const ankle = Vec.add(
      Vec.add(pedalAt(a, side), Vec.scale(along, -ANKLE_BEHIND_PEDAL_M)),
      Vec.scale(up, ANKLE_ABOVE_SOLE_M),
    );
    return { ankle, along };
  }

  function hipHeight(hipX: number, standing: number, deg: number): number {
    const { ankle } = footOn(Math.PI, standing, 1);
    const dx = hipX - ankle[0];
    const dz = hipHalf - ankle[2];
    return ankle[1] + Math.sqrt(legReach(deg) ** 2 - dx * dx - dz * dz);
  }

  const seatedPelvis: Vec3 = [
    crank[0] - SEAT_BACK_M,
    hipHeight(crank[0] - SEAT_BACK_M, 0, SEATED_BOTTOM_KNEE_DEG),
    0,
  ];
  const saddleTop = seatedPelvis[1] - PELVIS_ABOVE_SADDLE_M;
  const standPelvis: Vec3 = [
    STAND_HIP_X_M,
    hipHeight(STAND_HIP_X_M, 1, STAND_BOTTOM_KNEE_DEG) - STAND_BOB_M,
    0,
  ];

  const barPoint = (t: number, side: 1 | -1): Vec3 => {
    const p = Vec.lerpVec(BAR_BACK, BAR_FRONT, t);
    return [crank[0] + p[0], p[1], side * p[2]];
  };

  function gripFor(shoulder: Vec3, reach: number, side: 1 | -1): Vec3 {
    const d = (t: number): number => Vec.length(Vec.sub(barPoint(t, side), shoulder));
    if (d(0) >= reach) {
      return barPoint(0, side);
    }
    if (d(1) <= reach) {
      return barPoint(1, side);
    }
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 40; i += 1) {
      const mid = (lo + hi) / 2;
      if (d(mid) < reach) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    return barPoint((lo + hi) / 2, side);
  }

  function pose(state: RideState): Pose {
    const theta = state.crank;
    const s = Vec.clamp(state.standing, 0, 1);
    const rock = Vec.clamp(state.rock, 0, 1);
    const push = Math.sin(theta);
    const pelvis = Vec.lerpVec(seatedPelvis, standPelvis, s);
    pelvis[1] += STAND_BOB_M * s * Math.cos(2 * theta);
    const swayZ = (SEATED_SWAY_M * rock * (1 - s) + STAND_SWAY_M * s) * push;
    pelvis[2] += swayZ;

    const roll = Vec.rad((SEATED_ROLL_DEG * rock * (1 - s) + STAND_ROLL_DEG * s) * push);
    const hip_r = Vec.add(pelvis, [0, -hipHalf * Math.sin(roll), hipHalf * Math.cos(roll)]);
    const hip_l = Vec.add(pelvis, [0, hipHalf * Math.sin(roll), -hipHalf * Math.cos(roll)]);

    const lean = Vec.rad(state.lean);
    const spineDir = Vec.normalize([
      Math.sin(lean),
      Math.cos(lean),
      (-(1 - CHEST_SWAY_SHARE) * swayZ) / spine,
    ]) ?? [0, 1, 0];
    const chest = Vec.add(pelvis, Vec.scale(spineDir, spine));
    const headUp = Vec.normalize([0.3, 1, 0]) ?? [0, 1, 0];
    const headDir = Vec.normalize(Vec.lerpVec(spineDir, headUp, HEAD_UP_SHARE)) ?? spineDir;
    const head = Vec.add(chest, Vec.scale(headDir, neck));
    const twist = Vec.rad((SEATED_TWIST_DEG * rock * (1 - s) + STAND_TWIST_DEG * s) * push);
    const shoulder_r = Vec.add(chest, Vec.rotateAround([0, 0, shoulderHalf], spineDir, twist));
    const shoulder_l = Vec.add(chest, Vec.rotateAround([0, 0, -shoulderHalf], spineDir, twist));

    const reach = armReach(state.bend);
    const gripR = gripFor(shoulder_r, reach, 1);
    const [elbow_r, hand_r] = Vec.solveLimb(
      shoulder_r,
      gripR,
      upperArm,
      forearm,
      Vec.normalize([-0.3, -1, 0.5]) ?? [0, -1, 0],
    );
    const gripL = gripFor(shoulder_l, reach, -1);
    const [elbow_l, hand_l] = Vec.solveLimb(
      shoulder_l,
      gripL,
      upperArm,
      forearm,
      Vec.normalize([-0.3, -1, -0.5]) ?? [0, -1, 0],
    );

    const footR = footOn(theta, s, 1);
    const [knee_r, ankle_r] = Vec.solveLimb(
      hip_r,
      footR.ankle,
      thigh,
      shin,
      Vec.normalize([1, 0.2, 0.05]) ?? [1, 0, 0],
    );
    const toe_r = Vec.add(ankle_r, Vec.scale(footR.along, foot));

    const footL = footOn(theta + Math.PI, s, -1);
    const [knee_l, ankle_l] = Vec.solveLimb(
      hip_l,
      footL.ankle,
      thigh,
      shin,
      Vec.normalize([1, 0.2, -0.05]) ?? [1, 0, 0],
    );
    const toe_l = Vec.add(ankle_l, Vec.scale(footL.along, foot));

    return {
      pelvis,
      chest,
      head,
      shoulder_l,
      elbow_l,
      hand_l,
      shoulder_r,
      elbow_r,
      hand_r,
      hip_l,
      knee_l,
      ankle_l,
      toe_l,
      hip_r,
      knee_r,
      ankle_r,
      toe_r,
    };
  }

  function pedals(theta: number): { r: Vec3; l: Vec3 } {
    return { r: pedalAt(theta, 1), l: pedalAt(theta + Math.PI, -1) };
  }

  function ankleTarget(theta: number, standing: number, side: 1 | -1): Vec3 {
    return footOn(side > 0 ? theta : theta + Math.PI, standing, side).ankle;
  }

  function bikeShapes(theta: number): BikeShape[] {
    const shapes: BikeShape[] = [];
    const [cx, cy] = crank;
    const line = (a: Vec3, b: Vec3, width: number, layer: 'back' | 'held' = 'back'): void => {
      shapes.push({ shape: 'line', a, b, width, layer });
    };
    line([cx - 0.5, 0.035, 0], [cx + 0.58, 0.035, 0], 0.05);
    for (const x of [cx - 0.5, cx + 0.58]) {
      line([x, 0.03, -0.27], [x, 0.03, 0.27], 0.05);
    }
    const fly: Vec3 = [cx + FLYWHEEL[0], FLYWHEEL[1], 0];
    shapes.push({
      shape: 'poly',
      points: bikeCircle(fly, FLYWHEEL[2]),
      fill: true,
      width: 0.02,
      layer: 'back',
    });
    const rearFoot: Vec3 = [cx - 0.42, 0.04, 0];
    const junction: Vec3 = [cx - 0.02, cy + 0.02, 0];
    const saddleUnder: Vec3 = [seatedPelvis[0] + 0.02, saddleTop - 0.05, 0];
    const headPos: Vec3 = [cx + BAR_BACK[0] - 0.04, BAR_BACK[1] - 0.16, 0];
    line(rearFoot, junction, 0.055);
    line([cx, cy, 0], saddleUnder, 0.048);
    line(junction, headPos, 0.058);
    line([cx + 0.15, 0.48, 0], fly, 0.042);
    line([cx + 0.1, 0.24, 0], [cx + 0.48, 0.04, 0], 0.042);
    line(
      [seatedPelvis[0] - 0.12, saddleTop - 0.025, 0],
      [seatedPelvis[0] + SADDLE_NOSE_M, saddleTop - 0.02, 0],
      0.05,
    );
    const backRight = barPoint(0, 1);
    const backLeft = barPoint(0, -1);
    const frontRight = barPoint(1, 1);
    const frontLeft = barPoint(1, -1);
    line(headPos, [backRight[0], backRight[1] - 0.02, 0], 0.045);
    line(backLeft, backRight, 0.035);
    for (const side of [-1, 1] as const) {
      line(barPoint(0, side), barPoint(1, side), 0.035);
    }
    // Closed Peloton front aero loop + cantilevered 16:9 touchscreen monitor silhouette
    line(frontLeft, [frontLeft[0] + 0.05, frontLeft[1] + 0.04, -0.09], 0.032);
    line(frontRight, [frontRight[0] + 0.05, frontRight[1] + 0.04, 0.09], 0.032);
    line(
      [frontLeft[0] + 0.05, frontLeft[1] + 0.04, -0.09],
      [frontRight[0] + 0.05, frontRight[1] + 0.04, 0.09],
      0.032,
    );
    line([backRight[0] + 0.2, backRight[1] + 0.058, 0], [0.745, 1.21, 0], 0.034);
    shapes.push(
      {
        shape: 'poly',
        points: [
          [0.692, 1.128, -0.21],
          [0.692, 1.128, 0.21],
          [0.794, 1.352, 0.21],
          [0.794, 1.352, -0.21],
        ],
        fill: true,
        width: 0.018,
        layer: 'back',
      },
      {
        shape: 'poly',
        points: bikeCircle([cx, cy, 0.05], 0.09, 16),
        fill: false,
        width: 0.02,
        layer: 'back',
      },
    );
    const p = pedals(theta);
    const pedalPairs: ReadonlyArray<readonly [1 | -1, Vec3]> = [
      [1, p.r],
      [-1, p.l],
    ];
    for (const [side, pedal] of pedalPairs) {
      line(
        [cx, cy, side * CRANK_ARM_Z_M],
        [pedal[0], pedal[1], side * CRANK_ARM_Z_M],
        0.03,
        'held',
      );
      line(
        [pedal[0] - PEDAL_HALF_M, pedal[1], pedal[2]],
        [pedal[0] + PEDAL_HALF_M, pedal[1], pedal[2]],
        0.03,
        'held',
      );
    }
    return shapes;
  }

  function standBeside(): Pose {
    const x = seatedPelvis[0] + 0.15;
    const z = -0.45;
    const hipY = 0.06 + thigh + shin + 0.004;
    const pelvis: Vec3 = [x, hipY, z];
    const chest: Vec3 = [x, hipY + spine, z];
    const head: Vec3 = [x, hipY + spine + neck, z];
    const toeDir = Vec.normalize([0.95, -0.31, 0]) ?? [1, 0, 0];

    const shoulder_r: Vec3 = [x, hipY + spine, z + shoulderHalf];
    const [elbow_r, hand_r] = Vec.solveLimb(
      shoulder_r,
      [x + 0.03, hipY + spine - armReach(15), z + (shoulderHalf + 0.05)],
      upperArm,
      forearm,
      [-1, 0, 0],
    );
    const hip_r: Vec3 = [x, hipY, z + hipHalf];
    const [knee_r, ankle_r] = Vec.solveLimb(
      hip_r,
      [x, hipY - thigh - shin + 0.002, z + (hipHalf + 0.01)],
      thigh,
      shin,
      [1, 0, 0],
    );
    const toe_r = Vec.add(ankle_r, Vec.scale(toeDir, foot));

    const shoulder_l: Vec3 = [x, hipY + spine, z - shoulderHalf];
    const [elbow_l, hand_l] = Vec.solveLimb(
      shoulder_l,
      [x + 0.03, hipY + spine - armReach(15), z - (shoulderHalf + 0.05)],
      upperArm,
      forearm,
      [-1, 0, 0],
    );
    const hip_l: Vec3 = [x, hipY, z - hipHalf];
    const [knee_l, ankle_l] = Vec.solveLimb(
      hip_l,
      [x, hipY - thigh - shin + 0.002, z - (hipHalf + 0.01)],
      thigh,
      shin,
      [1, 0, 0],
    );
    const toe_l = Vec.add(ankle_l, Vec.scale(toeDir, foot));

    return {
      pelvis,
      chest,
      head,
      shoulder_l,
      elbow_l,
      hand_l,
      shoulder_r,
      elbow_r,
      hand_r,
      hip_l,
      knee_l,
      ankle_l,
      toe_l,
      hip_r,
      knee_r,
      ankle_r,
      toe_r,
    };
  }

  return {
    pose,
    pedals,
    ankleTarget,
    bikeShapes,
    standBeside,
    gripFor,
    barPoint,
    geometry: {
      crank: [crank[0], crank[1], 0],
      crankM: CRANK_M,
      pedalZ: PEDAL_Z_M,
      saddleTop,
      saddleX: seatedPelvis[0],
      saddleNoseX: seatedPelvis[0] + SADDLE_NOSE_M,
      seatedPelvis,
      standPelvis,
      barBack: BAR_BACK,
      barFront: BAR_FRONT,
    },
  };
}
