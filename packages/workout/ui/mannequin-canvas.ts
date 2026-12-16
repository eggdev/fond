import type { Vec2 } from '@repo/workout/types/mannequin-core';
import type { Canvas2DLike, MannequinDrawFrame } from '@repo/workout/types/mannequin-render';
import { Match } from 'effect';

function capsulePath2D(ctx: Canvas2DLike, a: Vec2, b: Vec2, r: number): void {
  const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
  ctx.beginPath();
  ctx.arc(a[0], a[1], r, angle + Math.PI / 2, angle + (3 * Math.PI) / 2);
  ctx.arc(b[0], b[1], r, angle - Math.PI / 2, angle + Math.PI / 2);
  ctx.closePath();
}

export function paintFrameToCanvas2D(ctx: Canvas2DLike, frame: MannequinDrawFrame): void {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = 1;

  for (const op of frame.ops) {
    Match.value(op).pipe(
      Match.discriminatorsExhaustive('kind')({
        floorLines: (item) => {
          ctx.strokeStyle = item.stroke;
          ctx.lineWidth = item.strokeWidth;
          ctx.lineCap = 'round';
          ctx.beginPath();
          for (const [a, b] of item.segments) {
            ctx.moveTo(a[0], a[1]);
            ctx.lineTo(b[0], b[1]);
          }
          ctx.stroke();
        },
        shadow: (item) => {
          ctx.save();
          const [a, b, c, d, e, f] = item.matrix;
          ctx.transform(a, b, c, d, e, f);
          const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
          gradient.addColorStop(0, item.color);
          gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.globalAlpha = item.opacity;
          ctx.fillStyle = gradient;
          ctx.beginPath();
          ctx.arc(0, 0, 1, 0, 2 * Math.PI);
          ctx.fill();
          ctx.restore();
        },
        line: (item) => {
          ctx.lineCap = item.lineCap;
          ctx.strokeStyle = item.stroke;
          ctx.lineWidth = item.strokeWidth;
          if (item.opacity !== undefined) {
            ctx.globalAlpha = item.opacity;
          }
          ctx.beginPath();
          ctx.moveTo(item.from[0], item.from[1]);
          ctx.lineTo(item.to[0], item.to[1]);
          ctx.stroke();
          if (item.opacity !== undefined) {
            ctx.globalAlpha = 1;
          }
          if (item.lineCap !== 'round') {
            ctx.lineCap = 'round';
          }
        },
        circle: (item) => {
          ctx.fillStyle = item.fill;
          if (item.opacity !== undefined) {
            ctx.globalAlpha = item.opacity;
          }
          ctx.beginPath();
          ctx.arc(item.center[0], item.center[1], item.radius, 0, 2 * Math.PI);
          ctx.fill();
          if (item.opacity !== undefined) {
            ctx.globalAlpha = 1;
          }
        },
        polygon: (item) => {
          if (item.points.length === 0) {
            return;
          }
          ctx.lineCap = item.lineCap ?? 'round';
          ctx.lineJoin = item.lineJoin ?? 'round';
          ctx.beginPath();
          for (let i = 0; i < item.points.length; i += 1) {
            const q = item.points[i];
            if (!q) {
              continue;
            }
            if (i === 0) {
              ctx.moveTo(q[0], q[1]);
            } else {
              ctx.lineTo(q[0], q[1]);
            }
          }
          if (item.closed) {
            ctx.closePath();
          }
          if (item.fill) {
            if (item.fillOpacity !== undefined) {
              ctx.globalAlpha = item.fillOpacity;
            }
            ctx.fillStyle = item.fill;
            ctx.fill();
            if (item.fillOpacity !== undefined) {
              ctx.globalAlpha = 1;
            }
          }
          if (item.stroke && item.strokeWidth !== undefined && item.strokeWidth > 0) {
            if (item.strokeOpacity !== undefined) {
              ctx.globalAlpha = item.strokeOpacity;
            }
            ctx.strokeStyle = item.stroke;
            ctx.lineWidth = item.strokeWidth;
            ctx.stroke();
            if (item.strokeOpacity !== undefined) {
              ctx.globalAlpha = 1;
            }
          }
        },
        seam: (item) => {
          ctx.save();
          capsulePath2D(ctx, item.clipCapsule.a, item.clipCapsule.b, item.clipCapsule.radius);
          ctx.clip();
          ctx.beginPath();
          ctx.arc(
            item.clipCircle.center[0],
            item.clipCircle.center[1],
            item.clipCircle.radius,
            0,
            2 * Math.PI,
          );
          ctx.clip();
          ctx.strokeStyle = item.color;
          ctx.lineWidth = item.otherCapsule.width;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(item.otherCapsule.a[0], item.otherCapsule.a[1]);
          ctx.lineTo(item.otherCapsule.b[0], item.otherCapsule.b[1]);
          ctx.stroke();
          ctx.restore();
        },
      }),
    );
  }
}
