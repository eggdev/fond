import type { Vec3 } from '@repo/workout/types/mannequin-core';
import * as Ecorche from '@repo/workout/ui/art-stage-cut3d-ecorche';
import * as Cut3dShade from '@repo/workout/ui/art-stage-cut3d-shade';
import type { SkinnedEcorcheMesh } from '@repo/workout/ui/art-stage-cut3d-weights';
import type { Cut3dMeshBuilder } from '@repo/workout/ui/art-stage-mesh-geo';
import type { PerspectiveCamera3D } from '@repo/workout/ui/art-stage-webgl-scene';
import type { KineticCut3dConfig } from '@repo/workout/ui/kinetic-cut3d-config';
import * as Vec from '@repo/workout/ui/mannequin-vec';

export type RasterScratchBuffers = {
  readonly zBuf: Float32Array;
  readonly skPos: Float32Array;
  readonly skNrm: Float32Array;
  readonly skHeat: Float32Array;
  readonly scrX: Float32Array;
  readonly scrY: Float32Array;
  readonly invW: Float32Array;
};

function fAt(arr: Float32Array, idx: number): number {
  return arr[idx] ?? 0;
}

function uAt(arr: Uint32Array, idx: number): number {
  return arr[idx] ?? 0;
}

export function projectSkinnedVertices(
  vCount: number,
  bufs: RasterScratchBuffers,
  vp: Float32Array,
  rw: number,
  rh: number,
): void {
  const { skPos, scrX, scrY, invW } = bufs;
  const vp0 = fAt(vp, 0);
  const vp1 = fAt(vp, 1);
  const vp3 = fAt(vp, 3);
  const vp4 = fAt(vp, 4);
  const vp5 = fAt(vp, 5);
  const vp7 = fAt(vp, 7);
  const vp8 = fAt(vp, 8);
  const vp9 = fAt(vp, 9);
  const vp11 = fAt(vp, 11);
  const vp12 = fAt(vp, 12);
  const vp13 = fAt(vp, 13);
  const vp15 = fAt(vp, 15);
  for (let i = 0; i < vCount; i += 1) {
    const px = fAt(skPos, i * 3);
    const py = fAt(skPos, i * 3 + 1);
    const pz = fAt(skPos, i * 3 + 2);
    const cw = vp3 * px + vp7 * py + vp11 * pz + vp15;
    if (cw <= 0.2) {
      invW[i] = -1;
      continue;
    }
    const iw = 1 / cw;
    invW[i] = iw;
    scrX[i] = ((vp0 * px + vp4 * py + vp8 * pz + vp12) * iw * 0.5 + 0.5) * rw;
    scrY[i] = (0.5 - (vp1 * px + vp5 * py + vp9 * pz + vp13) * iw * 0.5) * rh;
  }
}

function computeTriFlatNormal(
  skPos: Float32Array,
  i0: number,
  i1: number,
  i2: number,
  avgN: Vec3,
  chisel: number,
): Vec3 {
  if (chisel <= 0.01) {
    return avgN;
  }
  const p0x = fAt(skPos, i0 * 3);
  const p0y = fAt(skPos, i0 * 3 + 1);
  const p0z = fAt(skPos, i0 * 3 + 2);
  const e1x = fAt(skPos, i1 * 3) - p0x;
  const e1y = fAt(skPos, i1 * 3 + 1) - p0y;
  const e1z = fAt(skPos, i1 * 3 + 2) - p0z;
  const e2x = fAt(skPos, i2 * 3) - p0x;
  const e2y = fAt(skPos, i2 * 3 + 1) - p0y;
  const e2z = fAt(skPos, i2 * 3 + 2) - p0z;
  const cx = e1y * e2z - e1z * e2y;
  const cy = e1z * e2x - e1x * e2z;
  const cz = e1x * e2y - e1y * e2x;
  const sgn = cx * avgN[0] + cy * avgN[1] + cz * avgN[2] < 0 ? -1 : 1;
  const invF = sgn / Math.max(1e-6, Math.hypot(cx, cy, cz));
  return [cx * invF, cy * invF, cz * invF];
}

type BodyTriCtx = {
  readonly pixels: Uint8ClampedArray;
  readonly bufs: RasterScratchBuffers;
  readonly rw: number;
  readonly mesh: SkinnedEcorcheMesh;
  readonly config: KineticCut3dConfig;
  readonly cutPhase: number;
  readonly sliceMode: boolean;
  readonly chisel: number;
  readonly i0: number;
  readonly i1: number;
  readonly i2: number;
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
  readonly invArea: number;
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  readonly viewDir: Vec3;
  readonly flatN: Vec3;
  readonly fw: number;
};

function scanBodyTriangle(tc: BodyTriCtx): void {
  const { pixels, bufs, rw, mesh, config, cutPhase, sliceMode, chisel, i0, i1, i2 } = tc;
  const { x0, y0, x1, y1, x2, y2, invArea, minX, maxX, minY, maxY, viewDir, flatN, fw } = tc;
  const { fiberSeam, aoArmor } = mesh;
  const { zBuf, skNrm, skHeat, invW } = bufs;
  const iw0 = fAt(invW, i0);
  const iw1 = fAt(invW, i1);
  const iw2 = fAt(invW, i2);

  for (let py = minY; py <= maxY; py += 1) {
    const sy = py + 0.5;
    for (let px = minX; px <= maxX; px += 1) {
      const sx = px + 0.5;
      const w0 = ((x1 - sx) * (y2 - sy) - (y1 - sy) * (x2 - sx)) * invArea;
      const w1 = ((x2 - sx) * (y0 - sy) - (y2 - sy) * (x0 - sx)) * invArea;
      const w2 = 1 - w0 - w1;
      const z = w0 * iw0 + w1 * iw1 + w2 * iw2;
      const zIdx = py * rw + px;
      if (w0 < -1e-4 || w1 < -1e-4 || w2 < -1e-4 || z <= fAt(zBuf, zIdx)) {
        continue;
      }

      const armor = Ecorche.smoothstep(
        0.35,
        0.65,
        w0 * fAt(aoArmor, i0 * 2 + 1) +
          w1 * fAt(aoArmor, i1 * 2 + 1) +
          w2 * fAt(aoArmor, i2 * 2 + 1),
      );
      const rawHeat = w0 * fAt(skHeat, i0) + w1 * fAt(skHeat, i1) + w2 * fAt(skHeat, i2);
      const fire = Ecorche.smoothstep(0.3, 0.72, rawHeat);
      const fv =
        w0 * fAt(fiberSeam, i0 * 3 + 1) +
        w1 * fAt(fiberSeam, i1 * 3 + 1) +
        w2 * fAt(fiberSeam, i2 * 3 + 1);
      let cutBevel = 0;
      if (sliceMode && fire > 0.25 && armor < 0.35) {
        const rawPh = fv * 13 * config.plateThickness - cutPhase;
        const ph = rawPh - Math.floor(rawPh);
        const slotW = Vec.clamp(0.25 * config.reserveGap * fire, 0.06, 0.46);
        if (ph < slotW) {
          continue;
        }
        if (ph < slotW + 0.1 || ph > 0.92) {
          cutBevel = 1;
        }
      }

      zBuf[zIdx] = z;
      const snx = Vec.lerp(
        w0 * fAt(skNrm, i0 * 3) + w1 * fAt(skNrm, i1 * 3) + w2 * fAt(skNrm, i2 * 3),
        flatN[0],
        chisel,
      );
      const sny = Vec.lerp(
        w0 * fAt(skNrm, i0 * 3 + 1) + w1 * fAt(skNrm, i1 * 3 + 1) + w2 * fAt(skNrm, i2 * 3 + 1),
        flatN[1],
        chisel,
      );
      const snz = Vec.lerp(
        w0 * fAt(skNrm, i0 * 3 + 2) + w1 * fAt(skNrm, i1 * 3 + 2) + w2 * fAt(skNrm, i2 * 3 + 2),
        flatN[2],
        chisel,
      );
      const invSn = 1 / Math.max(1e-6, Math.hypot(snx, sny, snz));
      const [cr, cg, cb] = Cut3dShade.shadeBodyPixelRgb({
        nx: snx * invSn,
        ny: sny * invSn,
        nz: snz * invSn,
        vx: viewDir[0],
        vy: viewDir[1],
        vz: viewDir[2],
        ao: w0 * fAt(aoArmor, i0 * 2) + w1 * fAt(aoArmor, i1 * 2) + w2 * fAt(aoArmor, i2 * 2),
        armor,
        heat: rawHeat,
        fire,
        cutBevel,
        fu: w0 * fAt(fiberSeam, i0 * 3) + w1 * fAt(fiberSeam, i1 * 3) + w2 * fAt(fiberSeam, i2 * 3),
        fv,
        seam: Vec.clamp(
          w0 * fAt(fiberSeam, i0 * 3 + 2) +
            w1 * fAt(fiberSeam, i1 * 3 + 2) +
            w2 * fAt(fiberSeam, i2 * 3 + 2),
          0,
          1,
        ),
        fw,
        config,
      });
      const pOff = zIdx * 4;
      pixels[pOff] = cr;
      pixels[pOff + 1] = cg;
      pixels[pOff + 2] = cb;
    }
  }
}

export function rasterizeSkinnedBody(
  pixels: Uint8ClampedArray,
  bufs: RasterScratchBuffers,
  rw: number,
  rh: number,
  mesh: SkinnedEcorcheMesh,
  cam: PerspectiveCamera3D,
  config: KineticCut3dConfig,
  cutPhase: number,
): void {
  const { indices, fiberSeam } = mesh;
  const { skPos, skNrm, scrX, scrY, invW } = bufs;
  const sliceMode =
    config.mode === 'laminae-3d' || (config.mode === 'studio-clay' && config.reserveGap > 1.05);
  const chisel = Vec.clamp(config.facetChisel, 0, 1);

  for (let i = 0; i < indices.length; i += 3) {
    const i0 = uAt(indices, i);
    const i1 = uAt(indices, i + 1);
    const i2 = uAt(indices, i + 2);
    if (fAt(invW, i0) <= 0 || fAt(invW, i1) <= 0 || fAt(invW, i2) <= 0) {
      continue;
    }
    const x0 = fAt(scrX, i0);
    const y0 = fAt(scrY, i0);
    const x1 = fAt(scrX, i1);
    const y1 = fAt(scrY, i1);
    const x2 = fAt(scrX, i2);
    const y2 = fAt(scrY, i2);
    const area = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0);
    const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2)));
    const maxX = Math.min(rw - 1, Math.ceil(Math.max(x0, x1, x2)));
    const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
    const maxY = Math.min(rh - 1, Math.ceil(Math.max(y0, y1, y2)));
    if (Math.abs(area) < 0.015 || minX > maxX || minY > maxY) {
      continue;
    }

    const avgN: Vec3 = [
      fAt(skNrm, i0 * 3) + fAt(skNrm, i1 * 3) + fAt(skNrm, i2 * 3),
      fAt(skNrm, i0 * 3 + 1) + fAt(skNrm, i1 * 3 + 1) + fAt(skNrm, i2 * 3 + 1),
      fAt(skNrm, i0 * 3 + 2) + fAt(skNrm, i1 * 3 + 2) + fAt(skNrm, i2 * 3 + 2),
    ];
    const toCam = Vec.sub(cam.camPos, [
      fAt(skPos, i0 * 3),
      fAt(skPos, i0 * 3 + 1),
      fAt(skPos, i0 * 3 + 2),
    ]);
    if (!sliceMode && Vec.dot(avgN, toCam) < -0.55) {
      continue;
    }
    const viewDir = Vec.normalize(toCam) ?? [0, 0, 1];
    const fu0 = fAt(fiberSeam, i0 * 3);
    const d1 = Math.abs(fAt(fiberSeam, i1 * 3) - fu0);
    const d2 = Math.abs(fAt(fiberSeam, i2 * 3) - fu0);
    const safeDu = (d1 > 0.08 ? 0.004 : d1) + (d2 > 0.08 ? 0.004 : d2);
    const fw = Math.max(1e-5, safeDu / Math.max(1.2, maxX - minX + maxY - minY));
    scanBodyTriangle({
      pixels,
      bufs,
      rw,
      mesh,
      config,
      cutPhase,
      sliceMode,
      chisel,
      i0,
      i1,
      i2,
      x0,
      y0,
      x1,
      y1,
      x2,
      y2,
      invArea: 1 / area,
      minX,
      maxX,
      minY,
      maxY,
      viewDir,
      flatN: computeTriFlatNormal(skPos, i0, i1, i2, avgN, chisel),
      fw,
    });
  }
}

function scanPropTriangle(
  pixels: Uint8ClampedArray,
  zBuf: Float32Array,
  rw: number,
  rh: number,
  pts: readonly [number, number, number, number, number, number, number, number, number],
  rgb: readonly [number, number, number],
  alpha: number,
): void {
  const [x0, y0, iw0, x1, y1, iw1, x2, y2, iw2] = pts;
  const area = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0);
  const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2)));
  const maxX = Math.min(rw - 1, Math.ceil(Math.max(x0, x1, x2)));
  const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
  const maxY = Math.min(rh - 1, Math.ceil(Math.max(y0, y1, y2)));
  if (Math.abs(area) < 0.015 || minX > maxX || minY > maxY) {
    return;
  }
  const invArea = 1 / area;
  const opaque = alpha >= 0.99;
  for (let py = minY; py <= maxY; py += 1) {
    const sy = py + 0.5;
    for (let px = minX; px <= maxX; px += 1) {
      const sx = px + 0.5;
      const w0 = ((x1 - sx) * (y2 - sy) - (y1 - sy) * (x2 - sx)) * invArea;
      const w1 = ((x2 - sx) * (y0 - sy) - (y2 - sy) * (x0 - sx)) * invArea;
      const w2 = 1 - w0 - w1;
      const z = w0 * iw0 + w1 * iw1 + w2 * iw2;
      const zIdx = py * rw + px;
      if (w0 < -1e-4 || w1 < -1e-4 || w2 < -1e-4 || z <= fAt(zBuf, zIdx)) {
        continue;
      }
      const pOff = zIdx * 4;
      if (opaque) {
        zBuf[zIdx] = z;
        pixels[pOff] = rgb[0];
        pixels[pOff + 1] = rgb[1];
        pixels[pOff + 2] = rgb[2];
      } else {
        pixels[pOff] = Math.round(Vec.lerp(pixels[pOff] ?? 0, rgb[0], alpha));
        pixels[pOff + 1] = Math.round(Vec.lerp(pixels[pOff + 1] ?? 0, rgb[1], alpha));
        pixels[pOff + 2] = Math.round(Vec.lerp(pixels[pOff + 2] ?? 0, rgb[2], alpha));
      }
    }
  }
}

function projectSinglePoint(
  px: number,
  py: number,
  pz: number,
  vp: Float32Array,
  rw: number,
  rh: number,
): readonly [number, number, number] | null {
  const cw = fAt(vp, 3) * px + fAt(vp, 7) * py + fAt(vp, 11) * pz + fAt(vp, 15);
  if (cw <= 0.2) {
    return null;
  }
  const inv = 1 / cw;
  return [
    ((fAt(vp, 0) * px + fAt(vp, 4) * py + fAt(vp, 8) * pz + fAt(vp, 12)) * inv * 0.5 + 0.5) * rw,
    (0.5 - (fAt(vp, 1) * px + fAt(vp, 5) * py + fAt(vp, 9) * pz + fAt(vp, 13)) * inv * 0.5) * rh,
    inv,
  ];
}

export function rasterizePropAndWakeTriangles(
  pixels: Uint8ClampedArray,
  zBuf: Float32Array,
  rw: number,
  rh: number,
  mb: Cut3dMeshBuilder,
  cam: PerspectiveCamera3D,
  darkMode: boolean,
  studioClay = false,
): void {
  const triCount = Math.floor(mb.vertexCount / 3);
  for (let t = 0; t < triCount; t += 1) {
    const pBase = t * 9;
    const mBase = t * 12;
    const p0 = projectSinglePoint(
      fAt(mb.positions, pBase),
      fAt(mb.positions, pBase + 1),
      fAt(mb.positions, pBase + 2),
      cam.viewProj,
      rw,
      rh,
    );
    const p1 = projectSinglePoint(
      fAt(mb.positions, pBase + 3),
      fAt(mb.positions, pBase + 4),
      fAt(mb.positions, pBase + 5),
      cam.viewProj,
      rw,
      rh,
    );
    const p2 = projectSinglePoint(
      fAt(mb.positions, pBase + 6),
      fAt(mb.positions, pBase + 7),
      fAt(mb.positions, pBase + 8),
      cam.viewProj,
      rw,
      rh,
    );
    if (!p0 || !p1 || !p2) {
      continue;
    }
    const nxRaw = fAt(mb.normals, pBase) + fAt(mb.normals, pBase + 3) + fAt(mb.normals, pBase + 6);
    const nyRaw =
      fAt(mb.normals, pBase + 1) + fAt(mb.normals, pBase + 4) + fAt(mb.normals, pBase + 7);
    const nzRaw =
      fAt(mb.normals, pBase + 2) + fAt(mb.normals, pBase + 5) + fAt(mb.normals, pBase + 8);
    const invN = 1 / Math.max(1e-6, Math.hypot(nxRaw, nyRaw, nzRaw));
    const rgb = Cut3dShade.shadePropOrWakeRgb(
      fAt(mb.meta, mBase),
      nxRaw * invN,
      nyRaw * invN,
      nzRaw * invN,
      cam.camPos[0] - fAt(mb.positions, pBase),
      cam.camPos[1] - fAt(mb.positions, pBase + 1),
      cam.camPos[2] - fAt(mb.positions, pBase + 2),
      darkMode,
      studioClay,
    );
    scanPropTriangle(pixels, zBuf, rw, rh, [...p0, ...p1, ...p2], rgb, fAt(mb.meta, mBase + 3));
  }
}
