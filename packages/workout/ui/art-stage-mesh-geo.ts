import type { Pose, Vec3 } from '@repo/workout/types/mannequin-core';
import * as Ecorche from '@repo/workout/ui/art-stage-cut3d-ecorche';
import type { MuscleActivationProfile } from '@repo/workout/ui/art-stage-muscles';
import type { KineticCut3dConfig } from '@repo/workout/ui/kinetic-cut3d-config';
import * as Vec from '@repo/workout/ui/mannequin-vec';

export const MAT_ARMOR = 0;
export const MAT_MUSCLE = 1;
export const MAT_IRON = 2;
export const MAT_STEEL = 3;
export const MAT_CRIMSON = 4;
export const MAT_SCREEN = 5;

export type TorsoFrame3D = {
  readonly torsoUp: Vec3;
  readonly torsoRight: Vec3;
  readonly torsoFwd: Vec3;
  readonly headUp: Vec3;
  readonly headRight: Vec3;
  readonly headFwd: Vec3;
  readonly spineLen: number;
};

export function computeTorsoFrame(pose: Pose): TorsoFrame3D {
  const spineVec = Vec.sub(pose.chest, pose.pelvis);
  const spineLen = Math.max(0.32, Vec.length(spineVec));
  const torsoUp = Vec.normalize(spineVec) ?? [0, 1, 0];
  const shSpan = Vec.sub(pose.shoulder_r, pose.shoulder_l);
  const orthoRight = Vec.sub(shSpan, Vec.scale(torsoUp, Vec.dot(shSpan, torsoUp)));
  const torsoRight = Vec.normalize(orthoRight) ?? [0, 0, 1];
  const torsoFwd = Vec.normalize(Vec.cross(torsoUp, torsoRight)) ?? [1, 0, 0];

  const headUp = Vec.normalize(Vec.sub(pose.head, pose.chest)) ?? torsoUp;
  const orthoHeadR = Vec.sub(torsoRight, Vec.scale(headUp, Vec.dot(torsoRight, headUp)));
  const headRight = Vec.normalize(orthoHeadR) ?? torsoRight;
  const headFwd = Vec.normalize(Vec.cross(headUp, headRight)) ?? torsoFwd;

  return { torsoUp, torsoRight, torsoFwd, headUp, headRight, headFwd, spineLen };
}

const MAX_PROP_TRIANGLES = 4400;

export class Cut3dMeshBuilder {
  readonly positions = new Float32Array(MAX_PROP_TRIANGLES * 9);
  readonly normals = new Float32Array(MAX_PROP_TRIANGLES * 9);
  readonly fibers = new Float32Array(MAX_PROP_TRIANGLES * 9);
  readonly meta = new Float32Array(MAX_PROP_TRIANGLES * 12);
  vertexCount = 0;

  reset(): void {
    this.vertexCount = 0;
  }

  pushTri(
    a: Vec3,
    b: Vec3,
    c: Vec3,
    na: Vec3,
    nb: Vec3,
    nc: Vec3,
    fa: Vec3,
    fb: Vec3,
    fc: Vec3,
    matRole: number,
    heat: number,
    bevel: number,
    alpha: number,
  ): void {
    if (this.vertexCount + 3 > MAX_PROP_TRIANGLES * 3) {
      return;
    }
    const pOff = this.vertexCount * 3;
    const mOff = this.vertexCount * 4;
    const pts = [a, b, c] as const;
    const nms = [na, nb, nc] as const;
    const fbs = [fa, fb, fc] as const;
    for (let i = 0; i < 3; i += 1) {
      const p = pts[i] ?? a;
      const n = nms[i] ?? na;
      const f = fbs[i] ?? fa;
      const pi = pOff + i * 3;
      this.positions[pi] = p[0];
      this.positions[pi + 1] = p[1];
      this.positions[pi + 2] = p[2];
      this.normals[pi] = n[0];
      this.normals[pi + 1] = n[1];
      this.normals[pi + 2] = n[2];
      this.fibers[pi] = f[0];
      this.fibers[pi + 1] = f[1];
      this.fibers[pi + 2] = f[2];
      const mi = mOff + i * 4;
      this.meta[mi] = matRole;
      this.meta[mi + 1] = heat;
      this.meta[mi + 2] = bevel;
      this.meta[mi + 3] = alpha;
    }
    this.vertexCount += 3;
  }

  pushFlatQuad(
    a: Vec3,
    b: Vec3,
    c: Vec3,
    d: Vec3,
    fa: Vec3,
    fb: Vec3,
    fc: Vec3,
    fd: Vec3,
    matRole: number,
    heat: number,
    bevel: number,
    alpha: number,
  ): void {
    const e1 = Vec.sub(b, a);
    const e2 = Vec.sub(d, a);
    const n = Vec.normalize(Vec.cross(e1, e2)) ?? [0, 1, 0];
    this.pushTri(a, b, c, n, n, n, fa, fb, fc, matRole, heat, bevel, alpha);
    this.pushTri(a, c, d, n, n, n, fa, fc, fd, matRole, heat, bevel, alpha);
  }
}

export type TubeLoftSpec = {
  readonly a: Vec3;
  readonly b: Vec3;
  readonly refV: Vec3;
  readonly sides: number;
  readonly rings: number;
  readonly rA: number;
  readonly rMid: number;
  readonly rB: number;
  readonly peakT: number;
  readonly aspectVW: number;
  readonly offsetV: number;
  readonly offsetW: number;
  readonly reserveM: number;
  readonly twist: number;
  readonly fanFiber: boolean;
  readonly matRole: number;
  readonly heat: number;
  readonly alpha: number;
};

type LoftRings = {
  readonly verts: Vec3[][];
  readonly norms: Vec3[][];
  readonly p0: Vec3;
  readonly span: number;
  readonly u: Vec3;
};

function buildLoftRings(spec: TubeLoftSpec): LoftRings {
  const diff = Vec.sub(spec.b, spec.a);
  const len = Math.max(0.001, Vec.length(diff));
  const u = Vec.scale(diff, 1 / len);
  const projRef = Vec.sub(spec.refV, Vec.scale(u, Vec.dot(spec.refV, u)));
  const fbAxis: Vec3 = Math.abs(u[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const v = Vec.normalize(projRef) ?? Vec.normalize(Vec.cross(u, fbAxis)) ?? [1, 0, 0];
  const w = Vec.normalize(Vec.cross(u, v)) ?? [0, 0, 1];

  const gap = Math.min(len * 0.2, spec.reserveM);
  const p0 = Vec.add(spec.a, Vec.scale(u, gap));
  const span = Math.max(0.01, len - gap * 2);
  const verts: Vec3[][] = [];
  const norms: Vec3[][] = [];

  for (let r = 0; r <= spec.rings; r += 1) {
    const t = r / spec.rings;
    const baseR = Vec.lerp(spec.rA, spec.rB, t);
    const bell = Math.exp(-(((t - spec.peakT) / 0.34) ** 2));
    const swell = Math.max(0, spec.rMid - Vec.lerp(spec.rA, spec.rB, spec.peakT)) * bell;
    const rad = baseR + swell;
    const c3 = Vec.add(
      Vec.add(p0, Vec.scale(u, span * t)),
      Vec.add(Vec.scale(v, spec.offsetV * bell), Vec.scale(w, spec.offsetW * bell)),
    );

    const vRow: Vec3[] = [];
    const nRow: Vec3[] = [];
    for (let s = 0; s <= spec.sides; s += 1) {
      const theta = (s / spec.sides) * Math.PI * 2 + Math.PI / spec.sides;
      const cv = Math.cos(theta);
      const sw = Math.sin(theta);
      const nLocal =
        Vec.normalize(
          Vec.add(Vec.scale(v, cv / spec.aspectVW), Vec.scale(w, sw * spec.aspectVW)),
        ) ?? v;
      const pt = Vec.add(
        c3,
        Vec.add(Vec.scale(v, cv * rad * spec.aspectVW), Vec.scale(w, (sw * rad) / spec.aspectVW)),
      );
      vRow.push(pt);
      nRow.push(nLocal);
    }
    verts.push(vRow);
    norms.push(nRow);
  }
  return { verts, norms, p0, span, u };
}

function ringAt(rows: ReadonlyArray<ReadonlyArray<Vec3>>, r: number, s: number, fb: Vec3): Vec3 {
  return rows[r]?.[s] ?? fb;
}

function emitLoftQuad(
  mb: Cut3dMeshBuilder,
  loft: LoftRings,
  r: number,
  s: number,
  spec: TubeLoftSpec,
): void {
  const rv0 = loft.verts[r];
  const rv1 = loft.verts[r + 1];
  const a = rv0?.[s];
  const b = rv0?.[s + 1];
  const c = rv1?.[s + 1];
  const d = rv1?.[s];
  if (!a || !b || !c || !d) {
    return;
  }
  const zf: Vec3 = [0, 0, 0];
  const na = ringAt(loft.norms, r, s, loft.u);
  const nb = ringAt(loft.norms, r, s + 1, loft.u);
  const nc = ringAt(loft.norms, r + 1, s + 1, loft.u);
  const nd = ringAt(loft.norms, r + 1, s, loft.u);
  mb.pushTri(a, d, c, na, nd, nc, zf, zf, zf, spec.matRole, spec.heat, 0, spec.alpha);
  mb.pushTri(a, c, b, na, nc, nb, zf, zf, zf, spec.matRole, spec.heat, 0, spec.alpha);
}

function emitLoftCap(
  mb: Cut3dMeshBuilder,
  ring: ReadonlyArray<Vec3> | undefined,
  center: Vec3,
  normal: Vec3,
  reverse: boolean,
  spec: TubeLoftSpec,
): void {
  if (!ring) {
    return;
  }
  const zf: Vec3 = [0, 0, 0];
  for (let s = 0; s < spec.sides; s += 1) {
    const p1 = ring[s];
    const p2 = ring[s + 1];
    if (p1 && p2) {
      mb.pushTri(
        center,
        reverse ? p2 : p1,
        reverse ? p1 : p2,
        normal,
        normal,
        normal,
        zf,
        zf,
        zf,
        spec.matRole,
        spec.heat,
        0.5,
        spec.alpha,
      );
    }
  }
}

export function emitSculptedPlate3D(mb: Cut3dMeshBuilder, spec: TubeLoftSpec): void {
  const loft = buildLoftRings(spec);
  for (let r = 0; r < spec.rings; r += 1) {
    for (let s = 0; s < spec.sides; s += 1) {
      emitLoftQuad(mb, loft, r, s, spec);
    }
  }
  emitLoftCap(mb, loft.verts[0], loft.p0, Vec.scale(loft.u, -1), false, spec);
  emitLoftCap(
    mb,
    loft.verts[spec.rings],
    Vec.add(loft.p0, Vec.scale(loft.u, loft.span)),
    loft.u,
    true,
    spec,
  );
}

function emitTubeRingSegment(
  mb: Cut3dMeshBuilder,
  r0: ReadonlyArray<Vec3> | undefined,
  r1: ReadonlyArray<Vec3> | undefined,
  n0: ReadonlyArray<Vec3> | undefined,
  n1: ReadonlyArray<Vec3> | undefined,
  sides: number,
  fb: Vec3,
  matRole: number,
  zf: Vec3,
): void {
  if (!r0 || !r1) {
    return;
  }
  for (let s = 0; s < sides; s += 1) {
    const a = r0[s];
    const b = r0[s + 1];
    const c = r1[s + 1];
    const d = r1[s];
    if (a && b && c && d) {
      const na = n0?.[s] ?? fb;
      const nb = n0?.[s + 1] ?? fb;
      const nc = n1?.[s + 1] ?? fb;
      const nd = n1?.[s] ?? fb;
      mb.pushTri(a, d, c, na, nd, nc, zf, zf, zf, matRole, 0, 0, 1);
      mb.pushTri(a, c, b, na, nc, nb, zf, zf, zf, matRole, 0, 0, 1);
    }
  }
}

export function emitCurvedTube3D(
  mb: Cut3dMeshBuilder,
  stations: ReadonlyArray<readonly [Vec3, number]>,
  sides: number,
  refNormal: Vec3,
  matRole: number,
): void {
  const rings: Vec3[][] = [];
  const norms: Vec3[][] = [];
  const upFb: Vec3 = [0, 1, 0];
  for (let i = 0; i < stations.length; i += 1) {
    const cur = stations[i];
    if (!cur) {
      continue;
    }
    const prev = stations[Math.max(0, i - 1)] ?? cur;
    const next = stations[Math.min(stations.length - 1, i + 1)] ?? cur;
    const tang = Vec.normalize(Vec.sub(next[0], prev[0])) ?? [0, 0, 1];
    const n1 = Vec.normalize(Vec.sub(refNormal, Vec.scale(tang, Vec.dot(refNormal, tang)))) ?? upFb;
    const n2 = Vec.normalize(Vec.cross(tang, n1)) ?? upFb;
    const vRow: Vec3[] = [];
    const nRow: Vec3[] = [];
    for (let s = 0; s <= sides; s += 1) {
      const th = (s / sides) * Math.PI * 2;
      const nDir = Vec.add(Vec.scale(n1, Math.cos(th)), Vec.scale(n2, Math.sin(th)));
      vRow.push(Vec.add(cur[0], Vec.scale(nDir, cur[1])));
      nRow.push(nDir);
    }
    rings.push(vRow);
    norms.push(nRow);
  }
  const zf: Vec3 = [0, 0, 0];
  for (let r = 0; r < rings.length - 1; r += 1) {
    emitTubeRingSegment(
      mb,
      rings[r],
      rings[r + 1],
      norms[r],
      norms[r + 1],
      sides,
      refNormal,
      matRole,
      zf,
    );
  }
}

export function emitExtrudedScissorBlade3D(
  mb: Cut3dMeshBuilder,
  a: Vec3,
  b: Vec3,
  planeNormal: Vec3,
  inPlaneDir: Vec3,
  rA: number,
  rB: number,
  halfThickM: number,
  reserveM: number,
  bellyBias: number,
  matRole: number,
  heat: number,
  alpha: number,
): void {
  const diff = Vec.sub(b, a);
  const len = Math.max(0.001, Vec.length(diff));
  const u = Vec.scale(diff, 1 / len);
  const gap = Math.min(len * 0.16, reserveM);
  const p0 = Vec.add(a, Vec.scale(u, gap));
  const span = Math.max(0.01, len - gap * 2);
  const pt = (t: number, lat: number): Vec3 =>
    Vec.add(Vec.add(p0, Vec.scale(u, span * t)), Vec.scale(inPlaneDir, lat));

  const zf: Vec3 = [0, 0, 1];
  const outline: ReadonlyArray<Vec3> = [
    pt(0.03, rA * 0.84),
    pt(0.28, Vec.lerp(rA, rB, 0.28) * (1.28 + bellyBias * 0.24)),
    pt(0.64, Vec.lerp(rA, rB, 0.64) * 1.16),
    pt(0.98, rB * 0.76),
    pt(0.96, -rB * 0.72),
    pt(0.52, -Vec.lerp(rA, rB, 0.52) * 0.84),
    pt(0.04, -rA * 0.78),
  ];

  const offPos = Vec.scale(planeNormal, halfThickM);
  const offNeg = Vec.scale(planeNormal, -halfThickM);
  const nNeg = Vec.scale(planeNormal, -1);
  const centerPos = Vec.add(pt(0.48, 0), offPos);
  const centerNeg = Vec.add(pt(0.48, 0), offNeg);

  for (let i = 0; i < outline.length; i += 1) {
    const cur = outline[i];
    const nxt = outline[(i + 1) % outline.length];
    if (!cur || !nxt) {
      continue;
    }
    const p1Pos = Vec.add(cur, offPos);
    const p2Pos = Vec.add(nxt, offPos);
    const p1Neg = Vec.add(cur, offNeg);
    const p2Neg = Vec.add(nxt, offNeg);
    mb.pushTri(
      centerPos,
      p1Pos,
      p2Pos,
      planeNormal,
      planeNormal,
      planeNormal,
      zf,
      zf,
      zf,
      matRole,
      heat,
      0,
      alpha,
    );
    mb.pushTri(centerNeg, p2Neg, p1Neg, nNeg, nNeg, nNeg, zf, zf, zf, matRole, heat, 0, alpha);
    mb.pushFlatQuad(p1Pos, p1Neg, p2Neg, p2Pos, zf, zf, zf, zf, matRole, heat, 1, alpha);
  }
}

export function emitWakeEchoBlades3D(
  mb: Cut3dMeshBuilder,
  pose: Pose,
  frame: TorsoFrame3D,
  echoes: ReadonlyArray<Pose>,
  muscles: MuscleActivationProfile,
  config: KineticCut3dConfig,
): void {
  const maxEchoes = Math.min(Math.round(config.wakeBlades), echoes.length);
  if (maxEchoes <= 0) {
    return;
  }
  const gain = config.tensionGain;
  const h = (v: number) => Ecorche.smoothstep(0.15, 0.85, v * gain);
  for (let i = 0; i < maxEchoes; i += 1) {
    const echo = echoes[i];
    if (!echo) {
      continue;
    }
    const alpha = (0.24 * (maxEchoes - i)) / (maxEchoes + 1);
    const limbs: ReadonlyArray<readonly [Vec3, Vec3, Vec3, number]> = [
      [echo.elbow_l, echo.hand_l, pose.hand_l, h(Math.max(muscles.upper[0], muscles.upper[2]))],
      [echo.elbow_r, echo.hand_r, pose.hand_r, h(Math.max(muscles.upper[1], muscles.upper[3]))],
      [echo.hip_l, echo.knee_l, pose.knee_l, h(Math.max(muscles.legs[0], muscles.legs[2]))],
      [echo.hip_r, echo.knee_r, pose.knee_r, h(Math.max(muscles.legs[1], muscles.legs[3]))],
    ];
    for (const [eA, eB, liveTip, heat] of limbs) {
      if (Vec.length(Vec.sub(liveTip, eB)) < 0.032) {
        continue;
      }
      const motionDir = Vec.normalize(Vec.sub(liveTip, eB)) ?? frame.torsoFwd;
      const limbDir = Vec.normalize(Vec.sub(eB, eA)) ?? [0, -1, 0];
      const bladeNormal = Vec.normalize(Vec.cross(limbDir, motionDir)) ?? frame.torsoRight;
      emitExtrudedScissorBlade3D(
        mb,
        eA,
        eB,
        bladeNormal,
        motionDir,
        0.028,
        0.02,
        0.0025,
        0.015,
        0.35,
        MAT_MUSCLE,
        Math.max(0.72, heat),
        alpha,
      );
    }
  }
}
