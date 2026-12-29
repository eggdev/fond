import type { Pose, Vec3 } from '@repo/workout/types/mannequin-core';
import * as Cut3dLimbs from '@repo/workout/ui/art-stage-cut3d-limbs';
import * as Vec from '@repo/workout/ui/mannequin-vec';

export const CH_ARMOR = 0;
export const CH_CHEST = 1;
export const CH_CORE = 2;
export const CH_BACK = 3;
export const CH_LAT_L = 4;
export const CH_LAT_R = 5;
export const CH_ARM_L = 6;
export const CH_ARM_R = 7;
export const CH_GLUTE_L = 8;
export const CH_GLUTE_R = 9;
export const CH_QUAD_L = 10;
export const CH_QUAD_R = 11;
export const CH_HAM_L = 12;
export const CH_HAM_R = 13;
export const CH_CALF_L = 14;
export const CH_CALF_R = 15;
export const NUM_CHANNELS = 16;

export type FiberGroup =
  | 'armor'
  | 'chest'
  | 'lats'
  | 'traps'
  | 'neck'
  | 'glutes'
  | 'abs'
  | 'oblique'
  | 'arm'
  | 'rod';

/** Rest A-pose calibrated to Fond's exact BONE_LENGTHS (+X forward, +Y up, -Z left, +Z right). */
export const REST_POSE: Pose = {
  pelvis: [0, 0.929, 0],
  chest: [0, 1.379, 0],
  head: [0.008, 1.609, 0],
  shoulder_l: [-0.008, 1.379, -0.18],
  elbow_l: [-0.016, 1.195, -0.402],
  hand_l: [0.006, 0.992, -0.58],
  shoulder_r: [-0.008, 1.379, 0.18],
  elbow_r: [-0.016, 1.195, 0.402],
  hand_r: [0.006, 0.992, 0.58],
  hip_l: [0, 0.929, -0.09],
  knee_l: [0.01, 0.491, -0.125],
  ankle_l: [-0.006, 0.072, -0.145],
  toe_l: [0.148, 0.02, -0.16],
  hip_r: [0, 0.929, 0.09],
  knee_r: [0.01, 0.491, 0.125],
  ankle_r: [-0.006, 0.072, 0.145],
  toe_r: [0.148, 0.02, 0.16],
};

export type MusclePrim = {
  readonly a: Vec3;
  readonly b: Vec3;
  readonly rA: number;
  readonly rMid: number;
  readonly rB: number;
  readonly peakT: number;
  readonly scaleV: number;
  readonly scaleW: number;
  readonly bowV: number;
  readonly bowW: number;
  readonly channel: number;
  readonly fiberGroup: FiberGroup;
  readonly blendK: number;
  readonly u: Vec3;
  readonly v: Vec3;
  readonly w: Vec3;
  readonly len: number;
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  readonly minZ: number;
  readonly maxZ: number;
};

export type PrimTuple = readonly [
  Vec3,
  Vec3,
  readonly [number, number, number],
  number,
  FiberGroup,
  (number | undefined)?,
  (number | undefined)?,
  (number | undefined)?,
  (number | undefined)?,
  (number | undefined)?,
  (number | undefined)?,
  (Vec3 | undefined)?,
];

export function smoothstep(e0: number, e1: number, x: number): number {
  const span = e1 - e0;
  if (Math.abs(span) < 1e-6) {
    return x >= e1 ? 1 : 0;
  }
  const t = Vec.clamp((x - e0) / span, 0, 1);
  return t * t * (3 - 2 * t);
}

export function smin(a: number, b: number, k: number): number {
  if (k <= 1e-5) {
    return Math.min(a, b);
  }
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

function compilePrim(t: PrimTuple): MusclePrim {
  const [
    a,
    b,
    radii,
    channel,
    fiberGroup,
    blendK = 0.01,
    peakT = 0.5,
    scaleV = 1,
    scaleW = 1,
    bowV = 0,
    bowW = 0,
    refV,
  ] = t;
  const [rA, rMid, rB] = radii;
  const d = Vec.sub(b, a);
  const len = Math.max(1e-4, Vec.length(d));
  const u = Vec.scale(d, 1 / len);
  const rv: Vec3 = refV ?? [1, 0, 0];
  const proj = Vec.sub(rv, Vec.scale(u, Vec.dot(rv, u)));
  const fbAxis: Vec3 = Math.abs(u[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const v = Vec.normalize(proj) ?? Vec.normalize(Vec.cross(u, fbAxis)) ?? [1, 0, 0];
  const w = Vec.normalize(Vec.cross(u, v)) ?? [0, 0, 1];
  const maxR = Math.max(rA, rMid, rB) * Math.max(scaleV, scaleW) + Math.hypot(bowV, bowW) + 0.095;
  return {
    a,
    b,
    rA,
    rMid,
    rB,
    peakT,
    scaleV,
    scaleW,
    bowV,
    bowW,
    channel,
    fiberGroup,
    blendK,
    u,
    v,
    w,
    len,
    minX: Math.min(a[0], b[0]) - maxR,
    maxX: Math.max(a[0], b[0]) + maxR,
    minY: Math.min(a[1], b[1]) - maxR,
    maxY: Math.max(a[1], b[1]) + maxR,
    minZ: Math.min(a[2], b[2]) - maxR,
    maxZ: Math.max(a[2], b[2]) + maxR,
  };
}

export function evalPrim(p: MusclePrim, x: number, y: number, z: number): number {
  const rx = x - p.a[0];
  const ry = y - p.a[1];
  const rz = z - p.a[2];
  const t = Vec.clamp((rx * p.u[0] + ry * p.u[1] + rz * p.u[2]) / p.len, 0, 1);
  const bell = Math.sin(Math.PI * t);
  const cx = p.a[0] + p.u[0] * (t * p.len) + (p.v[0] * p.bowV + p.w[0] * p.bowW) * bell;
  const cy = p.a[1] + p.u[1] * (t * p.len) + (p.v[1] * p.bowV + p.w[1] * p.bowW) * bell;
  const cz = p.a[2] + p.u[2] * (t * p.len) + (p.v[2] * p.bowV + p.w[2] * p.bowW) * bell;
  const ox = x - cx;
  const oy = y - cy;
  const oz = z - cz;
  const du = ox * p.u[0] + oy * p.u[1] + oz * p.u[2];
  const dv = (ox * p.v[0] + oy * p.v[1] + oz * p.v[2]) / p.scaleV;
  const dw = (ox * p.w[0] + oy * p.w[1] + oz * p.w[2]) / p.scaleW;
  const baseR = Vec.lerp(p.rA, p.rB, t);
  const swell =
    Math.max(0, p.rMid - Vec.lerp(p.rA, p.rB, p.peakT)) * Math.exp(-(((t - p.peakT) / 0.36) ** 2));
  return (Math.hypot(du, dv, dw) - (baseR + swell)) * Math.min(p.scaleV, p.scaleW, 1);
}

function buildTrunkTuples(): PrimTuple[] {
  const up: Vec3 = [0, 1, 0];
  const rows: PrimTuple[] = [];
  const p = (
    a: Vec3,
    b: Vec3,
    radii: readonly [number, number, number],
    channel: number,
    fg: FiberGroup,
    k?: number,
    pk?: number,
    sv?: number,
    sw?: number,
    bv?: number,
    bw?: number,
    rv?: Vec3,
  ) => {
    rows.push([a, b, radii, channel, fg, k, pk, sv, sw, bv, bw, rv]);
  };
  p(
    [0.004, 1.555, 0],
    [-0.01, 1.662, 0],
    [0.066, 0.084, 0.08],
    CH_ARMOR,
    'armor',
    0.018,
    0.56,
    1.12,
    0.9,
  );
  p(
    [0.044, 1.504, 0],
    [0.012, 1.58, 0],
    [0.033, 0.052, 0.064],
    CH_ARMOR,
    'armor',
    0.018,
    0.65,
    1.14,
    0.84,
  );
  p(
    [-0.008, 1.375, 0],
    [0.002, 1.525, 0],
    [0.063, 0.055, 0.053],
    CH_BACK,
    'neck',
    0.022,
    0.5,
    0.98,
    1.04,
  );
  p(
    [-0.005, 0.9, 0],
    [0.004, 1.16, 0],
    [0.114, 0.11, 0.118],
    CH_CORE,
    'abs',
    0.026,
    0.5,
    0.8,
    1.16,
  );
  p(
    [0, 1.16, 0],
    [-0.008, 1.37, 0],
    [0.118, 0.134, 0.138],
    CH_CHEST,
    'chest',
    0.025,
    0.72,
    0.78,
    1.24,
  );
  p(
    [-0.012, 1.345, -0.15],
    [-0.012, 1.345, 0.15],
    [0.062, 0.078, 0.062],
    CH_CHEST,
    'chest',
    0.022,
    0.5,
    0.96,
    0.95,
  );
  p(
    [0.056, 0.945, 0],
    [0.066, 1.245, 0],
    [0.045, 0.058, 0.054],
    CH_CORE,
    'abs',
    0.016,
    0.55,
    0.72,
    1.48,
    0.008,
  );
  p(
    [-0.004, 0.868, -0.075],
    [-0.004, 0.868, 0.075],
    [0.078, 0.084, 0.078],
    CH_ARMOR,
    'armor',
    0.022,
    0.5,
    0.94,
    1.02,
  );

  for (const s of [-1, 1] as const) {
    const latCh = s < 0 ? CH_LAT_L : CH_LAT_R;
    const gluCh = s < 0 ? CH_GLUTE_L : CH_GLUTE_R;
    p(
      [0.068, 1.352, s * 0.032],
      [0.034, 1.362, s * 0.155],
      [0.042, 0.046, 0.03],
      CH_CHEST,
      'chest',
      0.012,
      0.4,
      1.18,
      0.58,
      0,
      0,
      up,
    );
    p(
      [0.08, 1.298, s * 0.036],
      [0.042, 1.338, s * 0.158],
      [0.054, 0.056, 0.032],
      CH_CHEST,
      'chest',
      0.01,
      0.36,
      1.25,
      0.56,
      0,
      0,
      up,
    );
    p(
      [0.083, 1.258, s * 0.034],
      [0.064, 1.268, s * 0.128],
      [0.036, 0.04, 0.032],
      CH_CHEST,
      'chest',
      0.011,
      0.48,
      1.05,
      0.6,
      0,
      0,
      up,
    );
    p(
      [0.012, 0.97, s * 0.116],
      [0.016, 1.15, s * 0.124],
      [0.035, 0.04, 0.034],
      CH_CORE,
      'oblique',
      0.016,
      0.5,
      1.25,
      0.78,
    );
    p(
      [-0.026, 1.46, s * 0.024],
      [-0.026, 1.388, s * 0.15],
      [0.035, 0.042, 0.028],
      CH_BACK,
      'traps',
      0.012,
      0.5,
      1.08,
      0.85,
      0,
      0,
      up,
    );
    p(
      [-0.082, 1.385, s * 0.032],
      [-0.076, 1.19, s * 0.02],
      [0.04, 0.036, 0.022],
      CH_BACK,
      'traps',
      0.01,
      0.5,
      0.68,
      1.35,
    );
    p(
      [-0.058, 1.05, s * 0.072],
      [-0.032, 1.315, s * 0.176],
      [0.036, 0.056, 0.044],
      latCh,
      'lats',
      0.012,
      0.64,
      0.82,
      1.24,
      0,
      s * 0.014,
    );
    p(
      [-0.072, 0.94, s * 0.034],
      [-0.08, 1.25, s * 0.038],
      [0.03, 0.035, 0.028],
      CH_BACK,
      'rod',
      0.009,
      0.5,
      0.82,
      1.06,
    );
    p(
      [-0.044, 0.955, s * 0.046],
      [-0.048, 0.812, s * 0.092],
      [0.052, 0.062, 0.048],
      gluCh,
      'glutes',
      0.01,
      0.52,
      0.78,
      1.18,
      -0.008,
    );
    p(
      [-0.016, 0.975, s * 0.112],
      [-0.02, 0.875, s * 0.132],
      [0.036, 0.042, 0.034],
      gluCh,
      'glutes',
      0.012,
    );
  }
  return rows;
}

export function buildAnatomicalPrims(): MusclePrim[] {
  return [...buildTrunkTuples(), ...Cut3dLimbs.buildLimbTuples(REST_POSE)].map(compilePrim);
}

function anteriorSulcusIndent(y: number, az: number): number {
  let indent = 0;
  if (az < 0.014) {
    indent += (1 - az / 0.014) * 0.0052 * smoothstep(0.95, 1.02, y);
  }
  const dSemi = Math.abs(az - 0.068);
  if (y < 1.24 && dSemi < 0.014) {
    indent += (1 - dSemi / 0.014) * 0.0038 * smoothstep(0.95, 1.02, y);
  }
  if (az > 0.006 && az < 0.068) {
    for (const ty of [1.202, 1.126, 1.05]) {
      const dy = Math.abs(y - ty);
      if (dy < 0.013) {
        indent += (1 - dy / 0.013) * 0.0042;
      }
    }
  }
  const pecFoldY = 1.24 + 0.018 * ((az - 0.075) / 0.075) ** 2;
  const dPec = Math.abs(y - pecFoldY);
  if (az > 0.01 && az < 0.148 && dPec < 0.014) {
    indent += (1 - dPec / 0.014) * 0.0048;
  }
  return indent;
}

export function anatomicalSulcusIndent(x: number, y: number, z: number): number {
  const az = Math.abs(z);
  let indent = Cut3dLimbs.limbSulcusAndSoleAdjust(REST_POSE, x, y, z);
  if (x > 0.045 && y > 0.94 && y < 1.385) {
    indent += anteriorSulcusIndent(y, az);
  }
  if (x < -0.03 && y > 0.8 && y < 1.44 && az < 0.016) {
    indent += (1 - az / 0.016) * 0.0052;
  }
  return indent;
}

export function evalSmoothArmorMask(x: number, y: number, z: number): number {
  const az = Math.abs(z);
  const jawLineY = 1.502 - Math.max(0, x) * 0.18 + Math.max(0, -x) * 0.25;
  const headM = smoothstep(jawLineY - 0.012, jawLineY + 0.012, y);

  const briefTop = 0.945 - az * 0.4;
  const briefBot = 0.82 + az * 0.36;
  const briefM =
    az < 0.155
      ? smoothstep(-0.022, 0.014, x) *
        smoothstep(briefTop + 0.012, briefTop - 0.012, y) *
        smoothstep(briefBot - 0.012, briefBot + 0.012, y)
      : 0;

  // Low-cut sculpted athletic trainer collar right below the medial/lateral ankle malleoli
  const shoeCollarY = 0.078 - Vec.clamp(x - 0.01, -0.03, 0.12) * 0.18;
  const shoeM = az < 0.28 ? smoothstep(shoeCollarY + 0.011, shoeCollarY - 0.011, y) : 0;
  // Smooth anatomical wrist-to-fingertip fascia mask (rest wrist sits at |z| = 0.544 m)
  const handM = smoothstep(0.532, 0.556, az);
  return Math.max(headM, briefM, shoeM, handM);
}
