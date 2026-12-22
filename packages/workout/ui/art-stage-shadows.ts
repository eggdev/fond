import type { Pose, Vec2, Vec3 } from '@repo/workout/types/mannequin-core';
import type { StageDrawingContext } from '@repo/workout/ui/art-stage-context';
import type { StageProjection, StageThemeColors } from '@repo/workout/ui/art-stage-env';
import * as Vec from '@repo/workout/ui/mannequin-vec';

export function paintFootShadow(
  ctx: StageDrawingContext,
  center: Vec2,
  rx: number,
  ry: number,
  rgb: readonly [number, number, number],
  alpha: number,
): void {
  if (alpha <= 0.01) {
    return;
  }
  ctx.save();
  ctx.translate(center[0], center[1]);
  ctx.scale(rx, ry);
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  grad.addColorStop(0, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`);
  grad.addColorStop(0.55, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha * 0.45})`);
  grad.addColorStop(1, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0)`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function paintGroundedShadows(
  ctx: StageDrawingContext,
  pose: Pose,
  proj: StageProjection,
  colors: StageThemeColors,
  groundForce = 0.65,
): void {
  const comFloor = proj.worldToPx([pose.pelvis[0], 0, pose.pelvis[2]]);
  paintFootShadow(
    ctx,
    comFloor,
    proj.scale * (0.42 + groundForce * 0.05),
    proj.scale * 0.13,
    colors.shadowRgb,
    0.2 + groundForce * 0.06,
  );
  const feet: ReadonlyArray<readonly [Vec3, Vec3]> = [
    [pose.ankle_l, pose.toe_l],
    [pose.ankle_r, pose.toe_r],
  ];
  for (const [ankle, toe] of feet) {
    const midX = (ankle[0] + toe[0]) / 2;
    const midY = Math.min(ankle[1], toe[1]);
    const midZ = (ankle[2] + toe[2]) / 2;
    const contact = Vec.clamp(1 - midY / 0.45, 0.12, 1);
    const pt = proj.worldToPx([midX, 0, midZ]);
    paintFootShadow(
      ctx,
      pt,
      proj.scale * (0.16 + (1 - contact) * 0.08),
      proj.scale * 0.056,
      colors.shadowRgb,
      (0.34 + groundForce * 0.1) * contact,
    );
  }
}
