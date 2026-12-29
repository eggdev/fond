import type { Vec3 } from '@repo/workout/types/mannequin-core';
import * as Ecorche from '@repo/workout/ui/art-stage-cut3d-ecorche';
import type { PerspectiveCamera3D } from '@repo/workout/ui/art-stage-webgl-scene';
import type { KineticCut3dConfig } from '@repo/workout/ui/kinetic-cut3d-config';
import * as Vec from '@repo/workout/ui/mannequin-vec';

const KEY_DIR: Vec3 = Vec.normalize([0.55, 0.65, 0.48]) ?? [0.55, 0.65, 0.48];
const FILL_DIR: Vec3 = Vec.normalize([-0.58, 0.2, -0.55]) ?? [-0.58, 0.2, -0.55];

function fAt(arr: Float32Array, idx: number): number {
  return arr[idx] ?? 0;
}

function toByte(v01: number): number {
  return Math.round(Vec.clamp(v01, 0, 1) * 255);
}

type CovePalette = {
  readonly skyLo: Vec3;
  readonly skyHi: Vec3;
  readonly floor: Vec3;
  readonly ring: Vec3;
  readonly occStrength: number;
  readonly floorBlend: number;
  readonly ringGain: number;
};

function resolveCovePalette(darkMode: boolean, studioClay: boolean): CovePalette {
  const darkT = darkMode ? 1 : 0;
  if (studioClay) {
    return {
      skyLo: darkMode ? [0.082, 0.092, 0.108] : [0.892, 0.902, 0.916],
      skyHi: darkMode ? [0.148, 0.164, 0.188] : [0.965, 0.97, 0.978],
      floor: [
        Vec.lerp(0.865, 0.062, darkT),
        Vec.lerp(0.878, 0.07, darkT),
        Vec.lerp(0.894, 0.082, darkT),
      ],
      ring: [0, 0, 0],
      occStrength: Vec.lerp(0.24, 0.6, darkT),
      floorBlend: 0.42,
      ringGain: 0,
    };
  }
  return {
    skyLo: darkMode ? [0.068, 0.075, 0.078] : [0.918, 0.892, 0.848],
    skyHi: darkMode ? [0.142, 0.156, 0.16] : [0.974, 0.956, 0.926],
    floor: [
      Vec.lerp(0.84, 0.046, darkT),
      Vec.lerp(0.79, 0.052, darkT),
      Vec.lerp(0.72, 0.054, darkT),
    ],
    ring: [Vec.lerp(0.58, 0.21, darkT), Vec.lerp(0.53, 0.24, darkT), Vec.lerp(0.46, 0.25, darkT)],
    occStrength: Vec.lerp(0.32, 0.6, darkT),
    floorBlend: 0.58,
    ringGain: 0.3,
  };
}

function sampleFloorOcclusion(shadowPts: Float32Array, fx: number, fz: number): number {
  let occ = 0;
  for (let s = 0; s < 6; s += 1) {
    const w = fAt(shadowPts, s * 4 + 3);
    if (w > 0.001) {
      const d = Math.hypot(fx - fAt(shadowPts, s * 4), fz - fAt(shadowPts, s * 4 + 1));
      occ = Math.max(occ, w * Math.exp(-d * fAt(shadowPts, s * 4 + 2)));
    }
  }
  return occ;
}

export function fillStudioCoveBackground(
  pixels: Uint8ClampedArray,
  rw: number,
  rh: number,
  cam: PerspectiveCamera3D,
  shadowPts: Float32Array,
  darkMode: boolean,
  studioClay = false,
): void {
  const pal = resolveCovePalette(darkMode, studioClay);

  for (let py = 0; py < rh; py += 1) {
    const v = 1 - (py + 0.5) / rh;
    const ndcY = v * 2 - 1;
    const dyC = v - 0.52;
    for (let px = 0; px < rw; px += 1) {
      const u = (px + 0.5) / rw;
      const ndcX = u * 2 - 1;
      const dxC = u - 0.5;
      const glow = Math.exp(-(dxC * dxC + dyC * dyC) * 2.2);
      let r = Vec.lerp(pal.skyLo[0], pal.skyHi[0], glow);
      let g = Vec.lerp(pal.skyLo[1], pal.skyHi[1], glow);
      let b = Vec.lerp(pal.skyLo[2], pal.skyHi[2], glow);

      const scaleX = ndcX * cam.aspect * cam.tanHalfFov;
      const scaleY = ndcY * cam.tanHalfFov;
      const rdx = cam.camFwd[0] + scaleX * cam.camRight[0] + scaleY * cam.camUp[0];
      const rdy = cam.camFwd[1] + scaleX * cam.camRight[1] + scaleY * cam.camUp[1];
      const rdz = cam.camFwd[2] + scaleX * cam.camRight[2] + scaleY * cam.camUp[2];
      const invLen = 1 / Math.max(1e-6, Math.hypot(rdx, rdy, rdz));
      const dirY = rdy * invLen;

      if (dirY < -0.004 && cam.camPos[1] > 0) {
        const tFl = -cam.camPos[1] / dirY;
        if (tFl > 0 && tFl < 14) {
          const fx = cam.camPos[0] + rdx * invLen * tFl;
          const fz = cam.camPos[2] + rdz * invLen * tFl;
          const radM = Math.hypot(fx - cam.anchorX, fz - cam.anchorZ);
          const cove = Math.exp(-radM * radM * 0.24);
          r = Vec.lerp(r, pal.floor[0], cove * pal.floorBlend);
          g = Vec.lerp(g, pal.floor[1], cove * pal.floorBlend);
          b = Vec.lerp(b, pal.floor[2], cove * pal.floorBlend);

          const occ = sampleFloorOcclusion(shadowPts, fx, fz);
          const shade = 1 - occ * pal.occStrength * cove;
          const ring =
            (1 - Ecorche.smoothstep(0, 0.014, Math.abs(radM - 0.78))) * cove * pal.ringGain;
          r = Vec.lerp(r * shade, pal.ring[0], ring);
          g = Vec.lerp(g * shade, pal.ring[1], ring);
          b = Vec.lerp(b * shade, pal.ring[2], ring);
        }
      }

      const pOff = (py * rw + px) * 4;
      pixels[pOff] = toByte(r);
      pixels[pOff + 1] = toByte(g);
      pixels[pOff + 2] = toByte(b);
      pixels[pOff + 3] = 255;
    }
  }
}

function hash21(ix: number, iy: number): number {
  let px = (ix * 123.34) % 1;
  let py = (iy * 456.21) % 1;
  if (px < 0) {
    px += 1;
  }
  if (py < 0) {
    py += 1;
  }
  const d = px * (px + 45.32) + py * (py + 45.32);
  const prod = (px + d) * (py + d);
  return prod - Math.floor(prod);
}

function valueNoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = Vec.lerp(hash21(ix, iy), hash21(ix + 1, iy), ux);
  const b = Vec.lerp(hash21(ix, iy + 1), hash21(ix + 1, iy + 1), ux);
  return Vec.lerp(a, b, uy);
}

function strandLayer(u: number, v: number, w: number, l: number, fw: number): number {
  const keep = 1 - Ecorche.smoothstep(0.32, 0.78, fw / w);
  if (keep <= 0) {
    return 0;
  }
  return (valueNoise(u / w, v / l) * 2 - 1) * keep;
}

function muscleStrands(fu: number, fv: number, fw: number): number {
  const adjFw = fw * 1.45;
  const uWarp = fu + (valueNoise(fu / 0.032, fv / 0.09) - 0.5) * 0.0045;
  const s =
    strandLayer(uWarp, fv, 0.0082, 0.22, adjFw) * 0.44 +
    strandLayer(uWarp + 7, fv + 7, 0.004, 0.16, adjFw) * 0.82 +
    strandLayer(uWarp + 3, fv + 3, 0.002, 0.11, adjFw) * 0.52;
  return Vec.clamp(s, -1, 1);
}

const DORMANT_PALETTES = {
  graphiteDark: [0.045, 0.05, 0.056, 0.19, 0.21, 0.23, 0.46, 0.5, 0.54] as const,
  graphiteLight: [0.16, 0.15, 0.14, 0.38, 0.35, 0.32, 0.68, 0.63, 0.58] as const,
  crimsonDark: [0.11, 0.022, 0.02, 0.58, 0.145, 0.115, 0.92, 0.58, 0.5] as const,
  crimsonLight: [0.18, 0.055, 0.045, 0.62, 0.21, 0.16, 0.94, 0.68, 0.6] as const,
};

function shadeDormantMuscle(
  s1: number,
  s2: number,
  seam: number,
  rim: number,
  config: KineticCut3dConfig,
): Vec3 {
  if (config.mode === 'stabile-3d') {
    const p = config.darkMode ? DORMANT_PALETTES.graphiteDark : DORMANT_PALETTES.graphiteLight;
    const gCut = Vec.lerp(
      0.28,
      1,
      Ecorche.smoothstep(0, Vec.clamp(0.38 * config.reserveGap, 0.08, 0.68), seam),
    );
    return [
      Vec.lerp(Vec.lerp(p[0], p[3], s1), p[6], s2) * gCut + 0.14 * rim,
      Vec.lerp(Vec.lerp(p[1], p[4], s1), p[7], s2) * gCut + 0.154 * rim,
      Vec.lerp(Vec.lerp(p[2], p[5], s1), p[8], s2) * gCut + 0.168 * rim,
    ];
  }
  const p = config.darkMode ? DORMANT_PALETTES.crimsonDark : DORMANT_PALETTES.crimsonLight;
  return [
    Vec.lerp(Vec.lerp(p[0], p[3], s1), p[6], s2) * 0.84 + 0.22 * rim,
    Vec.lerp(Vec.lerp(p[1], p[4], s1), p[7], s2) * 0.84 + 0.08 * rim,
    Vec.lerp(Vec.lerp(p[2], p[5], s1), p[8], s2) * 0.84 + 0.07 * rim,
  ];
}

export type PixelShadeArgs = {
  readonly nx: number;
  readonly ny: number;
  readonly nz: number;
  readonly vx: number;
  readonly vy: number;
  readonly vz: number;
  readonly ao: number;
  readonly armor: number;
  readonly heat: number;
  readonly fire: number;
  readonly cutBevel: number;
  readonly fu: number;
  readonly fv: number;
  readonly seam: number;
  readonly fw: number;
  readonly config: KineticCut3dConfig;
};

function shadeStudioClayBodyRgb(
  nx: number,
  ny: number,
  nz: number,
  spec: number,
  rim: number,
  st: number,
  args: PixelShadeArgs,
): readonly [number, number, number] {
  const { ao, armor, heat, cutBevel, seam, config } = args;
  const wrapDif = Vec.clamp(
    (nx * KEY_DIR[0] + ny * KEY_DIR[1] + nz * KEY_DIR[2] + 0.52) / 1.52,
    0,
    1,
  );
  const skyFill = 0.5 + 0.5 * ny;
  const floorBounce = Math.max(0, -ny) * (config.darkMode ? 0.09 : 0.24);
  const deepAo = Vec.clamp(ao, 0.22, 1) ** 1.48;
  const gi = (0.24 + 0.56 * wrapDif + 0.18 * skyFill + floorBounce) * Vec.lerp(0.38, 1, deepAo);
  const gs = gi * (1 + st * 0.14);
  const t1 = Ecorche.smoothstep(0.14, 0.56, gs);
  const t2 = Ecorche.smoothstep(0.56, 0.98, gs);

  const sh: Vec3 = config.darkMode ? [0.18, 0.21, 0.25] : [0.44, 0.46, 0.49];
  const md: Vec3 = config.darkMode ? [0.35, 0.39, 0.44] : [0.67, 0.7, 0.73];
  const hi: Vec3 = config.darkMode ? [0.54, 0.58, 0.64] : [0.85, 0.87, 0.89];
  const fascia = Math.max(1 - Ecorche.smoothstep(0, 0.85, seam), armor * 0.55) * 0.13;
  const baseR =
    Vec.lerp(Vec.lerp(Vec.lerp(sh[0], md[0], t1), hi[0], t2), hi[0] * 1.03, fascia) +
    0.075 * rim +
    0.048 * spec * deepAo;
  const baseG =
    Vec.lerp(Vec.lerp(Vec.lerp(sh[1], md[1], t1), hi[1], t2), hi[1] * 1.03, fascia) +
    0.08 * rim +
    0.048 * spec * deepAo;
  const baseB =
    Vec.lerp(Vec.lerp(Vec.lerp(sh[2], md[2], t1), hi[2], t2), hi[2] * 1.03, fascia) +
    0.088 * rim +
    0.048 * spec * deepAo;

  const activeMask = 1 - Vec.clamp(armor, 0, 1);
  const helps = Ecorche.smoothstep(0.22, 0.54, heat) * 0.28 * activeMask;
  const mainBurn = Ecorche.smoothstep(0.5, 0.86, heat) * 0.94 * activeMask;

  const hotS = Vec.clamp(gi * (1 + st * 0.2), 0, 1.12);
  const h1 = Ecorche.smoothstep(0.14, 0.62, hotS);
  const h2 = Ecorche.smoothstep(0.64, 1.04, hotS) * 0.68;
  const crR = Vec.lerp(0.46, 0.85, h1) + 0.12 * h2 + 0.18 * rim + 0.28 * cutBevel;
  const crG = Vec.lerp(0.085, 0.21, h1) + 0.35 * h2 + 0.07 * rim + 0.14 * cutBevel;
  const crB = Vec.lerp(0.085, 0.185, h1) + 0.315 * h2 + 0.06 * rim + 0.11 * cutBevel;

  const r1 = Vec.lerp(baseR, crR, helps);
  const g1 = Vec.lerp(baseG, crG, helps);
  const b1 = Vec.lerp(baseB, crB, helps);
  return [
    toByte(Vec.clamp(Vec.lerp(r1, crR, mainBurn), 0, 1) ** (1 / 1.05)),
    toByte(Vec.clamp(Vec.lerp(g1, crG, mainBurn), 0, 1) ** (1 / 1.05)),
    toByte(Vec.clamp(Vec.lerp(b1, crB, mainBurn), 0, 1) ** (1 / 1.05)),
  ];
}

export function shadeBodyPixelRgb(args: PixelShadeArgs): readonly [number, number, number] {
  const { vx, vy, vz, ao, armor, fire, cutBevel, fu, fv, seam, fw, config } = args;
  let { nx, ny, nz } = args;
  let nDotV = nx * vx + ny * vy + nz * vz;
  if (nDotV < -0.15) {
    nx = -nx;
    ny = -ny;
    nz = -nz;
    nDotV = -nDotV;
  }
  const dif = Math.max(0, nx * KEY_DIR[0] + ny * KEY_DIR[1] + nz * KEY_DIR[2]);
  const fil = Math.max(0, nx * FILL_DIR[0] + ny * FILL_DIR[1] + nz * FILL_DIR[2]);
  const hx = KEY_DIR[0] + vx;
  const hy = KEY_DIR[1] + vy;
  const hz = KEY_DIR[2] + vz;
  const spec =
    Math.max(0, (nx * hx + ny * hy + nz * hz) / Math.max(1e-6, Math.hypot(hx, hy, hz))) ** 24;
  const rim = (1 - Vec.clamp(nDotV, 0, 1)) ** 3 * config.rimContrast;
  const c = (0.085 + dif * 0.54 + fil * 0.16 + spec * 0.2) * Vec.clamp(ao, 0.22, 1);

  const armLight = 0.18 + c * 1.1;
  const armR = config.darkMode ? 0.76 * c + 0.2 * rim : 0.52 * armLight + 0.18 * rim;
  const armG = config.darkMode ? 0.79 * c + 0.22 * rim : 0.5 * armLight + 0.17 * rim;
  const armB = config.darkMode ? 0.84 * c + 0.25 * rim : 0.48 * armLight + 0.16 * rim;

  const st = muscleStrands(fu, fv, fw) * seam * config.fiberStriation;
  if (config.mode === 'studio-clay') {
    return shadeStudioClayBodyRgb(nx, ny, nz, spec, rim, st, args);
  }
  const c2 = c * (1 + st * 0.44);
  const s1 = Ecorche.smoothstep(0.02, 0.36, c2);
  const s2 = Math.min(1, Ecorche.smoothstep(0.38, 0.96, c2) + Math.max(0, st) * 0.14);
  let [musR, musG, musB] = shadeDormantMuscle(s1, s2, seam, rim, config);

  if (fire > 0.001) {
    const hi = Math.max(0, c - 0.28) * 0.16;
    const hotR = Vec.lerp(Vec.lerp(0.16, 0.72, s1), 0.98, s2);
    const hotG = Vec.lerp(Vec.lerp(0.03, 0.19, s1), 0.66, s2);
    const hotB = Vec.lerp(Vec.lerp(0.02, 0.14, s1), 0.56, s2);
    const actR = Vec.lerp(hotR * 1.48, 1, 0.36) + hi + 0.36 * rim + 0.38 * cutBevel;
    const actG = Vec.lerp(hotG * 1.48, 0.38, 0.36) + 0.6 * hi + 0.12 * rim + 0.2 * cutBevel;
    const actB = Vec.lerp(hotB * 1.48, 0.28, 0.36) + 0.4 * hi + 0.08 * rim + 0.14 * cutBevel;
    musR = Vec.lerp(musR, actR, fire);
    musG = Vec.lerp(musG, actG, fire);
    musB = Vec.lerp(musB, actB, fire);
  }

  return [
    toByte(Vec.clamp(Vec.lerp(musR, armR, armor), 0, 1) ** (1 / 1.15)),
    toByte(Vec.clamp(Vec.lerp(musG, armG, armor), 0, 1) ** (1 / 1.15)),
    toByte(Vec.clamp(Vec.lerp(musB, armB, armor), 0, 1) ** (1 / 1.15)),
  ];
}

function shadeStudioClayPropRgb(
  matRole: number,
  ny: number,
  kDot: number,
  hDot: number,
  rim: number,
  darkMode: boolean,
): readonly [number, number, number] {
  const wrapDif = Vec.clamp((kDot + 0.42) / 1.42, 0, 1);
  const bounce = Math.max(0, -ny) * (darkMode ? 0.08 : 0.22);
  const lit = 0.34 + 0.64 * wrapDif + bounce;
  if (matRole > 4.5) {
    const scr: Vec3 = darkMode ? [0.1, 0.12, 0.15] : [0.22, 0.24, 0.27];
    const sp = hDot ** 72 * 0.55;
    return [
      toByte(scr[0] * lit + 0.85 * sp + scr[0] * rim * 0.35),
      toByte(scr[1] * lit + 0.88 * sp + scr[1] * rim * 0.35),
      toByte(scr[2] * lit + 0.92 * sp + scr[2] * rim * 0.35),
    ];
  }
  if (matRole > 3.5) {
    const redA: Vec3 = darkMode ? [0.88, 0.22, 0.22] : [0.84, 0.2, 0.2];
    const sp = hDot ** 44 * 0.38;
    return [
      toByte(redA[0] * lit + sp),
      toByte(redA[1] * lit + 0.92 * sp),
      toByte(redA[2] * lit + 0.9 * sp),
    ];
  }
  const isSt = matRole > 2.5;
  let baseC: Vec3 = darkMode ? [0.29, 0.32, 0.36] : [0.54, 0.57, 0.61];
  if (isSt) {
    baseC = darkMode ? [0.48, 0.52, 0.57] : [0.7, 0.73, 0.77];
  }
  const sp = hDot ** (isSt ? 48 : 22) * (isSt ? 0.38 : 0.16);
  return [
    toByte(baseC[0] * lit + 0.96 * sp + baseC[0] * rim * 0.22),
    toByte(baseC[1] * lit + 0.97 * sp + baseC[1] * rim * 0.22),
    toByte(baseC[2] * lit + 0.99 * sp + baseC[2] * rim * 0.22),
  ];
}

export function shadePropOrWakeRgb(
  matRole: number,
  nxIn: number,
  nyIn: number,
  nzIn: number,
  vx: number,
  vy: number,
  vz: number,
  darkMode: boolean,
  studioClay = false,
): readonly [number, number, number] {
  const invV = 1 / Math.max(1e-6, Math.hypot(vx, vy, vz));
  let nx = nxIn;
  let ny = nyIn;
  let nz = nzIn;
  if (nx * vx + ny * vy + nz * vz < 0) {
    nx = -nx;
    ny = -ny;
    nz = -nz;
  }
  const kDot = nx * KEY_DIR[0] + ny * KEY_DIR[1] + nz * KEY_DIR[2];
  const dif = Math.max(0, kDot);
  const rim = (1 - Vec.clamp((nx * vx + ny * vy + nz * vz) * invV, 0, 1)) ** 2.6;

  if (matRole <= 1.5) {
    const t = 0.35 + 0.65 * dif;
    return [
      toByte(Vec.lerp(0.88, 1, t) + 0.3 * rim),
      toByte(Vec.lerp(0.26, 0.44, t) + 0.12 * rim),
      toByte(Vec.lerp(0.16, 0.3, t) + 0.08 * rim),
    ];
  }

  const hx = KEY_DIR[0] + vx * invV;
  const hy = KEY_DIR[1] + vy * invV;
  const hz = KEY_DIR[2] + vz * invV;
  const hDot = Math.max(0, (nx * hx + ny * hy + nz * hz) / Math.max(1e-6, Math.hypot(hx, hy, hz)));

  if (studioClay) {
    return shadeStudioClayPropRgb(matRole, ny, kDot, hDot, rim, darkMode);
  }

  if (matRole > 4.5) {
    const gBase: Vec3 = darkMode ? [0.045, 0.052, 0.065] : [0.065, 0.072, 0.086];
    const sp = hDot ** 96 * 0.92;
    const lit = 0.55 + 0.65 * dif;
    return [
      toByte(gBase[0] * lit + 0.92 * sp + 0.16 * rim),
      toByte(gBase[1] * lit + 0.95 * sp + 0.2 * rim),
      toByte(gBase[2] * lit + sp + 0.26 * rim),
    ];
  }

  if (matRole > 3.5) {
    const rBase: Vec3 = darkMode ? [0.9, 0.16, 0.18] : [0.84, 0.13, 0.15];
    const sp = hDot ** 52 * 0.62;
    const lit = 0.3 + 0.88 * dif;
    return [
      toByte(rBase[0] * lit + sp + rBase[0] * rim * 0.42),
      toByte(rBase[1] * lit + 0.92 * sp + rBase[1] * rim * 0.42),
      toByte(rBase[2] * lit + 0.9 * sp + rBase[2] * rim * 0.42),
    ];
  }

  const steel = matRole > 2.5;
  let base: Vec3 = darkMode ? [0.09, 0.095, 0.105] : [0.14, 0.135, 0.13];
  if (steel) {
    base = darkMode ? [0.52, 0.56, 0.6] : [0.42, 0.44, 0.47];
  }
  const sp = hDot ** (steel ? 64 : 28) * (steel ? 0.75 : 0.28);
  const lit = 0.28 + 0.92 * dif;
  return [
    toByte(base[0] * lit + 0.95 * sp + base[0] * rim * 0.45),
    toByte(base[1] * lit + 0.93 * sp + base[1] * rim * 0.45),
    toByte(base[2] * lit + 0.9 * sp + base[2] * rim * 0.45),
  ];
}
