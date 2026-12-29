import type { Vec3 } from '@repo/workout/types/mannequin-core';
import type { PrimTuple } from '@repo/workout/ui/art-stage-cut3d-ecorche';
import * as Vec from '@repo/workout/ui/mannequin-vec';

export type RestHandLandmarks = {
  readonly elbow: Vec3;
  readonly wrist: Vec3;
  readonly handGrip: Vec3;
  readonly knuckles: Vec3;
  readonly pipKnuckles: Vec3;
  readonly fingerTip: Vec3;
  readonly thumbCmc: Vec3;
  readonly thumbTip: Vec3;
  readonly u: Vec3;
  readonly palmN: Vec3;
  readonly radial: Vec3;
};

export function computeRestHandLandmarks(
  restPose: {
    readonly elbow_l: Vec3;
    readonly hand_l: Vec3;
    readonly elbow_r: Vec3;
    readonly hand_r: Vec3;
  },
  side: 'l' | 'r',
): RestHandLandmarks {
  const s = side === 'l' ? -1 : 1;
  const elbow = side === 'l' ? restPose.elbow_l : restPose.elbow_r;
  const handGrip = side === 'l' ? restPose.hand_l : restPose.hand_r;
  const u = Vec.normalize(Vec.sub(handGrip, elbow)) ?? [0, -1, 0];
  const antProj = Vec.sub([1, 0, 0], Vec.scale(u, u[0]));
  const palmN = Vec.normalize(antProj) ?? [1, 0, 0];
  const radial = Vec.normalize(Vec.scale(Vec.cross(u, palmN), s)) ?? [0, 0, s];

  const wrist = Vec.add(elbow, Vec.scale(u, 0.216));
  const knuckles = Vec.add(Vec.add(wrist, Vec.scale(u, 0.07)), Vec.scale(palmN, -0.009));
  const pipKnuckles = Vec.add(Vec.add(knuckles, Vec.scale(u, 0.031)), Vec.scale(palmN, -0.002));
  const fingerTip = Vec.add(pipKnuckles, Vec.scale(u, 0.032));
  const thumbCmc = Vec.add(
    Vec.add(wrist, Vec.scale(u, 0.022)),
    Vec.add(Vec.scale(radial, 0.027), Vec.scale(palmN, 0.003)),
  );
  const thumbDir =
    Vec.normalize(
      Vec.add(Vec.add(Vec.scale(u, 0.76), Vec.scale(radial, 0.55)), Vec.scale(palmN, 0.34)),
    ) ?? radial;
  const thumbTip = Vec.add(thumbCmc, Vec.scale(thumbDir, 0.048));

  return {
    elbow,
    wrist,
    handGrip,
    knuckles,
    pipKnuckles,
    fingerTip,
    thumbCmc,
    thumbTip,
    u,
    palmN,
    radial,
  };
}

function oPt(v: Vec3, dx: number, dy: number, dz: number): Vec3 {
  return [v[0] + dx, v[1] + dy, v[2] + dz];
}

function lPt(a: Vec3, b: Vec3, t: number, dx = 0, dy = 0, dz = 0): Vec3 {
  return [Vec.lerp(a[0], b[0], t) + dx, Vec.lerp(a[1], b[1], t) + dy, Vec.lerp(a[2], b[2], t) + dz];
}

export function buildLimbTuples(restPose: {
  readonly shoulder_l: Vec3;
  readonly elbow_l: Vec3;
  readonly hand_l: Vec3;
  readonly shoulder_r: Vec3;
  readonly elbow_r: Vec3;
  readonly hand_r: Vec3;
  readonly hip_l: Vec3;
  readonly knee_l: Vec3;
  readonly ankle_l: Vec3;
  readonly toe_l: Vec3;
  readonly hip_r: Vec3;
  readonly knee_r: Vec3;
  readonly ankle_r: Vec3;
  readonly toe_r: Vec3;
}): PrimTuple[] {
  const rows: PrimTuple[] = [];
  const addAll = (items: ReadonlyArray<PrimTuple>) => {
    for (const item of items) {
      rows.push(item);
    }
  };

  for (const side of ['l', 'r'] as const) {
    const isL = side === 'l';
    const s = isL ? -1 : 1;
    const armCh = isL ? 6 : 7;
    const sh = isL ? restPose.shoulder_l : restPose.shoulder_r;
    const el = isL ? restPose.elbow_l : restPose.elbow_r;
    const h = computeRestHandLandmarks(restPose, side);
    const { wrist, knuckles, thumbCmc, thumbTip, u, palmN, radial } = h;
    const dIns = Vec.lerpVec(sh, el, 0.44);
    const palmStart = Vec.add(wrist, Vec.scale(palmN, -0.009));

    addAll([
      [sh, el, [0.046, 0.042, 0.037], armCh, 'arm', 0.015],
      [el, wrist, [0.038, 0.033, 0.021], 0, 'armor', 0.012, 0.35, 0.86, 1.14, 0, 0, palmN],
      [
        oPt(sh, 0.02, 0.016, -s * 0.02),
        oPt(dIns, 0.01, 0, s * 0.012),
        [0.04, 0.048, 0.022],
        armCh,
        'arm',
        0.008,
        0.36,
      ],
      [
        oPt(sh, -0.004, 0.024, s * 0.01),
        oPt(dIns, 0, 0, s * 0.02),
        [0.044, 0.054, 0.024],
        armCh,
        'arm',
        0.008,
        0.38,
      ],
      [
        oPt(sh, -0.024, 0.012, -s * 0.018),
        oPt(dIns, -0.012, 0, s * 0.01),
        [0.038, 0.046, 0.022],
        armCh,
        'arm',
        0.008,
        0.38,
      ],
      [
        lPt(sh, el, 0.16, 0.02),
        oPt(el, 0.016, 0.01, 0),
        [0.028, 0.043, 0.024],
        armCh,
        'arm',
        0.007,
        0.54,
      ],
      [
        lPt(sh, el, 0.14, -0.022),
        oPt(el, -0.018, 0, 0),
        [0.03, 0.046, 0.025],
        armCh,
        'arm',
        0.007,
        0.42,
      ],
      [
        Vec.add(el, Vec.add(Vec.scale(palmN, 0.01), Vec.scale(radial, 0.012))),
        Vec.add(wrist, Vec.scale(radial, 0.012)),
        [0.031, 0.041, 0.015],
        0,
        'armor',
        0.008,
        0.28,
      ],
      [
        Vec.add(el, Vec.add(Vec.scale(palmN, -0.012), Vec.scale(radial, -0.01))),
        Vec.add(wrist, Vec.scale(radial, -0.012)),
        [0.028, 0.036, 0.014],
        0,
        'armor',
        0.008,
        0.3,
      ],
      [
        Vec.add(palmStart, Vec.scale(radial, 0.013)),
        Vec.add(knuckles, Vec.scale(radial, 0.014)),
        [0.018, 0.021, 0.018],
        0,
        'armor',
        0.008,
        0.55,
        0.62,
        1.24,
        0,
        0,
        palmN,
      ],
      [
        Vec.add(palmStart, Vec.scale(radial, -0.013)),
        Vec.add(knuckles, Vec.scale(radial, -0.014)),
        [0.017, 0.02, 0.017],
        0,
        'armor',
        0.008,
        0.55,
        0.62,
        1.22,
        0,
        0,
        palmN,
      ],
      [
        Vec.add(wrist, Vec.add(Vec.scale(u, 0.012), Vec.scale(radial, 0.015))),
        Vec.lerpVec(thumbCmc, thumbTip, 0.38),
        [0.017, 0.019, 0.014],
        0,
        'armor',
        0.008,
        0.45,
      ],
      [thumbCmc, thumbTip, [0.0145, 0.0132, 0.011], 0, 'armor', 0.006, 0.45],
    ]);

    for (const [latOff, fLen, fRad, splay] of [
      [0.0195, 0.059, 0.0118, 0.01],
      [0.0065, 0.064, 0.0124, 0.002],
      [-0.0065, 0.06, 0.0116, -0.005],
      [-0.0195, 0.051, 0.0104, -0.012],
    ] as const) {
      const fBase = Vec.add(knuckles, Vec.scale(radial, latOff));
      const fDir =
        Vec.normalize(Vec.add(Vec.add(u, Vec.scale(radial, splay)), Vec.scale(palmN, -0.03))) ?? u;
      rows.push([
        fBase,
        Vec.add(fBase, Vec.scale(fDir, fLen)),
        [fRad, fRad * 0.94, fRad * 0.8],
        0,
        'armor',
        0.0058,
        0.45,
      ]);
    }

    const qCh = isL ? 10 : 11;
    const hCh = isL ? 12 : 13;
    const cCh = isL ? 14 : 15;
    const hip = isL ? restPose.hip_l : restPose.hip_r;
    const knee = isL ? restPose.knee_l : restPose.knee_r;
    const ankle = isL ? restPose.ankle_l : restPose.ankle_r;
    const toe = isL ? restPose.toe_l : restPose.toe_r;

    addAll([
      [hip, knee, [0.072, 0.062, 0.048], qCh, 'rod', 0.015],
      [
        oPt(knee, 0.022, 0.022, 0),
        oPt(knee, 0.018, -0.046, 0),
        [0.032, 0.034, 0.025],
        0,
        'armor',
        0.01,
        0.38,
        0.85,
        1.06,
      ],
      [
        oPt(knee, -0.004, 0.028, 0),
        oPt(knee, -0.004, -0.028, 0),
        [0.045, 0.047, 0.042],
        0,
        'armor',
        0.012,
        0.5,
        0.92,
        1.05,
      ],
      [
        Vec.lerpVec(knee, ankle, 0.44),
        ankle,
        [0.041, 0.033, 0.029],
        cCh,
        'rod',
        0.012,
        0.45,
        1.05,
        0.9,
      ],
      [
        oPt(ankle, -0.02, 0.09, 0),
        [ankle[0] - 0.028, 0.034, ankle[2]],
        [0.021, 0.018, 0.023],
        cCh,
        'rod',
        0.009,
      ],
      [
        [ankle[0] + 0.002, 0.088, ankle[2] - s * 0.02],
        [ankle[0] + 0.002, 0.066, ankle[2] - s * 0.022],
        [0.016, 0.019, 0.015],
        cCh,
        'rod',
        0.008,
      ],
      [
        [ankle[0] - 0.002, 0.078, ankle[2] + s * 0.022],
        [ankle[0] - 0.002, 0.056, ankle[2] + s * 0.024],
        [0.016, 0.019, 0.015],
        cCh,
        'rod',
        0.008,
      ],
      [
        [ankle[0] - 0.04, 0.022, ankle[2]],
        [ankle[0] + 0.008, 0.056, ankle[2]],
        [0.03, 0.033, 0.03],
        0,
        'armor',
        0.01,
        0.45,
        0.95,
        0.96,
      ],
      [
        [ankle[0] - 0.004, 0.048, ankle[2]],
        [toe[0] - 0.012, 0.02, toe[2]],
        [0.032, 0.035, 0.033],
        0,
        'armor',
        0.011,
        0.48,
        0.64,
        1.16,
        0.004,
        0,
        [0, 1, 0],
      ],
      [
        [toe[0] - 0.046, 0.017, toe[2] - s * 0.002],
        [toe[0] + 0.042, 0.014, toe[2] - s * 0.005],
        [0.033, 0.03, 0.023],
        0,
        'armor',
        0.011,
        0.42,
        0.56,
        1.24,
        0,
        0,
        [0, 1, 0],
      ],
      [
        oPt(hip, 0.034, -0.03, 0),
        oPt(knee, 0.03, 0.06, 0),
        [0.038, 0.048, 0.028],
        qCh,
        'rod',
        0.007,
        0.44,
      ],
      [
        oPt(hip, 0.008, -0.04, s * 0.038),
        oPt(knee, 0.012, 0.052, s * 0.028),
        [0.04, 0.051, 0.03],
        qCh,
        'rod',
        0.007,
        0.46,
        1,
        1,
        0,
        s * 0.01,
      ],
      [
        lPt(hip, knee, 0.34, 0.022, 0, -s * 0.02),
        oPt(knee, 0.022, 0.038, -s * 0.025),
        [0.028, 0.045, 0.028],
        qCh,
        'rod',
        0.006,
        0.64,
      ],
      [
        oPt(hip, -0.004, -0.055, -s * 0.022),
        lPt(hip, knee, 0.66, 0, 0, -s * 0.016),
        [0.044, 0.04, 0.024],
        qCh,
        'rod',
        0.01,
        0.35,
      ],
      [
        oPt(hip, -0.032, -0.06, s * 0.019),
        oPt(knee, -0.024, 0.03, s * 0.022),
        [0.038, 0.046, 0.024],
        hCh,
        'rod',
        0.007,
        0.48,
      ],
      [
        oPt(hip, -0.032, -0.06, -s * 0.019),
        oPt(knee, -0.024, 0.03, -s * 0.018),
        [0.038, 0.046, 0.024],
        hCh,
        'rod',
        0.007,
        0.46,
      ],
      [
        oPt(knee, -0.018, -0.02, -s * 0.016),
        lPt(knee, ankle, 0.58, -0.022, 0, -s * 0.012),
        [0.03, 0.044, 0.023],
        cCh,
        'rod',
        0.006,
        0.44,
      ],
      [
        oPt(knee, -0.018, -0.02, s * 0.018),
        lPt(knee, ankle, 0.52, -0.02, 0, s * 0.014),
        [0.028, 0.041, 0.021],
        cCh,
        'rod',
        0.006,
        0.42,
      ],
      [
        oPt(knee, 0.01, -0.042, s * 0.012),
        lPt(knee, ankle, 0.68, 0.01, 0, s * 0.008),
        [0.026, 0.032, 0.02],
        cCh,
        'rod',
        0.01,
        0.38,
      ],
    ]);
  }
  return rows;
}

function soleArchAdjust(x: number, y: number, z: number): number {
  let delta = y < 0.003 ? (0.003 - y) * 1.35 : 0;
  const az = Math.abs(z);
  if (x > 0.005 && x < 0.105 && az < 0.148 && y < 0.018) {
    const archX = 1 - Math.abs(x - 0.055) / 0.05;
    const archZ = (0.148 - az) / 0.04;
    delta += Math.max(0, archX) * Vec.clamp(archZ, 0, 1) * (0.018 - y) * 0.55;
  }
  return delta;
}

function handSulcusAdjust(h: RestHandLandmarks, x: number, y: number, z: number): number {
  let delta = 0;
  const rel = Vec.sub([x, y, z], h.wrist);
  const du = Vec.dot(rel, h.u);
  const dp = Vec.dot(rel, h.palmN);
  const dr = Vec.dot(rel, h.radial);
  if (du > 0.018 && du < 0.066 && Math.abs(dr) < 0.024 && Math.abs(dp) < 0.014) {
    delta += (1 - Math.abs(du - 0.042) / 0.024) * (1 - Math.abs(dr) / 0.024) * 0.0045;
  }
  if (du > 0.07 && du < 0.132 && Math.abs(dp + 0.01) < 0.015) {
    for (const cleftR of [0.013, 0, -0.013]) {
      const dc = Math.abs(dr - cleftR);
      if (dc < 0.004) {
        delta += (1 - dc / 0.004) * 0.0018;
      }
    }
  }
  return delta;
}

/** Flat planted sole floor plane, medial foot arch carve, and palmar cup hollow. */
export function limbSulcusAndSoleAdjust(
  restPose: {
    readonly elbow_l: Vec3;
    readonly hand_l: Vec3;
    readonly elbow_r: Vec3;
    readonly hand_r: Vec3;
  },
  x: number,
  y: number,
  z: number,
): number {
  const az = Math.abs(z);
  let delta = 0;
  if (y < 0.026 && az > 0.08 && az < 0.24) {
    delta += soleArchAdjust(x, y, z);
  }
  if (az > 0.44 && y > 0.84 && y < 1.12) {
    delta += handSulcusAdjust(computeRestHandLandmarks(restPose, z < 0 ? 'l' : 'r'), x, y, z);
  }
  return delta;
}
