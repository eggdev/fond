import type { Pose, PropScene, Vec2, Vec3 } from '@repo/workout/types/mannequin-core';
import type { ClipFraming } from '@repo/workout/types/mannequin-render';
import type { StageDrawingContext } from '@repo/workout/ui/art-stage-context';
import * as StageShadows from '@repo/workout/ui/art-stage-shadows';
import * as FigureGeometry from '@repo/workout/ui/mannequin-figure-geometry';
import * as Skeleton from '@repo/workout/ui/mannequin-skeleton';
import * as Vec from '@repo/workout/ui/mannequin-vec';

export type ArtStageVariant = 'sunlit' | 'chrono' | 'aura';

export type StageThemeColors = {
  readonly skyTop: string;
  readonly skyMid: string;
  readonly floorFill: string;
  readonly nearHighlight: string;
  readonly nearCore: string;
  readonly nearShadow: string;
  readonly farHighlight: string;
  readonly farCore: string;
  readonly farShadow: string;
  readonly rimStroke: string;
  readonly jointDot: string | null;
  readonly propHighlight: string;
  readonly propCore: string;
  readonly propShadow: string;
  readonly muscleGlow: string;
  readonly trailRgb: readonly [number, number, number];
  readonly shadowRgb: readonly [number, number, number];
};

export type StageProjection = {
  readonly scale: number;
  readonly floorY: number;
  readonly anchorX: number;
  readonly anchorZ: number;
  readonly toPx: (q: Vec2) => Vec2;
  readonly worldToPx: (p: Vec3) => Vec2;
};

function resolveSunlitColors(darkMode: boolean): StageThemeColors {
  if (darkMode) {
    return {
      skyTop: '#0e0c0b',
      skyMid: '#1d1714',
      floorFill: '#110e0c',
      nearHighlight: '#d9b596',
      nearCore: '#6e523e',
      nearShadow: '#261b15',
      farHighlight: '#9e7c62',
      farCore: '#4a3629',
      farShadow: '#18120e',
      rimStroke: 'rgba(242, 129, 92, 0.36)',
      jointDot: null,
      propHighlight: '#f59b7d',
      propCore: '#eb6b42',
      propShadow: '#69230c',
      muscleGlow: 'rgba(235, 107, 66, 0.32)',
      trailRgb: [235, 107, 66],
      shadowRgb: [0, 0, 0],
    };
  }
  return {
    skyTop: '#f8f3ea',
    skyMid: '#eee5d6',
    floorFill: '#e1d5c2',
    nearHighlight: '#fffefa',
    nearCore: '#e7dbc9',
    nearShadow: '#bba992',
    farHighlight: '#e4d8c6',
    farCore: '#cabaa3',
    farShadow: '#a3937d',
    rimStroke: 'rgba(54, 40, 28, 0.25)',
    jointDot: null,
    propHighlight: '#eb7a59',
    propCore: '#b84322',
    propShadow: '#631e0b',
    muscleGlow: 'rgba(196, 72, 35, 0.3)',
    trailRgb: [184, 67, 34],
    shadowRgb: [68, 48, 30],
  };
}

function resolveChronoColors(darkMode: boolean): StageThemeColors {
  if (!darkMode) {
    return {
      skyTop: '#f1f3f7',
      skyMid: '#e2e6ef',
      floorFill: '#d6dce7',
      nearHighlight: '#9aa5ba',
      nearCore: '#5c667a',
      nearShadow: '#343b48',
      farHighlight: '#7c8699',
      farCore: '#4b5363',
      farShadow: '#2a303b',
      rimStroke: 'rgba(18, 21, 28, 0.24)',
      jointDot: 'rgba(196, 56, 18, 0.78)',
      propHighlight: '#eb7856',
      propCore: '#c43812',
      propShadow: '#661a05',
      muscleGlow: 'rgba(196, 56, 18, 0.28)',
      trailRgb: [196, 56, 18],
      shadowRgb: [28, 34, 46],
    };
  }
  return {
    skyTop: '#090a0d',
    skyMid: '#12161e',
    floorFill: '#0b0d12',
    nearHighlight: '#8b97ad',
    nearCore: '#3e4656',
    nearShadow: '#191d25',
    farHighlight: '#555e70',
    farCore: '#262b36',
    farShadow: '#12151b',
    rimStroke: 'rgba(226, 232, 240, 0.36)',
    jointDot: 'rgba(255, 85, 38, 0.78)',
    propHighlight: '#ffa387',
    propCore: '#ff5526',
    propShadow: '#852006',
    muscleGlow: 'rgba(255, 85, 38, 0.26)',
    trailRgb: [255, 85, 38],
    shadowRgb: [0, 0, 0],
  };
}

function resolveAuraLightColors(warmAura: boolean): StageThemeColors {
  const lightRgb: readonly [number, number, number] = warmAura ? [180, 83, 9] : [13, 112, 86];
  return {
    skyTop: warmAura ? '#f5efe4' : '#edf4f1',
    skyMid: warmAura ? '#e8dcc8' : '#dbe8e3',
    floorFill: warmAura ? '#dcccb2' : '#cce0d9',
    nearHighlight: warmAura ? '#fff9ed' : '#f2fbf8',
    nearCore: warmAura ? '#dfd0b8' : '#bfd8cf',
    nearShadow: warmAura ? '#a69274' : '#7ea69a',
    farHighlight: warmAura ? '#d8c8ad' : '#b4cfc6',
    farCore: warmAura ? '#bba88b' : '#96bab0',
    farShadow: warmAura ? '#8f7c60' : '#6b9186',
    rimStroke: warmAura ? 'rgba(154, 74, 6, 0.3)' : 'rgba(13, 112, 86, 0.3)',
    jointDot: null,
    propHighlight: warmAura ? '#f59e0b' : '#34d399',
    propCore: warmAura ? '#9a4a06' : '#0d7056',
    propShadow: warmAura ? '#5c2b03' : '#064030',
    muscleGlow: warmAura ? 'rgba(180, 83, 9, 0.26)' : 'rgba(13, 112, 86, 0.24)',
    trailRgb: lightRgb,
    shadowRgb: [22, 42, 37],
  };
}

function resolveAuraDarkColors(warmAura: boolean): StageThemeColors {
  const auraRgb: readonly [number, number, number] = warmAura ? [245, 158, 11] : [45, 212, 167];
  return {
    skyTop: '#050b0a',
    skyMid: warmAura ? '#18130c' : '#0b1a18',
    floorFill: warmAura ? '#110e09' : '#071210',
    nearHighlight: warmAura ? '#fde68a' : '#7ef3c5',
    nearCore: warmAura ? '#302618' : '#19332e',
    nearShadow: '#070f0e',
    farHighlight: warmAura ? '#b45309' : '#206356',
    farCore: warmAura ? '#1c1710' : '#10221f',
    farShadow: '#050b0a',
    rimStroke: warmAura ? 'rgba(252, 211, 77, 0.44)' : 'rgba(110, 231, 183, 0.44)',
    jointDot: null,
    propHighlight: warmAura ? '#fef3c7' : '#bbf7d0',
    propCore: warmAura ? '#f59e0b' : '#2dd4a7',
    propShadow: warmAura ? '#78350f' : '#065f46',
    muscleGlow: warmAura ? 'rgba(245, 158, 11, 0.28)' : 'rgba(45, 212, 167, 0.26)',
    trailRgb: auraRgb,
    shadowRgb: [0, 0, 0],
  };
}

export function resolveThemeColors(
  variant: ArtStageVariant,
  warmAura: boolean,
  darkMode = variant !== 'sunlit',
): StageThemeColors {
  if (variant === 'sunlit') {
    return resolveSunlitColors(darkMode);
  }
  if (variant === 'chrono') {
    return resolveChronoColors(darkMode);
  }
  return darkMode ? resolveAuraDarkColors(warmAura) : resolveAuraLightColors(warmAura);
}

export function resolveCloseStageColors(darkMode: boolean): StageThemeColors {
  return {
    skyTop: darkMode ? '#12151a' : '#f3f5f8',
    skyMid: darkMode ? '#191e25' : '#eaedf2',
    floorFill: darkMode ? '#13171d' : '#e1e5ec',
    nearHighlight: darkMode ? '#9da5b0' : '#eef1f5',
    nearCore: darkMode ? '#5b636e' : '#a8b0ba',
    nearShadow: darkMode ? '#2b3038' : '#6d747e',
    farHighlight: darkMode ? '#7a828e' : '#d5dae1',
    farCore: darkMode ? '#434a54' : '#8e96a1',
    farShadow: darkMode ? '#1d2128' : '#585f68',
    rimStroke: darkMode ? 'rgba(226, 232, 240, 0.28)' : 'rgba(30, 38, 48, 0.2)',
    jointDot: null,
    propHighlight: darkMode ? '#a4acb6' : '#bcc2cb',
    propCore: darkMode ? '#5c6470' : '#7b828d',
    propShadow: darkMode ? '#2c313a' : '#494f58',
    muscleGlow: darkMode ? 'rgba(235, 68, 58, 0.88)' : 'rgba(223, 52, 44, 0.85)',
    trailRgb: [223, 52, 44],
    shadowRgb: darkMode ? [0, 0, 0] : [36, 44, 56],
  };
}

function projectedBounds(points: ReadonlyArray<Vec2>) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [x, y] of points) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  return { minX, maxX, minY, maxY };
}

type Bounds = ReturnType<typeof projectedBounds>;

function closeStageFit(
  bounds: Bounds,
  anchor: Vec3,
  framing: ClipFraming | null,
  w: number,
  h: number,
  margin: number,
) {
  const { minX, maxX, minY, maxY } = bounds;
  const availW = Math.max(1, w * (1 - 2 * margin));
  const availH = Math.max(1, h * 0.877);
  const hi = Math.max(framing?.hi ?? 0, maxY - anchor[1] + 0.14);
  const lo = Math.min(framing?.lo ?? 0, minY - anchor[1] - 0.1);
  const spanX = Math.max((framing?.maxSpanX ?? 1.1) + 0.18, maxX - minX + 0.24);
  const scale = Math.min(availW / spanX, availH / Math.max(hi - lo, 0.55));
  const floorY = h * 0.055 + availH / 2 + ((hi + lo) / 2) * scale;
  const deadHalf = availW / (2 * scale);
  const camX = Vec.clamp(anchor[0], maxX + 0.12 - deadHalf, minX - 0.12 + deadHalf);
  return { scale, floorY, camX };
}

function standardStageFit(
  bounds: Bounds,
  anchor: Vec3,
  framing: ClipFraming | null,
  w: number,
  h: number,
  margin: number,
  scene: PropScene | null,
) {
  const isMainStage = margin < 0.11;
  const topInsetPx = isMainStage ? Math.min(54, h * 0.2) : h * margin;
  const bottomInsetPx = isMainStage ? Math.min(28, h * 0.1) : h * margin;
  const availW = Math.max(1, w * (1 - 2 * margin));
  const availH = Math.max(1, h - topInsetPx - bottomInsetPx);
  const propHeadroom = scene && scene.props.length > 0 ? 0.16 : 0.04;
  const hi = (framing?.hi ?? 1.75) + propHeadroom;
  const lo = framing?.lo ?? -0.08;
  const spanY = Math.max(hi - lo, 0.55);
  const scale = Math.min(
    availW / 2.25,
    availH / 1.95,
    availW / (framing?.maxSpanX ?? 1.1),
    availH / spanY,
  );
  const centre = topInsetPx + availH * 0.5 + ((hi + lo) / 2) * scale;
  const floorY = Vec.clamp(centre, topInsetPx + availH * 0.28, h - bottomInsetPx);
  const deadHalf = availW / (2 * scale);
  const { minX, maxX } = bounds;
  let camX = anchor[0];
  if (maxX > camX + deadHalf) {
    camX = maxX - deadHalf;
  } else if (minX < camX - deadHalf) {
    camX = minX + deadHalf;
  }
  return { scale, floorY, camX };
}

export function buildProjection(
  pose: Pose,
  scene: PropScene | null,
  framing: ClipFraming | null,
  yaw: number,
  pitch: number,
  w: number,
  h: number,
  margin = 0.085,
  closeFraming = false,
): StageProjection {
  const anchorX = framing?.anchorX ?? pose.pelvis[0];
  const anchorZ = framing?.anchorZ ?? pose.pelvis[2];
  const projectedAnchor = Skeleton.projectPoint([anchorX, 0, anchorZ], yaw, pitch);
  const bounds = projectedBounds(FigureGeometry.framePoints(pose, yaw, pitch, scene));
  const { scale, floorY, camX } = closeFraming
    ? closeStageFit(bounds, projectedAnchor, framing, w, h, margin)
    : standardStageFit(bounds, projectedAnchor, framing, w, h, margin, scene);
  const toPx = ([sx, sy]: Vec2): Vec2 => [
    w / 2 + (sx - camX) * scale,
    floorY - (sy - projectedAnchor[1]) * scale,
  ];
  const worldToPx = (p: Vec3): Vec2 => {
    const proj = Skeleton.projectPoint(p, yaw, pitch);
    return toPx([proj[0], proj[1]]);
  };
  return { scale, floorY, anchorX, anchorZ, toPx, worldToPx };
}

function paintChronoProtractorFloor(
  ctx: StageDrawingContext,
  proj: StageProjection,
  groundForce: number,
): void {
  for (const radiusM of [0.46, 0.86]) {
    const rDyn = radiusM + (radiusM < 0.6 ? groundForce * 0.02 : 0);
    ctx.beginPath();
    for (let step = 0; step <= 64; step += 1) {
      const theta = (step / 64) * Math.PI * 2;
      const pt = proj.worldToPx([
        proj.anchorX + Math.cos(theta) * rDyn,
        0,
        proj.anchorZ + Math.sin(theta) * rDyn,
      ]);
      if (step === 0) {
        ctx.moveTo(pt[0], pt[1]);
      } else {
        ctx.lineTo(pt[0], pt[1]);
      }
    }
    ctx.strokeStyle = radiusM > 0.6 ? 'rgba(148, 163, 184, 0.25)' : 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  for (let deg = 0; deg < 360; deg += 15) {
    const rad = (deg * Math.PI) / 180;
    const major = deg % 90 === 0;
    const inner = proj.worldToPx([
      proj.anchorX + Math.cos(rad) * (major ? 0.77 : 0.82),
      0,
      proj.anchorZ + Math.sin(rad) * (major ? 0.77 : 0.82),
    ]);
    const outer = proj.worldToPx([
      proj.anchorX + Math.cos(rad) * 0.91,
      0,
      proj.anchorZ + Math.sin(rad) * 0.91,
    ]);
    ctx.beginPath();
    ctx.moveTo(inner[0], inner[1]);
    ctx.lineTo(outer[0], outer[1]);
    ctx.strokeStyle = major
      ? `rgba(255, 85, 38, ${0.65 + groundForce * 0.25})`
      : 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = major ? 1.7 : 1;
    ctx.stroke();
  }
}

export function paintBackdropAndFloor(
  ctx: StageDrawingContext,
  w: number,
  h: number,
  proj: StageProjection,
  variant: ArtStageVariant,
  warmAura: boolean,
  colors: StageThemeColors,
  seconds: number,
  groundForce = 0.65,
  darkMode = variant !== 'sunlit',
  softStudio = false,
): void {
  const horizonY = Vec.clamp(proj.floorY - proj.scale * 0.16, h * 0.48, h * 0.84);
  const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, colors.skyTop);
  bgGrad.addColorStop(Vec.clamp(horizonY / h, 0.2, 0.9), colors.skyMid);
  bgGrad.addColorStop(1, colors.floorFill);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  const floorCenter = proj.worldToPx([proj.anchorX, 0, proj.anchorZ]);

  if (softStudio) {
    const light = darkMode ? ([186, 198, 216] as const) : ([255, 255, 255] as const);
    const floorRx = proj.scale * 0.9;
    const floorRy = Math.max(1, Math.min(h * 0.24, h - floorCenter[1]));
    StageShadows.paintFootShadow(
      ctx,
      [w * 0.36, h * 0.39],
      w * 0.78,
      h * 0.39,
      light,
      darkMode ? 0.1 : 0.56,
    );
    StageShadows.paintFootShadow(ctx, floorCenter, floorRx, floorRy, light, darkMode ? 0.11 : 0.4);
    return;
  }

  if (variant === 'sunlit') {
    ctx.save();
    const beam = ctx.createLinearGradient(w * 0.08, 0, w * 0.76, h * 0.94);
    beam.addColorStop(0, darkMode ? 'rgba(186, 198, 216, 0.14)' : 'rgba(255, 255, 255, 0.64)');
    beam.addColorStop(0.64, darkMode ? 'rgba(186, 198, 216, 0.05)' : 'rgba(244, 247, 250, 0.26)');
    beam.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(w * 0.02, 0);
    ctx.lineTo(w * 0.56, 0);
    ctx.lineTo(w * 0.95, h);
    ctx.lineTo(w * 0.17, h);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = darkMode ? 'rgba(205, 214, 226, 0.1)' : 'rgba(148, 158, 172, 0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.lineTo(w, horizonY);
    ctx.stroke();

    const poolR = proj.scale * (1.12 + groundForce * 0.12);
    const pool = ctx.createRadialGradient(
      floorCenter[0],
      floorCenter[1],
      4,
      floorCenter[0],
      floorCenter[1],
      poolR,
    );
    pool.addColorStop(0, darkMode ? 'rgba(186, 198, 216, 0.14)' : 'rgba(255, 255, 255, 0.56)');
    pool.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = pool;
    ctx.fillRect(0, horizonY - 24, w, h - horizonY + 24);
    ctx.restore();
    return;
  }

  if (variant === 'chrono') {
    ctx.save();
    const spot = ctx.createRadialGradient(
      floorCenter[0],
      floorCenter[1] - proj.scale * 0.5,
      10,
      floorCenter[0],
      floorCenter[1] - proj.scale * 0.3,
      proj.scale * 1.48,
    );
    spot.addColorStop(0, 'rgba(68, 80, 104, 0.3)');
    spot.addColorStop(1, 'rgba(10, 11, 14, 0)');
    ctx.fillStyle = spot;
    ctx.fillRect(0, 0, w, h);
    paintChronoProtractorFloor(ctx, proj, groundForce);
    ctx.restore();
    return;
  }

  ctx.save();
  const [r, g, b] = colors.trailRgb;
  const breath = 0.5 + 0.5 * Math.sin(seconds * 1.65);
  const pulse = breath * 0.6 + groundForce * 0.4;
  const aura = ctx.createRadialGradient(
    floorCenter[0],
    floorCenter[1] - proj.scale * 0.12,
    8,
    floorCenter[0],
    floorCenter[1] - proj.scale * 0.12,
    proj.scale * (1.26 + pulse * 0.16),
  );
  aura.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${warmAura ? 0.36 : 0.32})`);
  aura.addColorStop(0.48, `rgba(${r}, ${g}, ${b}, 0.12)`);
  aura.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, w, h);

  for (const baseR of [0.38, 0.68, 0.98]) {
    const ringR = baseR + pulse * 0.04;
    ctx.beginPath();
    for (let step = 0; step <= 60; step += 1) {
      const theta = (step / 60) * Math.PI * 2;
      const pt = proj.worldToPx([
        proj.anchorX + Math.cos(theta) * ringR,
        0,
        proj.anchorZ + Math.sin(theta) * ringR,
      ]);
      if (step === 0) {
        ctx.moveTo(pt[0], pt[1]);
      } else {
        ctx.lineTo(pt[0], pt[1]);
      }
    }
    ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${baseR < 0.5 ? 0.34 : 0.17})`;
    ctx.lineWidth = 1.15;
    ctx.stroke();
  }
  ctx.restore();
}
