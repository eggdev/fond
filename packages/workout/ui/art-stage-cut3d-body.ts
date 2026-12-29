import type { Vec3 } from '@repo/workout/types/mannequin-core';
import * as Ecorche from '@repo/workout/ui/art-stage-cut3d-ecorche';
import type { FiberGroup, MusclePrim } from '@repo/workout/ui/art-stage-cut3d-ecorche';
import * as Cut3dRig from '@repo/workout/ui/art-stage-cut3d-rig';
import * as Cut3dWeights from '@repo/workout/ui/art-stage-cut3d-weights';
import type { SkinnedEcorcheMesh } from '@repo/workout/ui/art-stage-cut3d-weights';
import * as Vec from '@repo/workout/ui/mannequin-vec';

type GridSpec = {
  readonly minX: number;
  readonly minY: number;
  readonly minZ: number;
  readonly step: number;
  readonly nx: number;
  readonly ny: number;
  readonly nz: number;
  readonly strideX: number;
  readonly strideY: number;
};

type ActiveBlock = readonly [number, number, number, MusclePrim[]];

const BLOCK_SIZE = 4;

const CUBE_EDGES: ReadonlyArray<readonly [number, number]> = [
  [0, 1],
  [2, 3],
  [4, 5],
  [6, 7],
  [0, 2],
  [1, 3],
  [4, 6],
  [5, 7],
  [0, 4],
  [1, 5],
  [2, 6],
  [3, 7],
];

function fAt(arr: Float32Array, idx: number): number {
  return arr[idx] ?? 0;
}

function uAt(arr: Uint8Array, idx: number): number {
  return arr[idx] ?? 0;
}

function iAt(arr: Int32Array | ReadonlyArray<number>, idx: number): number {
  return arr[idx] ?? -1;
}

function cornerX(c: number): number {
  return c & 1;
}

function cornerY(c: number): number {
  return (c >> 1) & 1;
}

function cornerZ(c: number): number {
  return (c >> 2) & 1;
}

function evalSet(subset: ReadonlyArray<MusclePrim>, x: number, y: number, z: number): number {
  let d = 1e6;
  for (let i = 0; i < subset.length; i += 1) {
    const p = subset[i];
    if (!p) {
      continue;
    }
    const pd = Ecorche.evalPrim(p, x, y, z);
    d = i === 0 ? pd : Ecorche.smin(d, pd, p.blendK);
  }
  return d + Ecorche.anatomicalSulcusIndent(x, y, z);
}

function evalChannelAndGroup(
  subset: ReadonlyArray<MusclePrim>,
  x: number,
  y: number,
  z: number,
): readonly [number, FiberGroup] {
  if (x > 0.035 && y > 1.242 && y < 1.385 && Math.abs(z) < 0.155) {
    return [Ecorche.CH_CHEST, 'chest'];
  }
  let bestCh = Ecorche.CH_CORE;
  let bestFg: FiberGroup = 'abs';
  let bestD = 1e6;
  for (const p of subset) {
    if (p.channel === Ecorche.CH_ARMOR) {
      continue;
    }
    const pd = Ecorche.evalPrim(p, x, y, z);
    if (pd < bestD) {
      bestD = pd;
      bestCh = p.channel;
      bestFg = p.fiberGroup;
    }
  }
  if (bestD > 0.016) {
    return [Ecorche.CH_ARMOR, 'armor'];
  }
  return [bestCh, bestFg];
}

function refineCellVertex(
  sub: ReadonlyArray<MusclePrim>,
  initPos: Vec3,
  step: number,
): { readonly pos: Vec3; readonly nrm: Vec3; readonly ao: number } {
  let [vx, vy, vz] = initPos;
  const eps = 0.0025;
  for (let it = 0; it < 2; it += 1) {
    const f0 = evalSet(sub, vx, vy, vz);
    const gx = (evalSet(sub, vx + eps, vy, vz) - evalSet(sub, vx - eps, vy, vz)) / (2 * eps);
    const gy = (evalSet(sub, vx, vy + eps, vz) - evalSet(sub, vx, vy - eps, vz)) / (2 * eps);
    const gz = (evalSet(sub, vx, vy, vz + eps) - evalSet(sub, vx, vy, vz - eps)) / (2 * eps);
    const g2 = gx * gx + gy * gy + gz * gz;
    if (g2 > 1e-6) {
      const sStep = Vec.clamp(f0 / g2, -step * 0.45, step * 0.45);
      vx -= gx * sStep;
      vy -= gy * sStep;
      vz -= gz * sStep;
    }
  }
  const fxP = evalSet(sub, vx + eps, vy, vz);
  const fxM = evalSet(sub, vx - eps, vy, vz);
  const fyP = evalSet(sub, vx, vy + eps, vz);
  const fyM = evalSet(sub, vx, vy - eps, vz);
  const fzP = evalSet(sub, vx, vy, vz + eps);
  const fzM = evalSet(sub, vx, vy, vz - eps);
  const fC = evalSet(sub, vx, vy, vz);
  const nrm = Vec.normalize([fxP - fxM, fyP - fyM, fzP - fzM]) ?? [0, 1, 0];
  const lap = (fxP + fxM + fyP + fyM + fzP + fzM - 6 * fC) / (eps * eps);
  const ao = Vec.clamp(1 - Math.max(0, lap) * 0.011, 0.25, 1);
  return { pos: [vx, vy, vz], nrm, ao };
}

function blockOverlapsPrims(
  prims: ReadonlyArray<MusclePrim>,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
): MusclePrim[] {
  return prims.filter(
    (p) =>
      p.maxX >= x0 && p.minX <= x1 && p.maxY >= y0 && p.minY <= y1 && p.maxZ >= z0 && p.minZ <= z1,
  );
}

function collectActiveBlocks(prims: ReadonlyArray<MusclePrim>, g: GridSpec): ActiveBlock[] {
  const active: ActiveBlock[] = [];
  const band = BLOCK_SIZE * g.step * 1.2;
  const nbx = Math.ceil(g.nx / BLOCK_SIZE);
  const nby = Math.ceil(g.ny / BLOCK_SIZE);
  const nbz = Math.ceil(g.nz / BLOCK_SIZE);
  for (let bx = 0; bx < nbx; bx += 1) {
    const x0 = g.minX + bx * BLOCK_SIZE * g.step - g.step;
    const x1 = g.minX + (bx + 1) * BLOCK_SIZE * g.step + g.step;
    for (let by = 0; by < nby; by += 1) {
      const y0 = g.minY + by * BLOCK_SIZE * g.step - g.step;
      const y1 = g.minY + (by + 1) * BLOCK_SIZE * g.step + g.step;
      for (let bz = 0; bz < nbz; bz += 1) {
        const z0 = g.minZ + bz * BLOCK_SIZE * g.step - g.step;
        const z1 = g.minZ + (bz + 1) * BLOCK_SIZE * g.step + g.step;
        const sub = blockOverlapsPrims(prims, x0, x1, y0, y1, z0, z1);
        if (
          sub.length > 0 &&
          Math.abs(evalSet(sub, (x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5)) <= band
        ) {
          active.push([bx, by, bz, sub]);
        }
      }
    }
  }
  return active;
}

function evaluateActiveGrid(
  activeBlocks: ReadonlyArray<ActiveBlock>,
  g: GridSpec,
): { readonly sdf: Float32Array; readonly evaluated: Uint8Array } {
  const total = g.nx * g.ny * g.nz;
  const sdf = new Float32Array(total).fill(1);
  const evaluated = new Uint8Array(total);
  for (const [bx, by, bz, sub] of activeBlocks) {
    const xMax = Math.min(g.nx - 1, (bx + 1) * BLOCK_SIZE + 1);
    const yMax = Math.min(g.ny - 1, (by + 1) * BLOCK_SIZE + 1);
    const zMax = Math.min(g.nz - 1, (bz + 1) * BLOCK_SIZE + 1);
    for (let ix = Math.max(0, bx * BLOCK_SIZE); ix <= xMax; ix += 1) {
      const x = g.minX + ix * g.step;
      for (let iy = Math.max(0, by * BLOCK_SIZE); iy <= yMax; iy += 1) {
        const y = g.minY + iy * g.step;
        for (let iz = Math.max(0, bz * BLOCK_SIZE); iz <= zMax; iz += 1) {
          const idx = ix * g.strideX + iy * g.strideY + iz;
          if (uAt(evaluated, idx) === 0) {
            evaluated[idx] = 1;
            sdf[idx] = evalSet(sub, x, y, g.minZ + iz * g.step);
          }
        }
      }
    }
  }
  return { sdf, evaluated };
}

function sampleCellCrossing(
  ix: number,
  iy: number,
  iz: number,
  g: GridSpec,
  evaluated: Uint8Array,
  sdf: Float32Array,
  vals: Float32Array,
): Vec3 | null {
  let mask = 0;
  for (let c = 0; c < 8; c += 1) {
    const gIdx = (ix + cornerX(c)) * g.strideX + (iy + cornerY(c)) * g.strideY + (iz + cornerZ(c));
    if (uAt(evaluated, gIdx) === 0) {
      return null;
    }
    const v = fAt(sdf, gIdx);
    vals[c] = v;
    if (v < 0) {
      mask |= 1 << c;
    }
  }
  if (mask === 0 || mask === 255) {
    return null;
  }
  let sx = 0;
  let sy = 0;
  let sz = 0;
  let ec = 0;
  for (const [e0, e1] of CUBE_EDGES) {
    const v0 = fAt(vals, e0);
    const v1 = fAt(vals, e1);
    if (v0 < 0 !== v1 < 0) {
      const t = v0 / (v0 - v1);
      sx += g.minX + (ix + Vec.lerp(cornerX(e0), cornerX(e1), t)) * g.step;
      sy += g.minY + (iy + Vec.lerp(cornerY(e0), cornerY(e1), t)) * g.step;
      sz += g.minZ + (iz + Vec.lerp(cornerZ(e0), cornerZ(e1), t)) * g.step;
      ec += 1;
    }
  }
  return ec > 0 ? [sx / ec, sy / ec, sz / ec] : null;
}

function extractSurfaceVertices(
  activeBlocks: ReadonlyArray<ActiveBlock>,
  g: GridSpec,
  evaluated: Uint8Array,
  sdf: Float32Array,
) {
  const cellVert = new Int32Array(g.nx * g.ny * g.nz).fill(-1);
  const posList: number[] = [];
  const nrmList: number[] = [];
  const aoArmorList: number[] = [];
  const chList: number[] = [];
  const fibList: number[] = [];
  const vals = new Float32Array(8);

  for (const [bx, by, bz, sub] of activeBlocks) {
    const xEnd = Math.min(g.nx - 2, (bx + 1) * BLOCK_SIZE - 1);
    const yEnd = Math.min(g.ny - 2, (by + 1) * BLOCK_SIZE - 1);
    const zEnd = Math.min(g.nz - 2, (bz + 1) * BLOCK_SIZE - 1);
    for (let ix = bx * BLOCK_SIZE; ix <= xEnd; ix += 1) {
      for (let iy = by * BLOCK_SIZE; iy <= yEnd; iy += 1) {
        for (let iz = bz * BLOCK_SIZE; iz <= zEnd; iz += 1) {
          const init = sampleCellCrossing(ix, iy, iz, g, evaluated, sdf, vals);
          if (!init) {
            continue;
          }
          const ref = refineCellVertex(sub, init, g.step);
          const armor = Ecorche.evalSmoothArmorMask(ref.pos[0], ref.pos[1], ref.pos[2]);
          const [ch, fg] = evalChannelAndGroup(sub, ref.pos[0], ref.pos[1], ref.pos[2]);
          const [fu, fv] = Cut3dRig.computeFiberUV(fg, ref.pos[0], ref.pos[1], ref.pos[2]);
          cellVert[ix * g.strideX + iy * g.strideY + iz] = posList.length / 3;
          posList.push(ref.pos[0], ref.pos[1], ref.pos[2]);
          nrmList.push(ref.nrm[0], ref.nrm[1], ref.nrm[2]);
          aoArmorList.push(Vec.lerp(ref.ao, 1, armor * 0.78), armor);
          chList.push(ch);
          fibList.push(fu, fv, 1);
        }
      }
    }
  }
  return { cellVert, posList, nrmList, aoArmorList, chList, fibList };
}

function pushCrossingQuad(
  indices: number[],
  c0: number,
  c1: number,
  c2: number,
  c3: number,
  flip: boolean,
): void {
  if (c0 < 0 || c1 < 0 || c2 < 0 || c3 < 0) {
    return;
  }
  if (flip) {
    indices.push(c0, c2, c1, c0, c3, c2);
  } else {
    indices.push(c0, c1, c2, c0, c2, c3);
  }
}

function checkCellEdges(
  indices: number[],
  ix: number,
  iy: number,
  iz: number,
  g: GridSpec,
  evaluated: Uint8Array,
  sdf: Float32Array,
  cellVert: Int32Array,
): void {
  const g0 = ix * g.strideX + iy * g.strideY + iz;
  if (uAt(evaluated, g0) === 0) {
    return;
  }
  const s0 = fAt(sdf, g0) < 0;
  const cSelf = iAt(cellVert, g0);
  const gx = g0 + g.strideX;
  const gy = g0 + g.strideY;
  const gz = g0 + 1;

  if (uAt(evaluated, gx) !== 0 && fAt(sdf, gx) < 0 !== s0) {
    pushCrossingQuad(
      indices,
      iAt(cellVert, ix * g.strideX + (iy - 1) * g.strideY + (iz - 1)),
      iAt(cellVert, ix * g.strideX + iy * g.strideY + (iz - 1)),
      cSelf,
      iAt(cellVert, ix * g.strideX + (iy - 1) * g.strideY + iz),
      s0,
    );
  }
  if (uAt(evaluated, gy) !== 0 && fAt(sdf, gy) < 0 !== s0) {
    pushCrossingQuad(
      indices,
      iAt(cellVert, (ix - 1) * g.strideX + iy * g.strideY + (iz - 1)),
      iAt(cellVert, (ix - 1) * g.strideX + iy * g.strideY + iz),
      cSelf,
      iAt(cellVert, ix * g.strideX + iy * g.strideY + (iz - 1)),
      s0,
    );
  }
  if (uAt(evaluated, gz) !== 0 && fAt(sdf, gz) < 0 !== s0) {
    pushCrossingQuad(
      indices,
      iAt(cellVert, (ix - 1) * g.strideX + (iy - 1) * g.strideY + iz),
      iAt(cellVert, ix * g.strideX + (iy - 1) * g.strideY + iz),
      cSelf,
      iAt(cellVert, (ix - 1) * g.strideX + iy * g.strideY + iz),
      s0,
    );
  }
}

function emitSurfaceQuads(
  g: GridSpec,
  evaluated: Uint8Array,
  sdf: Float32Array,
  cellVert: Int32Array,
): Uint32Array {
  const indices: number[] = [];
  for (let ix = 1; ix < g.nx - 1; ix += 1) {
    for (let iy = 1; iy < g.ny - 1; iy += 1) {
      for (let iz = 1; iz < g.nz - 1; iz += 1) {
        checkCellEdges(indices, ix, iy, iz, g, evaluated, sdf, cellVert);
      }
    }
  }
  return new Uint32Array(indices);
}

let cachedMesh: SkinnedEcorcheMesh | null = null;

export function getSkinnedEcorcheMesh(): SkinnedEcorcheMesh {
  if (cachedMesh !== null) {
    return cachedMesh;
  }
  const step = 0.0125;
  const minX = -0.22;
  const minY = -0.02;
  const minZ = -0.72;
  const nx = Math.ceil((0.24 - minX) / step) + 1;
  const ny = Math.ceil((1.78 - minY) / step) + 1;
  const nz = Math.ceil((0.72 - minZ) / step) + 1;
  const g: GridSpec = { minX, minY, minZ, step, nx, ny, nz, strideX: ny * nz, strideY: nz };

  const activeBlocks = collectActiveBlocks(Ecorche.buildAnatomicalPrims(), g);
  const { sdf, evaluated } = evaluateActiveGrid(activeBlocks, g);
  const raw = extractSurfaceVertices(activeBlocks, g, evaluated, sdf);
  const indices = emitSurfaceQuads(g, evaluated, sdf, raw.cellVert);

  const vCount = raw.posList.length / 3;
  const restPos = new Float32Array(raw.posList);
  const restNrm = new Float32Array(raw.nrmList);
  const fiberSeam = new Float32Array(raw.fibList);
  Cut3dWeights.relaxVerticesAndSeam(restPos, restNrm, fiberSeam, raw.chList, indices);

  const rawCh = new Float32Array(vCount * Ecorche.NUM_CHANNELS);
  for (let i = 0; i < vCount; i += 1) {
    const ch = Math.max(0, iAt(raw.chList, i));
    rawCh[i * Ecorche.NUM_CHANNELS + ch] = 1;
  }
  const [musIdx, musWgt] = Cut3dWeights.packTopWeights(
    Cut3dWeights.smoothMultiWeights(rawCh, vCount, Ecorche.NUM_CHANNELS, indices, 3),
    vCount,
    Ecorche.NUM_CHANNELS,
    3,
  );
  const [boneIdx, boneWgt] = Cut3dWeights.packTopWeights(
    Cut3dWeights.smoothMultiWeights(
      Cut3dWeights.assignRawBoneWeights(restPos, vCount),
      vCount,
      Cut3dRig.NUM_BONES,
      indices,
      2,
    ),
    vCount,
    Cut3dRig.NUM_BONES,
    4,
  );

  cachedMesh = {
    vertexCount: vCount,
    restPos,
    restNrm,
    fiberSeam,
    aoArmor: new Float32Array(raw.aoArmorList),
    boneIdx,
    boneWgt,
    musIdx,
    musWgt,
    indices,
  };
  return cachedMesh;
}
