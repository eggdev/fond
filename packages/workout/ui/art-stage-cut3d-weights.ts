import type { Vec3 } from '@repo/workout/types/mannequin-core';
import * as Ecorche from '@repo/workout/ui/art-stage-cut3d-ecorche';
import * as Cut3dLimbs from '@repo/workout/ui/art-stage-cut3d-limbs';
import * as Cut3dRig from '@repo/workout/ui/art-stage-cut3d-rig';
import * as Vec from '@repo/workout/ui/mannequin-vec';

export type SkinnedEcorcheMesh = {
  readonly vertexCount: number;
  readonly restPos: Float32Array;
  readonly restNrm: Float32Array;
  readonly fiberSeam: Float32Array;
  readonly aoArmor: Float32Array;
  readonly boneIdx: Float32Array;
  readonly boneWgt: Float32Array;
  readonly musIdx: Float32Array;
  readonly musWgt: Float32Array;
  readonly indices: Uint32Array;
};

const REST_HAND_L = Cut3dLimbs.computeRestHandLandmarks(Ecorche.REST_POSE, 'l');
const REST_HAND_R = Cut3dLimbs.computeRestHandLandmarks(Ecorche.REST_POSE, 'r');
const LEFT_BONES = new Set([4, 5, 8, 9, 10, 14, 15, 16, 17]);
const RIGHT_BONES = new Set([6, 7, 11, 12, 13, 18, 19, 20, 21]);

function fAt(arr: Float32Array, idx: number): number {
  return arr[idx] ?? 0;
}

function uAt(arr: Uint32Array | Uint16Array, idx: number): number {
  return arr[idx] ?? 0;
}

function iAt(arr: ReadonlyArray<number>, idx: number): number {
  return arr[idx] ?? -1;
}

function accumTriangleWeights(
  cur: Float32Array,
  next: Float32Array,
  cnt: Float32Array,
  channels: number,
  a: number,
  b: number,
  c: number,
): void {
  for (let ch = 0; ch < channels; ch += 1) {
    const t =
      fAt(cur, a * channels + ch) + fAt(cur, b * channels + ch) + fAt(cur, c * channels + ch);
    next[a * channels + ch] = fAt(next, a * channels + ch) + t;
    next[b * channels + ch] = fAt(next, b * channels + ch) + t;
    next[c * channels + ch] = fAt(next, c * channels + ch) + t;
  }
  cnt[a] = fAt(cnt, a) + 3;
  cnt[b] = fAt(cnt, b) + 3;
  cnt[c] = fAt(cnt, c) + 3;
}

export function smoothMultiWeights(
  weights: Float32Array,
  vCount: number,
  channels: number,
  idx: Uint32Array,
  passes: number,
): Float32Array {
  let cur = weights;
  for (let pass = 0; pass < passes; pass += 1) {
    const next = new Float32Array(vCount * channels);
    const cnt = new Float32Array(vCount);
    for (let i = 0; i < idx.length; i += 3) {
      accumTriangleWeights(cur, next, cnt, channels, uAt(idx, i), uAt(idx, i + 1), uAt(idx, i + 2));
    }
    for (let v = 0; v < vCount; v += 1) {
      const inv = 1 / Math.max(1, fAt(cnt, v));
      for (let ch = 0; ch < channels; ch += 1) {
        next[v * channels + ch] = fAt(next, v * channels + ch) * inv;
      }
    }
    cur = next;
  }
  return cur;
}

function segDistSq(p: Vec3, a: Vec3, b: Vec3): number {
  const ab = Vec.sub(b, a);
  const ap = Vec.sub(p, a);
  const t = Vec.clamp(Vec.dot(ap, ab) / Math.max(1e-6, Vec.dot(ab, ab)), 0, 1);
  const d = Vec.sub(ap, Vec.scale(ab, t));
  return Vec.dot(d, d);
}

function evalHandDigitGate(
  b: number,
  du: number,
  isThumbBranch: boolean,
  bones: readonly [number, number, number, number, number],
): number {
  const [palmBone, proxFingerBone, distFingerBone, thumbBone, foreBone] = bones;
  if (b === thumbBone) {
    return isThumbBranch ? 2.6 : 0;
  }
  if (b === distFingerBone) {
    return isThumbBranch || du < 0.088 ? 0 : Ecorche.smoothstep(0.088, 0.108, du) * 2.5;
  }
  if (b === proxFingerBone) {
    if (isThumbBranch || du < 0.054) {
      return 0;
    }
    return Ecorche.smoothstep(0.054, 0.076, du) * Ecorche.smoothstep(0.118, 0.092, du) * 2.3;
  }
  if (b === palmBone) {
    if (isThumbBranch && du > 0.036) {
      return 0.12;
    }
    return Ecorche.smoothstep(-0.025, 0.015, du) * Ecorche.smoothstep(0.086, 0.058, du) * 2;
  }
  if (b === foreBone) {
    return Ecorche.smoothstep(0.032, -0.018, du);
  }
  return 1;
}

function handTerritoryMultiplier(b: number, p: Vec3): number {
  const isLeft = p[2] < -0.43 && p[1] < 1.14;
  const isRight = p[2] > 0.43 && p[1] < 1.14;
  if (!isLeft && !isRight) {
    return b >= 14 ? 0 : 1;
  }
  const h = isLeft ? REST_HAND_L : REST_HAND_R;
  const rel = Vec.sub(p, h.wrist);
  const du = Vec.dot(rel, h.u);
  const dr = Vec.dot(rel, h.radial);
  const dp = Vec.dot(rel, h.palmN);
  const idxBase = Vec.add(h.knuckles, Vec.scale(h.radial, 0.0195));
  const idxTip = Vec.add(h.fingerTip, Vec.scale(h.radial, 0.02));
  const dThumb2 = segDistSq(p, h.thumbCmc, h.thumbTip);
  const dIdx2 = segDistSq(p, idxBase, idxTip);
  const isThumbBranch =
    du > 0.008 && du < 0.076 && dr > 0.021 && dp > -0.007 && dThumb2 + 0.00004 < dIdx2;
  return evalHandDigitGate(
    b,
    du,
    isThumbBranch,
    isLeft ? [14, 15, 16, 17, 5] : [18, 19, 20, 21, 7],
  );
}

function boneAllowedForVertex(b: number, p: Vec3): boolean {
  if (LEFT_BONES.has(b) && p[2] > 0.01) {
    return false;
  }
  if (RIGHT_BONES.has(b) && p[2] < -0.01) {
    return false;
  }
  return true;
}

export function assignRawBoneWeights(pos: Float32Array, vCount: number): Float32Array {
  const numBones = Cut3dRig.NUM_BONES;
  const raw = new Float32Array(vCount * numBones);
  for (let i = 0; i < vCount; i += 1) {
    const p: Vec3 = [fAt(pos, i * 3), fAt(pos, i * 3 + 1), fAt(pos, i * 3 + 2)];
    for (let b = 0; b < numBones; b += 1) {
      const seg = Cut3dRig.BONE_SEGS[b];
      if (!seg || !boneAllowedForVertex(b, p)) {
        continue;
      }
      const gate = handTerritoryMultiplier(b, p);
      if (gate <= 1e-4) {
        continue;
      }
      const ab = Vec.sub(seg[1], seg[0]);
      const ap = Vec.sub(p, seg[0]);
      const t = Vec.clamp(Vec.dot(ap, ab) / Math.max(1e-6, Vec.dot(ab, ab)), 0, 1);
      const diff = Vec.sub(ap, Vec.scale(ab, t));
      const d2 = Vec.dot(diff, diff);
      raw[i * numBones + b] = (gate * Math.exp(-d2 / (seg[2] * seg[2] * 0.82))) / (d2 + 0.00055);
    }
  }
  return raw;
}

export function packTopWeights(
  smoothed: Float32Array,
  vCount: number,
  totalCh: number,
  topK: number,
): readonly [Float32Array, Float32Array] {
  const outIdx = new Float32Array(vCount * topK);
  const outWgt = new Float32Array(vCount * topK);
  for (let i = 0; i < vCount; i += 1) {
    const pairs: (readonly [number, number])[] = [];
    for (let ch = 0; ch < totalCh; ch += 1) {
      pairs.push([ch, fAt(smoothed, i * totalCh + ch)]);
    }
    pairs.sort((x, y) => y[1] - x[1]);
    let sum = 0;
    for (let k = 0; k < topK; k += 1) {
      sum += pairs[k]?.[1] ?? 0;
    }
    const inv = sum > 1e-5 ? 1 / sum : 0;
    for (let k = 0; k < topK; k += 1) {
      const pair = pairs[k];
      outIdx[i * topK + k] = pair ? pair[0] : 0;
      outWgt[i * topK + k] = pair ? pair[1] * inv : 0;
    }
  }
  return [outIdx, outWgt];
}

export function relaxVerticesAndSeam(
  restPos: Float32Array,
  restNrm: Float32Array,
  fiberSeam: Float32Array,
  chList: ReadonlyArray<number>,
  indices: Uint32Array,
): void {
  const vCount = restPos.length / 3;
  const sum = new Float32Array(vCount * 3);
  const deg = new Uint16Array(vCount);
  let seam = new Float32Array(vCount).fill(1);

  const addNeighbor = (u: number, v: number) => {
    sum[u * 3] = fAt(sum, u * 3) + fAt(restPos, v * 3);
    sum[u * 3 + 1] = fAt(sum, u * 3 + 1) + fAt(restPos, v * 3 + 1);
    sum[u * 3 + 2] = fAt(sum, u * 3 + 2) + fAt(restPos, v * 3 + 2);
    deg[u] = uAt(deg, u) + 1;
  };

  for (let i = 0; i < indices.length; i += 3) {
    const a = uAt(indices, i);
    const b = uAt(indices, i + 1);
    const c = uAt(indices, i + 2);
    if (iAt(chList, a) !== iAt(chList, b) || iAt(chList, b) !== iAt(chList, c)) {
      seam[a] = 0;
      seam[b] = 0;
      seam[c] = 0;
    }
    addNeighbor(a, b);
    addNeighbor(b, c);
    addNeighbor(c, a);
  }

  for (let i = 0; i < vCount; i += 1) {
    const invD = 1 / Math.max(1, uAt(deg, i));
    const p0 = fAt(restPos, i * 3);
    const p1 = fAt(restPos, i * 3 + 1);
    const p2 = fAt(restPos, i * 3 + 2);
    const dx = fAt(sum, i * 3) * invD - p0;
    const dy = fAt(sum, i * 3 + 1) * invD - p1;
    const dz = fAt(sum, i * 3 + 2) * invD - p2;
    const nx0 = fAt(restNrm, i * 3);
    const ny0 = fAt(restNrm, i * 3 + 1);
    const nz0 = fAt(restNrm, i * 3 + 2);
    const dn = dx * nx0 + dy * ny0 + dz * nz0;
    restPos[i * 3] = p0 + (dx - nx0 * dn) * 0.52 + nx0 * dn * 0.16;
    restPos[i * 3 + 1] = p1 + (dy - ny0 * dn) * 0.52 + ny0 * dn * 0.16;
    restPos[i * 3 + 2] = p2 + (dz - nz0 * dn) * 0.52 + nz0 * dn * 0.16;
  }

  for (let pass = 0; pass < 2; pass += 1) {
    const next = new Float32Array(seam);
    for (let i = 0; i < indices.length; i += 3) {
      const a = uAt(indices, i);
      const b = uAt(indices, i + 1);
      const c = uAt(indices, i + 2);
      const m = Math.min(fAt(seam, a), fAt(seam, b), fAt(seam, c)) + 0.45;
      next[a] = Math.min(fAt(next, a), m);
      next[b] = Math.min(fAt(next, b), m);
      next[c] = Math.min(fAt(next, c), m);
    }
    seam = next;
  }
  for (let i = 0; i < vCount; i += 1) {
    fiberSeam[i * 3 + 2] = fAt(seam, i);
  }
}

/** CPU 4-bone Linear Blend Skinning pass for Canvas 2D software Z-buffer rendering. */
export function skinMeshOnCpu(
  mesh: SkinnedEcorcheMesh,
  boneRows: Float32Array,
  channelHeat: Float32Array,
  outPos: Float32Array,
  outNrm: Float32Array,
  outHeat: Float32Array,
): void {
  const { vertexCount, restPos, restNrm, boneIdx, boneWgt, musIdx, musWgt } = mesh;
  for (let i = 0; i < vertexCount; i += 1) {
    const px = fAt(restPos, i * 3);
    const py = fAt(restPos, i * 3 + 1);
    const pz = fAt(restPos, i * 3 + 2);
    const nx = fAt(restNrm, i * 3);
    const ny = fAt(restNrm, i * 3 + 1);
    const nz = fAt(restNrm, i * 3 + 2);
    let sx = 0;
    let sy = 0;
    let sz = 0;
    let snx = 0;
    let sny = 0;
    let snz = 0;
    for (let k = 0; k < 4; k += 1) {
      const w = fAt(boneWgt, i * 4 + k);
      if (w <= 1e-4) {
        continue;
      }
      const o = Math.round(fAt(boneIdx, i * 4 + k)) * 12;
      sx +=
        w *
        (fAt(boneRows, o) * px +
          fAt(boneRows, o + 1) * py +
          fAt(boneRows, o + 2) * pz +
          fAt(boneRows, o + 3));
      sy +=
        w *
        (fAt(boneRows, o + 4) * px +
          fAt(boneRows, o + 5) * py +
          fAt(boneRows, o + 6) * pz +
          fAt(boneRows, o + 7));
      sz +=
        w *
        (fAt(boneRows, o + 8) * px +
          fAt(boneRows, o + 9) * py +
          fAt(boneRows, o + 10) * pz +
          fAt(boneRows, o + 11));
      snx += w * (fAt(boneRows, o) * nx + fAt(boneRows, o + 1) * ny + fAt(boneRows, o + 2) * nz);
      sny +=
        w * (fAt(boneRows, o + 4) * nx + fAt(boneRows, o + 5) * ny + fAt(boneRows, o + 6) * nz);
      snz +=
        w * (fAt(boneRows, o + 8) * nx + fAt(boneRows, o + 9) * ny + fAt(boneRows, o + 10) * nz);
    }
    const invN = 1 / Math.max(1e-6, Math.hypot(snx, sny, snz));
    outPos[i * 3] = sx;
    outPos[i * 3 + 1] = sy;
    outPos[i * 3 + 2] = sz;
    outNrm[i * 3] = snx * invN;
    outNrm[i * 3 + 1] = sny * invN;
    outNrm[i * 3 + 2] = snz * invN;

    const m0 = Math.round(fAt(musIdx, i * 3));
    const m1 = Math.round(fAt(musIdx, i * 3 + 1));
    const m2 = Math.round(fAt(musIdx, i * 3 + 2));
    outHeat[i] = Vec.clamp(
      fAt(channelHeat, m0) * fAt(musWgt, i * 3) +
        fAt(channelHeat, m1) * fAt(musWgt, i * 3 + 1) +
        fAt(channelHeat, m2) * fAt(musWgt, i * 3 + 2),
      0,
      1,
    );
  }
}
