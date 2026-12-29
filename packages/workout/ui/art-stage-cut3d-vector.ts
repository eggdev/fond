import type { Pose, PropScene, Vec2, Vec3 } from '@repo/workout/types/mannequin-core';
import type { DrawPropItem } from '@repo/workout/types/mannequin-render';
import type { StageDrawingContext } from '@repo/workout/ui/art-stage-context';
import type { StageProjection, StageThemeColors } from '@repo/workout/ui/art-stage-env';
import * as StageFigure from '@repo/workout/ui/art-stage-figure';
import type { MuscleActivationProfile } from '@repo/workout/ui/art-stage-muscles';
import * as StageProps from '@repo/workout/ui/art-stage-props';
import type { KineticCut3dConfig } from '@repo/workout/ui/kinetic-cut3d-config';
import * as PropsProject from '@repo/workout/ui/mannequin-props-project';
import * as Skeleton from '@repo/workout/ui/mannequin-skeleton';
import * as Vec from '@repo/workout/ui/mannequin-vec';

type PaletteTriad = readonly [string, string, string];

function resolveMuscleTriad(heat: number, config: KineticCut3dConfig): PaletteTriad {
  const fire = Vec.clamp((heat - 0.3) / 0.48, 0, 1);
  if (config.mode === 'studio-clay') {
    if (fire > 0.45) {
      return ['#fa887c', '#df3630', '#8d1917'];
    }
    if (heat > 0.24) {
      return config.darkMode
        ? ['#997a7a', '#644a4b', '#382a2c']
        : ['#d9b4b0', '#9f7b78', '#68504f'];
    }
    return config.darkMode ? ['#949ba4', '#565c64', '#2b3036'] : ['#dfe3e8', '#9fa5ad', '#686e76'];
  }
  if (fire > 0.55) {
    return ['#ff8e72', '#e84834', '#7a1912'];
  }
  if (fire > 0.22) {
    return ['#ec7a62', '#bd382b', '#561310'];
  }
  if (config.mode === 'stabile-3d') {
    return config.darkMode ? ['#747d86', '#33383e', '#14171a'] : ['#a89f95', '#5e5852', '#2b2825'];
  }
  return config.darkMode ? ['#cf7d70', '#842620', '#2b0a09'] : ['#df8d7e', '#96342a', '#3c1310'];
}

function resolveArmorTriad(darkMode: boolean, studioClay: boolean): PaletteTriad {
  if (studioClay) {
    return darkMode ? ['#9da5b0', '#5e6570', '#2e343c'] : ['#e4e8ec', '#a8aeb6', '#70767f'];
  }
  return darkMode ? ['#d2d8e2', '#8c939e', '#3e434b'] : ['#b4ada6', '#76706a', '#3d3a37'];
}

type VectorBodySeg = {
  readonly a: Vec3;
  readonly b: Vec3;
  readonly rA: number;
  readonly rMid: number;
  readonly rB: number;
  readonly bias: number;
  readonly armor: boolean;
  readonly heat: number;
  readonly ribs: number;
};

function makeVectorSeg(
  a: Vec3,
  b: Vec3,
  radii: readonly [number, number, number],
  bias: number,
  armor: boolean,
  heat: number,
  ribs: number,
): VectorBodySeg {
  return { a, b, rA: radii[0], rMid: radii[1], rB: radii[2], bias, armor, heat, ribs };
}

function buildVectorAnatomySegs(
  pose: Pose,
  muscles: MuscleActivationProfile,
  config: KineticCut3dConfig,
): VectorBodySeg[] {
  const h = (v: number) => Vec.clamp(v * config.tensionGain, 0, 1);
  const neckBase = Vec.lerpVec(pose.pelvis, pose.chest, 1.04);
  const lum = Vec.lerpVec(pose.pelvis, pose.chest, 0.46);
  const shinMidL = Vec.lerpVec(pose.knee_l, pose.ankle_l, 0.52);
  const shinMidR = Vec.lerpVec(pose.knee_r, pose.ankle_r, 0.52);
  const handTipL = Vec.add(pose.hand_l, Vec.scale(Vec.sub(pose.hand_l, pose.elbow_l), 0.24));
  const handTipR = Vec.add(pose.hand_r, Vec.scale(Vec.sub(pose.hand_r, pose.elbow_r), 0.24));
  const craniumTop = Vec.add(pose.head, Vec.scale(Vec.sub(pose.head, pose.chest), 0.34));

  return [
    makeVectorSeg(pose.pelvis, lum, [0.112, 0.108, 0.116], 0.5, false, h(muscles.trunk[3]), 5),
    makeVectorSeg(
      lum,
      pose.chest,
      [0.116, 0.138, 0.144],
      0.62,
      false,
      h(Math.max(muscles.trunk[2], muscles.upper[0], muscles.upper[1])),
      6,
    ),
    makeVectorSeg(
      pose.shoulder_l,
      pose.shoulder_r,
      [0.056, 0.072, 0.056],
      0.5,
      false,
      h(Math.max(muscles.upper[2], muscles.upper[3]) * 0.65),
      4,
    ),
    makeVectorSeg(pose.hip_l, pose.hip_r, [0.068, 0.076, 0.068], 0.5, true, 0, 2),
    makeVectorSeg(
      neckBase,
      pose.head,
      [0.056, 0.05, 0.052],
      0.45,
      false,
      h(muscles.trunk[2] * 0.6),
      2,
    ),
    makeVectorSeg(
      Vec.lerpVec(pose.chest, pose.head, 0.72),
      craniumTop,
      [0.062, 0.086, 0.076],
      0.56,
      true,
      0,
      2,
    ),
    makeVectorSeg(
      pose.hip_l,
      pose.knee_l,
      [0.082, 0.078, 0.054],
      0.42,
      false,
      h(Math.max(muscles.legs[0], muscles.legs[2], muscles.trunk[0] * 0.8)),
      6,
    ),
    makeVectorSeg(
      pose.hip_r,
      pose.knee_r,
      [0.082, 0.078, 0.054],
      0.42,
      false,
      h(Math.max(muscles.legs[1], muscles.legs[3], muscles.trunk[1] * 0.8)),
      6,
    ),
    makeVectorSeg(
      pose.knee_l,
      shinMidL,
      [0.052, 0.058, 0.044],
      0.36,
      false,
      h(Math.max(muscles.legs[0], muscles.legs[2]) * 0.68),
      4,
    ),
    makeVectorSeg(
      pose.knee_r,
      shinMidR,
      [0.052, 0.058, 0.044],
      0.36,
      false,
      h(Math.max(muscles.legs[1], muscles.legs[3]) * 0.68),
      4,
    ),
    makeVectorSeg(shinMidL, pose.ankle_l, [0.043, 0.038, 0.035], 0.5, true, 0, 2),
    makeVectorSeg(shinMidR, pose.ankle_r, [0.043, 0.038, 0.035], 0.5, true, 0, 2),
    makeVectorSeg(pose.ankle_l, pose.toe_l, [0.04, 0.042, 0.028], 0.52, true, 0, 2),
    makeVectorSeg(pose.ankle_r, pose.toe_r, [0.04, 0.042, 0.028], 0.52, true, 0, 2),
    makeVectorSeg(
      pose.shoulder_l,
      pose.elbow_l,
      [0.058, 0.052, 0.04],
      0.38,
      false,
      h(Math.max(muscles.upper[2], muscles.upper[0] * 0.72)),
      5,
    ),
    makeVectorSeg(
      pose.shoulder_r,
      pose.elbow_r,
      [0.058, 0.052, 0.04],
      0.38,
      false,
      h(Math.max(muscles.upper[3], muscles.upper[1] * 0.72)),
      5,
    ),
    makeVectorSeg(
      pose.elbow_l,
      pose.hand_l,
      [0.042, 0.038, 0.028],
      0.32,
      false,
      h(Math.max(muscles.upper[2], muscles.upper[0]) * 0.65),
      4,
    ),
    makeVectorSeg(
      pose.elbow_r,
      pose.hand_r,
      [0.042, 0.038, 0.028],
      0.32,
      false,
      h(Math.max(muscles.upper[3], muscles.upper[1]) * 0.65),
      4,
    ),
    makeVectorSeg(pose.hand_l, handTipL, [0.03, 0.035, 0.026], 0.5, true, 0, 1),
    makeVectorSeg(pose.hand_r, handTipR, [0.03, 0.035, 0.026], 0.5, true, 0, 1),
  ];
}

function paintSegmentStriations(
  ctx: StageDrawingContext,
  s0: Vec2,
  s1: Vec2,
  rMidPx: number,
  ribCount: number,
  seedPhase: number,
  hiColor: string,
  config: KineticCut3dConfig,
): void {
  const dx = s1[0] - s0[0];
  const dy = s1[1] - s0[1];
  const len = Math.hypot(dx, dy);
  if (len < 2 || ribCount <= 0) {
    return;
  }
  const nx = -dy / len;
  const ny = dx / len;
  const sliceMode = config.mode === 'laminae-3d';
  const prevAlpha = ctx.globalAlpha;
  ctx.strokeStyle = hiColor;
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(0.8, rMidPx * (sliceMode ? 0.14 : 0.09) * config.plateThickness);
  ctx.globalAlpha = prevAlpha * Vec.clamp(0.18 + config.fiberStriation * 0.24, 0.14, 0.52);

  for (let i = 0; i < ribCount; i += 1) {
    const frac = (i + 0.5) / ribCount;
    const shift = Math.sin(seedPhase + i * 1.73) * 0.045 * (1 + config.reserveGap * 0.35);
    ctx.beginPath();
    if (sliceMode) {
      const t = Vec.clamp(frac + shift, 0.12, 0.88);
      const cx = s0[0] + dx * t;
      const cy = s0[1] + dy * t;
      const span = rMidPx * (0.72 - Math.abs(t - 0.5) * 0.45);
      ctx.moveTo(cx - nx * span, cy - ny * span);
      ctx.lineTo(cx + nx * span, cy + ny * span);
    } else {
      const lane = ((frac - 0.5) * 1.32 + shift) * rMidPx;
      const ox = nx * lane;
      const oy = ny * lane;
      ctx.moveTo(s0[0] + dx * 0.14 + ox * 0.72, s0[1] + dy * 0.14 + oy * 0.72);
      ctx.quadraticCurveTo(
        s0[0] + dx * 0.5 + ox * 1.05,
        s0[1] + dy * 0.5 + oy * 1.05,
        s0[0] + dx * 0.86 + ox * 0.68,
        s0[1] + dy * 0.86 + oy * 0.68,
      );
    }
    ctx.stroke();
  }
  ctx.globalAlpha = prevAlpha;
}

type SortedDrawable = {
  readonly depth: number;
  readonly draw: () => void;
};

/** Clean continuous vector écorché renderer for native RNSVG (`MannequinSvgContext`) & unit tests. */
export function paintVectorEcorcheFigure(options: {
  readonly ctx: StageDrawingContext;
  readonly pose: Pose;
  readonly scene: PropScene | null;
  readonly yaw: number;
  readonly pitch: number;
  readonly proj: StageProjection;
  readonly colors: StageThemeColors;
  readonly muscles: MuscleActivationProfile;
  readonly config: KineticCut3dConfig;
}): void {
  const { ctx, pose, scene, yaw, pitch, proj, colors, muscles, config } = options;
  const list = PropsProject.drawList(pose, yaw, pitch, scene);
  const propItems = list.items.filter((item): item is DrawPropItem => item.type === 'prop');
  for (const prop of propItems) {
    if (prop.layer === 'back') {
      StageProps.paintArtPropItem(ctx, prop, proj.toPx, proj.scale, colors);
    }
  }

  const drawables: SortedDrawable[] = propItems
    .filter((item) => item.layer !== 'back')
    .map((prop) => ({
      depth: prop.depth,
      draw: () => StageProps.paintArtPropItem(ctx, prop, proj.toPx, proj.scale, colors),
    }));

  const segs = buildVectorAnatomySegs(pose, muscles, config);
  const armorTriad = resolveArmorTriad(config.darkMode, config.mode === 'studio-clay');
  const seedBase = ((config.seed % 997) / 997) * Math.PI * 2;

  for (let idx = 0; idx < segs.length; idx += 1) {
    const seg = segs[idx];
    if (!seg) {
      continue;
    }
    const pa = Skeleton.projectPoint(seg.a, yaw, pitch);
    const pb = Skeleton.projectPoint(seg.b, yaw, pitch);
    const s0 = proj.toPx([pa[0], pa[1]]);
    const s1 = proj.toPx([pb[0], pb[1]]);
    const rAPx = Math.max(1.5, seg.rA * proj.scale);
    const rMidPx = Math.max(1.8, seg.rMid * proj.scale);
    const rBPx = Math.max(1.4, seg.rB * proj.scale);
    const triad = seg.armor ? armorTriad : resolveMuscleTriad(seg.heat, config);
    const seedPhase = seedBase + idx * 0.91;

    drawables.push({
      depth: (pa[2] + pb[2]) * 0.5,
      draw: () => {
        ctx.fillStyle = StageFigure.makeCylinderGrad(
          ctx,
          s0,
          s1,
          rMidPx,
          triad[0],
          triad[1],
          triad[2],
        );
        StageFigure.traceTaperedSegment(ctx, s0, s1, rAPx, rMidPx, rBPx, seg.bias);
        ctx.fill();
        paintSegmentStriations(ctx, s0, s1, rMidPx, seg.ribs, seedPhase, triad[0], config);
      },
    });
  }

  drawables.sort((x, y) => x.depth - y.depth);
  ctx.save();
  for (const entry of drawables) {
    entry.draw();
  }
  ctx.restore();
}
