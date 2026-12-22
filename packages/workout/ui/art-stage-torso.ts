import type { Pose, Vec2, Vec3 } from '@repo/workout/types/mannequin-core';
import type { StageDrawingContext } from '@repo/workout/ui/art-stage-context';
import type { StageProjection, StageThemeColors } from '@repo/workout/ui/art-stage-env';
import * as StageFigure from '@repo/workout/ui/art-stage-figure';
import * as Skeleton from '@repo/workout/ui/mannequin-skeleton';
import * as Vec from '@repo/workout/ui/mannequin-vec';

type SculptSection2D = {
  readonly center: Vec2;
  readonly radiusPx: number;
};

function buildTorsoSections(
  pose: Pose,
  yaw: number,
  pitch: number,
  proj: StageProjection,
): SculptSection2D[] {
  const spineVec = Vec.sub(pose.chest, pose.pelvis);
  const across = Vec.normalize(Vec.sub(pose.shoulder_r, pose.shoulder_l)) ?? [0, 0, 1];
  const spineUp = Vec.normalize(spineVec) ?? [0, 1, 0];
  const forward = Vec.normalize(Vec.cross(spineUp, across)) ?? [1, 0, 0];

  const pPelvis = proj.worldToPx(pose.pelvis);
  const pChest = proj.worldToPx(pose.chest);
  const sdx = pChest[0] - pPelvis[0];
  const sdy = pChest[1] - pPelvis[1];
  const sLen = Math.hypot(sdx, sdy) || 1;
  const n2D: Vec2 = [-sdy / sLen, sdx / sLen];

  const originProj = Skeleton.projectPoint([0, 0, 0], yaw, pitch);
  const projectDeltaPx = (delta3: Vec3): Vec2 => {
    const p = Skeleton.projectPoint(delta3, yaw, pitch);
    return [(p[0] - originProj[0]) * proj.scale, -(p[1] - originProj[1]) * proj.scale];
  };

  const stations: ReadonlyArray<readonly [number, number, number, number]> = [
    [-0.13, 0.066, 0.07, -0.012],
    [0.04, 0.128, 0.09, -0.012],
    [0.18, 0.138, 0.094, -0.006],
    [0.44, 0.118, 0.08, 0.004],
    [0.74, 0.158, 0.104, 0.014],
    [0.98, 0.18, 0.1, 0.01],
    [1.12, 0.066, 0.058, 0.002],
  ];

  return stations.map(([t, halfW, halfD, sway]): SculptSection2D => {
    const c3 = Vec.add(Vec.add(pose.pelvis, Vec.scale(spineVec, t)), Vec.scale(forward, sway));
    const center = proj.worldToPx(c3);
    const rVec = projectDeltaPx(Vec.scale(across, halfW));
    const fVec = projectDeltaPx(Vec.scale(forward, halfD));
    const dotR = rVec[0] * n2D[0] + rVec[1] * n2D[1];
    const dotF = fVec[0] * n2D[0] + fVec[1] * n2D[1];
    const radiusPx = Math.max(3, Math.hypot(dotR, dotF));
    return { center, radiusPx };
  });
}

function traceSmoothRibbonContour(
  ctx: StageDrawingContext,
  sections: ReadonlyArray<SculptSection2D>,
  normal2D: Vec2,
  padPx: number,
): void {
  const first = sections[0];
  const last = sections.at(-1);
  if (!first || !last) {
    return;
  }
  const leftPts: Vec2[] = sections.map((s) => [
    s.center[0] + normal2D[0] * (s.radiusPx + padPx),
    s.center[1] + normal2D[1] * (s.radiusPx + padPx),
  ]);
  const rightPts: Vec2[] = sections
    .map((s): Vec2 => [
      s.center[0] - normal2D[0] * (s.radiusPx + padPx),
      s.center[1] - normal2D[1] * (s.radiusPx + padPx),
    ])
    .toReversed();

  const traceSide = (pts: ReadonlyArray<Vec2>) => {
    for (let i = 0; i < pts.length - 1; i += 1) {
      const curr = pts[i];
      const next = pts[i + 1];
      if (curr && next) {
        const midX = (curr[0] + next[0]) / 2;
        const midY = (curr[1] + next[1]) / 2;
        ctx.quadraticCurveTo(curr[0], curr[1], midX, midY);
      }
    }
    const end = pts.at(-1);
    if (end) {
      ctx.lineTo(end[0], end[1]);
    }
  };

  const startL = leftPts[0] ?? first.center;
  const startR = rightPts[0] ?? last.center;

  ctx.beginPath();
  ctx.moveTo(startL[0], startL[1]);
  traceSide(leftPts);
  ctx.quadraticCurveTo(
    last.center[0] + (last.center[0] - first.center[0]) * 0.08,
    last.center[1] + (last.center[1] - first.center[1]) * 0.08,
    startR[0],
    startR[1],
  );
  traceSide(rightPts);
  ctx.quadraticCurveTo(
    first.center[0] - (last.center[0] - first.center[0]) * 0.1,
    first.center[1] - (last.center[1] - first.center[1]) * 0.1,
    startL[0],
    startL[1],
  );
  ctx.closePath();
}

function paintSculptedHead(
  ctx: StageDrawingContext,
  pose: Pose,
  proj: StageProjection,
  colors: StageThemeColors,
): void {
  const across = Vec.sub(pose.shoulder_r, pose.shoulder_l);
  const neckAxis = Vec.normalize(Vec.sub(pose.head, pose.chest)) ?? [0, 1, 0];
  const facing = Vec.normalize(Vec.cross(neckAxis, across)) ?? [1, 0, 0];

  const craniumCenter = proj.worldToPx(Vec.add(pose.head, Vec.scale(neckAxis, 0.015)));
  const chinPt = proj.worldToPx(
    Vec.add(Vec.add(pose.head, Vec.scale(neckAxis, -0.072)), Vec.scale(facing, 0.056)),
  );
  const browPt = proj.worldToPx(
    Vec.add(Vec.add(pose.head, Vec.scale(neckAxis, 0.018)), Vec.scale(facing, 0.078)),
  );

  const r = Math.max(4, Skeleton.HEAD_RADIUS * proj.scale * 0.96);
  const headGrad = ctx.createRadialGradient(
    craniumCenter[0] - r * 0.36,
    craniumCenter[1] - r * 0.38,
    r * 0.08,
    craniumCenter[0],
    craniumCenter[1],
    r * 1.18,
  );
  headGrad.addColorStop(0, colors.nearHighlight);
  headGrad.addColorStop(0.54, colors.nearCore);
  headGrad.addColorStop(1, colors.nearShadow);

  ctx.save();
  for (const [pad, fill] of [
    [1.25, colors.rimStroke],
    [0, headGrad],
  ] as const) {
    const cr = r + pad;
    const jr = r * 0.56 + pad;
    StageFigure.traceTaperedSegment(ctx, craniumCenter, chinPt, cr, cr * 0.84, jr, 0.45);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  ctx.strokeStyle = colors.rimStroke;
  ctx.globalAlpha = 0.42;
  ctx.lineWidth = 1.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(
    craniumCenter[0] * 0.45 + browPt[0] * 0.55,
    craniumCenter[1] * 0.45 + browPt[1] * 0.55,
  );
  ctx.lineTo(browPt[0], browPt[1]);
  ctx.stroke();
  ctx.restore();
}

export function paintAnatomicalTorsoAndHead(
  ctx: StageDrawingContext,
  pose: Pose,
  yaw: number,
  pitch: number,
  proj: StageProjection,
  colors: StageThemeColors,
): void {
  const pPelvis = proj.worldToPx(pose.pelvis);
  const pChest = proj.worldToPx(pose.chest);
  const pHead = proj.worldToPx(pose.head);
  const sdx = pChest[0] - pPelvis[0];
  const sdy = pChest[1] - pPelvis[1];
  const sLen = Math.hypot(sdx, sdy) || 1;
  const normal2D: Vec2 = [-sdy / sLen, sdx / sLen];
  const sections = buildTorsoSections(pose, yaw, pitch, proj);
  const maxR = Math.max(...sections.map((s) => s.radiusPx), 8);

  const rNeckBase = Math.max(2.5, proj.scale * 0.044);
  const rNeckTop = Math.max(2.2, proj.scale * 0.036);

  ctx.save();
  ctx.fillStyle = colors.rimStroke;
  StageFigure.traceTaperedSegment(
    ctx,
    pChest,
    pHead,
    rNeckBase + 1.2,
    rNeckTop + 1.2,
    rNeckTop + 1.2,
    0.5,
  );
  ctx.fill();
  traceSmoothRibbonContour(ctx, sections, normal2D, 1.3);
  ctx.fill();

  ctx.fillStyle = StageFigure.makeCylinderGrad(
    ctx,
    pChest,
    pHead,
    rNeckBase,
    colors.nearHighlight,
    colors.nearCore,
    colors.nearShadow,
  );
  StageFigure.traceTaperedSegment(ctx, pChest, pHead, rNeckBase, rNeckTop, rNeckTop, 0.5);
  ctx.fill();

  ctx.fillStyle = StageFigure.makeCylinderGrad(
    ctx,
    pPelvis,
    pChest,
    maxR,
    colors.nearHighlight,
    colors.nearCore,
    colors.nearShadow,
  );
  traceSmoothRibbonContour(ctx, sections, normal2D, 0);
  ctx.fill();

  const forward = Skeleton.bodyForward(pose);
  const pFrontChest = proj.worldToPx(Vec.add(pose.chest, Vec.scale(forward, 0.075)));
  const pFrontPelvis = proj.worldToPx(Vec.add(pose.pelvis, Vec.scale(forward, 0.065)));
  ctx.strokeStyle = colors.rimStroke;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pFrontPelvis[0], pFrontPelvis[1]);
  ctx.lineTo(pFrontChest[0], pFrontChest[1]);
  ctx.stroke();
  ctx.restore();

  paintSculptedHead(ctx, pose, proj, colors);
}
