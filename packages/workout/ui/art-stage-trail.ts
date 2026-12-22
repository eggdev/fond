import type { MotionClip, Pose, Vec2, Vec3 } from '@repo/workout/types/mannequin-core';
import type { StageDrawingContext } from '@repo/workout/ui/art-stage-context';
import type {
  ArtStageVariant,
  StageProjection,
  StageThemeColors,
} from '@repo/workout/ui/art-stage-env';
import * as StageMotion from '@repo/workout/ui/art-stage-motion';
import * as Vec from '@repo/workout/ui/mannequin-vec';

type TrailSample = {
  readonly pt: Vec2;
  readonly speed01: number;
};

function sampleVelocityTrail(
  clip: MotionClip,
  seconds: number,
  proj: StageProjection,
): TrailSample[] {
  const samples = 26;
  const dt = 0.028;
  const out: TrailSample[] = [];
  let prevWorld: Vec3 | null = null;
  let prevPose: Pose | undefined;

  for (let i = samples; i >= 0; i -= 1) {
    const sampleS = Math.max(0, seconds - i * dt);
    const mapped = StageMotion.remapClipSeconds(clip, sampleS);
    const pose = clip.poseAt(mapped.clipT);
    const scene = clip.sceneAt(mapped.clipT);
    const focal3 = StageMotion.resolveKineticFocalPoint(pose, scene, prevPose);
    const speedMps = prevWorld ? Vec.length(Vec.sub(focal3, prevWorld)) / dt : 0.4;
    const speed01 = Vec.clamp(speedMps / 3.2, 0.12, 1);
    prevWorld = focal3;
    prevPose = pose;

    const pt = proj.worldToPx(focal3);
    const prevSample = out.at(-1);
    if (!prevSample || Math.hypot(pt[0] - prevSample.pt[0], pt[1] - prevSample.pt[1]) > 1.1) {
      out.push({ pt, speed01 });
    }
  }
  return out;
}

function tracePolyline(ctx: StageDrawingContext, pts: ReadonlyArray<Vec2>): void {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i += 1) {
    const p = pts[i];
    if (p) {
      if (i === 0) {
        ctx.moveTo(p[0], p[1]);
      } else {
        ctx.lineTo(p[0], p[1]);
      }
    }
  }
}

function paintChronoTicks(
  ctx: StageDrawingContext,
  samples: ReadonlyArray<TrailSample>,
  rgb: readonly [number, number, number],
  alphaScale: number,
): void {
  const [r, g, b] = rgb;
  for (let i = 3; i < samples.length; i += 3) {
    const curr = samples[i];
    const prev = samples[i - 1];
    if (curr && prev) {
      const dx = curr.pt[0] - prev.pt[0];
      const dy = curr.pt[1] - prev.pt[1];
      const segLen = Math.hypot(dx, dy) || 1;
      const nx = -dy / segLen;
      const ny = dx / segLen;
      const t = i / (samples.length - 1);
      const tickHalf = 3 + t * 4.5 + curr.speed01 * 2.5;
      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${(0.22 + t * 0.58) * alphaScale})`;
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.moveTo(curr.pt[0] - nx * tickHalf, curr.pt[1] - ny * tickHalf);
      ctx.lineTo(curr.pt[0] + nx * tickHalf, curr.pt[1] + ny * tickHalf);
      ctx.stroke();
    }
  }
}

function buildRibbonOutline(samples: ReadonlyArray<TrailSample>, maxHalfW: number): Vec2[] {
  const leftSide: Vec2[] = [];
  const rightSide: Vec2[] = [];
  for (let i = 0; i < samples.length; i += 1) {
    const currSample = samples[i];
    const curr = currSample?.pt ?? [0, 0];
    const prev = samples[Math.max(0, i - 1)]?.pt ?? curr;
    const next = samples[Math.min(samples.length - 1, i + 1)]?.pt ?? curr;
    const tx = next[0] - prev[0];
    const ty = next[1] - prev[1];
    const len = Math.hypot(tx, ty) || 1;
    const nx = -ty / len;
    const ny = tx / len;
    const age = i / (samples.length - 1);
    const speedBoost = 0.45 + (currSample?.speed01 ?? 0.4) * 0.72;
    const halfW = 0.35 + age ** 1.35 * maxHalfW * speedBoost;
    leftSide.push([curr[0] + nx * halfW, curr[1] + ny * halfW]);
    rightSide.push([curr[0] - nx * halfW, curr[1] - ny * halfW]);
  }
  leftSide.push(...rightSide.toReversed());
  return leftSide;
}

function paintFocalHalo(
  ctx: StageDrawingContext,
  head: Vec2,
  leadSpeed: number,
  rgb: readonly [number, number, number],
  trailAlpha: number,
): void {
  if (leadSpeed <= 0.28) {
    return;
  }
  const [r, g, b] = rgb;
  const haloR = 5 + leadSpeed * 9;
  const halo = ctx.createRadialGradient(head[0], head[1], 1, head[0], head[1], haloR);
  halo.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${0.38 * leadSpeed * trailAlpha})`);
  halo.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(head[0], head[1], haloR, 0, Math.PI * 2);
  ctx.fill();
}

export function paintKineticTrail(
  ctx: StageDrawingContext,
  clip: MotionClip,
  seconds: number,
  proj: StageProjection,
  variant: ArtStageVariant,
  colors: StageThemeColors,
  trailAlpha = 1,
): void {
  if (trailAlpha <= 0.04) {
    return;
  }
  const samples = sampleVelocityTrail(clip, seconds, proj);
  if (samples.length < 3) {
    return;
  }
  const rawPoints = samples.map((s) => s.pt);
  const [r, g, b] = colors.trailRgb;
  const ribbonOutline = buildRibbonOutline(samples, variant === 'chrono' ? 4.2 : 7.5);
  const tail = rawPoints[0] ?? [0, 0];
  const headSample = samples.at(-1);
  const head = headSample?.pt ?? tail;

  const midAlpha = (variant === 'sunlit' ? 0.2 : 0.26) * trailAlpha;
  const headAlpha = (variant === 'sunlit' ? 0.54 : 0.64) * trailAlpha;
  const ribbonGrad = ctx.createLinearGradient(tail[0], tail[1], head[0], head[1]);
  ribbonGrad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0)`);
  ribbonGrad.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, ${midAlpha})`);
  ribbonGrad.addColorStop(1, `rgba(${r}, ${g}, ${b}, ${headAlpha})`);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (variant === 'aura') {
    const glowGrad = ctx.createLinearGradient(tail[0], tail[1], head[0], head[1]);
    glowGrad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0)`);
    glowGrad.addColorStop(1, `rgba(${r}, ${g}, ${b}, ${0.26 * trailAlpha})`);
    ctx.strokeStyle = glowGrad;
    ctx.lineWidth = 20;
    tracePolyline(ctx, rawPoints);
    ctx.stroke();
  }

  tracePolyline(ctx, ribbonOutline);
  ctx.closePath();
  ctx.fillStyle = ribbonGrad;
  ctx.fill();

  const spineGrad = ctx.createLinearGradient(tail[0], tail[1], head[0], head[1]);
  spineGrad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0)`);
  spineGrad.addColorStop(1, `rgba(${r}, ${g}, ${b}, ${0.88 * trailAlpha})`);
  ctx.strokeStyle = spineGrad;
  ctx.lineWidth = variant === 'chrono' ? 1.9 : 1.5;
  tracePolyline(ctx, rawPoints);
  ctx.stroke();

  if (variant === 'chrono') {
    paintChronoTicks(ctx, samples, colors.trailRgb, trailAlpha);
  }
  paintFocalHalo(ctx, head, headSample?.speed01 ?? 0, colors.trailRgb, trailAlpha);
  ctx.restore();
}
