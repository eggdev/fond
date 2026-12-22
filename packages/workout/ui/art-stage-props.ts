import type { Vec2 } from '@repo/workout/types/mannequin-core';
import type { DrawPropItem } from '@repo/workout/types/mannequin-render';
import type { StageDrawingContext } from '@repo/workout/ui/art-stage-context';
import type { StageThemeColors } from '@repo/workout/ui/art-stage-env';
import * as StageFigure from '@repo/workout/ui/art-stage-figure';
import * as FigureGeometry from '@repo/workout/ui/mannequin-figure-geometry';

/**
 * Renders 3D props (kettlebells, dumbbells, benches, bikes):
 * - Open paths (`item.open === true`, such as kettlebell `arch` handles) are NEVER
 *   filled as solid half-moons; they render as hollow cylindrical cast-iron handle loops.
 * - Closed held weights get specular 3D spherical/cylindrical lighting.
 */
export function paintArtPropItem(
  ctx: StageDrawingContext,
  item: DrawPropItem,
  toPx: (q: Vec2) => Vec2,
  scale: number,
  colors: StageThemeColors,
): void {
  if (item.shape === 'line') {
    const a = toPx(item.from);
    const b = toPx(item.to);
    const r = Math.max(1.5, (item.width * scale) / 2);
    ctx.save();
    ctx.fillStyle = colors.rimStroke;
    StageFigure.traceTaperedSegment(ctx, a, b, r + 1.1, r + 1.1, r + 1.1, 0.5);
    ctx.fill();
    ctx.fillStyle = StageFigure.makeCylinderGrad(
      ctx,
      a,
      b,
      r,
      colors.propHighlight,
      colors.propCore,
      colors.propShadow,
    );
    StageFigure.traceTaperedSegment(ctx, a, b, r, r, r, 0.5);
    ctx.fill();
    ctx.restore();
    return;
  }

  const pts = item.points.map(toPx);
  if (pts.length === 0) {
    return;
  }

  if (item.open) {
    const handleWidth = Math.max(3, item.width * scale * 0.92);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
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
    ctx.strokeStyle = colors.propShadow;
    ctx.lineWidth = handleWidth + 2.2;
    ctx.stroke();
    ctx.strokeStyle = colors.propCore;
    ctx.lineWidth = handleWidth;
    ctx.stroke();
    ctx.strokeStyle = colors.propHighlight;
    ctx.lineWidth = Math.max(1.1, handleWidth * 0.34);
    ctx.stroke();
    ctx.restore();
    return;
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    minX = Math.min(minX, p[0]);
    maxX = Math.max(maxX, p[0]);
    minY = Math.min(minY, p[1]);
    maxY = Math.max(maxY, p[1]);
  }
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const r = Math.max(6, Math.hypot(maxX - minX, maxY - minY) * 0.42);
  const isHeld = FigureGeometry.toneOf(item) === 'held';
  const grad = ctx.createRadialGradient(cx - r * 0.34, cy - r * 0.38, r * 0.08, cx, cy, r * 1.18);
  grad.addColorStop(0, isHeld ? colors.propHighlight : colors.farHighlight);
  grad.addColorStop(0.48, isHeld ? colors.propCore : colors.farCore);
  grad.addColorStop(1, isHeld ? colors.propShadow : colors.farShadow);

  ctx.save();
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
  ctx.closePath();
  if (item.fill) {
    ctx.fillStyle = grad;
    ctx.fill();
  }
  ctx.strokeStyle = item.fill ? colors.rimStroke : colors.propCore;
  ctx.lineWidth = item.fill ? 1.25 : Math.max(2, item.width * scale);
  ctx.stroke();
  ctx.restore();
}
