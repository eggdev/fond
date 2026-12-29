import type { Vec2 } from '@repo/workout/types/mannequin-core';
import type { StageDrawingContext } from '@repo/workout/ui/art-stage-context';

export function makeCylinderGrad(
  ctx: StageDrawingContext,
  a: Vec2,
  b: Vec2,
  halfWidthPx: number,
  hi: string,
  core: string,
  sh: string,
): CanvasGradient {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const midX = (a[0] + b[0]) / 2;
  const midY = (a[1] + b[1]) / 2;
  const sign = nx * -0.56 + ny * -0.82 >= 0 ? 1 : -1;
  const r = Math.max(2, halfWidthPx);
  const grad = ctx.createLinearGradient(
    midX + nx * r * sign,
    midY + ny * r * sign,
    midX - nx * r * sign,
    midY - ny * r * sign,
  );
  grad.addColorStop(0, hi);
  grad.addColorStop(0.42, core);
  grad.addColorStop(0.86, sh);
  grad.addColorStop(1, core);
  return grad;
}

export function traceTaperedSegment(
  ctx: StageDrawingContext,
  a: Vec2,
  b: Vec2,
  rA: number,
  rMid: number,
  rB: number,
  midBias = 0.36,
): void {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy);
  if (len < 0.75) {
    ctx.beginPath();
    ctx.arc(a[0], a[1], Math.max(rA, rB), 0, Math.PI * 2);
    return;
  }
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  const angle = Math.atan2(dy, dx);

  const mx = a[0] + dx * midBias;
  const my = a[1] + dy * midBias;
  const ctrlScale = 1.06;

  const aL: Vec2 = [a[0] + nx * rA, a[1] + ny * rA];
  const mL: Vec2 = [mx + nx * rMid * ctrlScale, my + ny * rMid * ctrlScale];
  const bL: Vec2 = [b[0] + nx * rB, b[1] + ny * rB];

  const mR: Vec2 = [mx - nx * rMid * ctrlScale, my - ny * rMid * ctrlScale];
  const aR: Vec2 = [a[0] - nx * rA, a[1] - ny * rA];

  ctx.beginPath();
  ctx.moveTo(aL[0], aL[1]);
  ctx.quadraticCurveTo(mL[0], mL[1], bL[0], bL[1]);
  ctx.arc(b[0], b[1], rB, angle + Math.PI / 2, angle - Math.PI / 2, true);
  ctx.quadraticCurveTo(mR[0], mR[1], aR[0], aR[1]);
  ctx.arc(a[0], a[1], rA, angle - Math.PI / 2, angle + Math.PI / 2, true);
  ctx.closePath();
}
