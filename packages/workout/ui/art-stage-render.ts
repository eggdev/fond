import type { MotionClip, Pose, PropScene, Vec2, Vec3 } from '@repo/workout/types/mannequin-core';
import type { ClipFraming, DrawPropItem } from '@repo/workout/types/mannequin-render';
import type { StageDrawingContext } from '@repo/workout/ui/art-stage-context';
import * as StageEnv from '@repo/workout/ui/art-stage-env';
import type {
  ArtStageVariant,
  StageProjection,
  StageThemeColors,
} from '@repo/workout/ui/art-stage-env';
import * as StageFigure from '@repo/workout/ui/art-stage-figure';
import * as StageMotion from '@repo/workout/ui/art-stage-motion';
import type { MovementPhaseSnapshot } from '@repo/workout/ui/art-stage-motion';
import type { MuscleActivationProfile } from '@repo/workout/ui/art-stage-muscles';
import * as StageProps from '@repo/workout/ui/art-stage-props';
import * as StageShadows from '@repo/workout/ui/art-stage-shadows';
import * as StageTorso from '@repo/workout/ui/art-stage-torso';
import * as StageTrail from '@repo/workout/ui/art-stage-trail';
import * as PropsProject from '@repo/workout/ui/mannequin-props-project';
import * as Skeleton from '@repo/workout/ui/mannequin-skeleton';
import * as Vec from '@repo/workout/ui/mannequin-vec';

export type PaintArtStageOptions = {
  readonly ctx: StageDrawingContext;
  readonly clip: MotionClip;
  readonly framing: ClipFraming | null;
  readonly seconds: number;
  readonly yaw: number;
  readonly width: number;
  readonly height: number;
  readonly variant: ArtStageVariant;
  readonly darkMode?: boolean;
  readonly localizedMuscles?: boolean;
  readonly still?: boolean;
  readonly closeFraming?: boolean;
  readonly warmAura?: boolean;
  readonly ghostClip?: MotionClip | null;
  readonly ghostFraming?: ClipFraming | null;
  readonly transitionFromPose?: Pose | null;
  readonly transitionProgress?: number;
};

type DepthDrawable = {
  readonly depth: number;
  readonly draw: () => void;
};

function paintMuscleActivationGlow(
  ctx: StageDrawingContext,
  pose: Pose,
  proj: StageProjection,
  colors: StageThemeColors,
  muscles: MuscleActivationProfile,
): void {
  const segments: ReadonlyArray<readonly [Vec3, Vec3, number]> = [
    [pose.hip_l, pose.knee_l, Math.max(muscles.legs[0], muscles.legs[2], muscles.trunk[0])],
    [pose.hip_r, pose.knee_r, Math.max(muscles.legs[1], muscles.legs[3], muscles.trunk[1])],
    [pose.pelvis, pose.chest, Math.max(muscles.trunk[2], muscles.trunk[3])],
    [pose.chest, pose.elbow_l, Math.max(muscles.upper[0], muscles.upper[2])],
    [pose.chest, pose.elbow_r, Math.max(muscles.upper[1], muscles.upper[3])],
  ];
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = colors.muscleGlow;
  ctx.lineWidth = proj.scale * 0.16;
  for (const [from3, to3, weight] of segments) {
    if (weight < 0.18) {
      continue;
    }
    const a = proj.worldToPx(from3);
    const b = proj.worldToPx(to3);
    ctx.globalAlpha = Vec.clamp(weight * 0.92, 0.15, 0.95);
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
  }
  ctx.restore();
}

function paintMuscleBelly(
  ctx: StageDrawingContext,
  proj: StageProjection,
  from: Vec3,
  to: Vec3,
  weight: number,
  width: number,
  color: string,
) {
  if (weight < 0.18) {
    return;
  }
  const a = proj.worldToPx(Vec.lerpVec(from, to, 0.18));
  const b = proj.worldToPx(Vec.lerpVec(from, to, 0.78));
  const center = proj.worldToPx(Vec.lerpVec(from, to, 0.43));
  const radius = Math.max(1, Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.75);
  const tint = ctx.createRadialGradient(center[0], center[1], 0, center[0], center[1], radius);
  tint.addColorStop(0, color);
  tint.addColorStop(1, 'transparent');
  ctx.save();
  ctx.globalAlpha *= weight;
  ctx.fillStyle = tint;
  StageFigure.traceTaperedSegment(
    ctx,
    a,
    b,
    width * proj.scale * 0.6,
    width * proj.scale,
    width * proj.scale * 0.25,
    0.44,
  );
  ctx.fill();
  ctx.restore();
}

function paintSculptedAthlete(
  ctx: StageDrawingContext,
  pose: Pose,
  scene: PropScene | null,
  yaw: number,
  pitch: number,
  proj: StageProjection,
  colors: StageThemeColors,
  muscles?: MuscleActivationProfile,
): void {
  const p = Skeleton.projectPose(pose, yaw, pitch);
  const torsoDepth = (p.pelvis[2] + p.chest[2]) / 2;
  const legLDepth = (p.hip_l[2] + p.knee_l[2] + p.ankle_l[2]) / 3;
  const legRDepth = (p.hip_r[2] + p.knee_r[2] + p.ankle_r[2]) / 3;
  const armLDepth = (p.shoulder_l[2] + p.elbow_l[2] + p.hand_l[2]) / 3;
  const armRDepth = (p.shoulder_r[2] + p.elbow_r[2] + p.hand_r[2]) / 3;

  const list = PropsProject.drawList(pose, yaw, pitch, scene);
  const propItems = list.items.filter((item): item is DrawPropItem => item.type === 'prop');
  const backProps = propItems.filter((item) => item.layer === 'back');
  const heldProps = propItems.filter((item) => item.layer !== 'back');

  for (const prop of backProps) {
    StageProps.paintArtPropItem(ctx, prop, proj.toPx, proj.scale, colors);
  }

  const forward = Skeleton.bodyForward(pose);
  const viewForward = Skeleton.projectPoint(forward, yaw, pitch)[2];
  const front = Vec.clamp(0.5 + viewForward * 1.5, 0, 1);
  const accent = (a: Vec3, b: Vec3, weight: number, width: number) =>
    paintMuscleBelly(ctx, proj, a, b, weight, width, colors.muscleGlow);
  const drawables: DepthDrawable[] = [
    ...(['l', 'r'] as const).flatMap((side, index): DepthDrawable[] => {
      const legDepth = side === 'l' ? legLDepth : legRDepth;
      const armDepth = side === 'l' ? armLDepth : armRDepth;
      const hip = pose[`hip_${side}`];
      const knee = pose[`knee_${side}`];
      const shoulder = pose[`shoulder_${side}`];
      const elbow = pose[`elbow_${side}`];
      return [
        {
          depth: legDepth,
          draw: () => {
            StageFigure.paintAnatomicalLeg(ctx, pose, side, legDepth >= torsoDepth, proj, colors);
            if (muscles) {
              const thigh =
                (muscles.legs[index] ?? 0) * front + (muscles.legs[index + 2] ?? 0) * (1 - front);
              accent(hip, knee, thigh, 0.053);
            }
          },
        },
        {
          depth: armDepth,
          draw: () => {
            StageFigure.paintAnatomicalArm(ctx, pose, side, armDepth >= torsoDepth, proj, colors);
            if (muscles) {
              accent(shoulder, elbow, muscles.upper[index + 2] ?? 0, 0.043);
            }
          },
        },
      ];
    }),
    {
      depth: torsoDepth,
      draw: () => {
        StageTorso.paintAnatomicalTorsoAndHead(ctx, pose, yaw, pitch, proj, colors);
        if (muscles) {
          accent(
            pose.chest,
            pose.pelvis,
            muscles.trunk[3] * front + muscles.trunk[2] * (1 - front),
            0.072,
          );
          for (const [index, side] of (['l', 'r'] as const).entries()) {
            const hip = pose[`hip_${side}`];
            const shoulder = pose[`shoulder_${side}`];
            accent(
              Vec.lerpVec(shoulder, hip, 0.25),
              Vec.lerpVec(shoulder, hip, 0.74),
              (muscles.upper[index] ?? 0) * (1 - front),
              0.038,
            );
            accent(
              Vec.lerpVec(pose.pelvis, hip, 0.6),
              Vec.lerpVec(hip, pose[`knee_${side}`], 0.22),
              (muscles.trunk[index] ?? 0) * (1 - front),
              0.049,
            );
          }
        }
      },
    },
    ...heldProps.map((prop): DepthDrawable => ({
      depth: prop.depth,
      draw: () => StageProps.paintArtPropItem(ctx, prop, proj.toPx, proj.scale, colors),
    })),
  ];

  drawables.sort((a, b) => a.depth - b.depth);
  for (const entry of drawables) {
    entry.draw();
  }
}

function paintGhostSilhouette(
  ctx: StageDrawingContext,
  ghostClip: MotionClip,
  ghostFraming: ClipFraming | null,
  seconds: number,
  yaw: number,
  pitch: number,
  mainProj: StageProjection,
  w: number,
  h: number,
  colors: StageThemeColors,
): void {
  const ghostSample = StageMotion.evaluateRefinedStageSample(ghostClip, seconds * 0.88);
  const subW = w * 0.31;
  const subH = h * 0.54;
  const subProj = StageEnv.buildProjection(
    ghostSample.pose,
    null,
    ghostFraming,
    yaw,
    pitch,
    subW,
    subH,
    0.12,
  );
  const offsetX = w * 0.045;
  const targetFloorY = mainProj.floorY - mainProj.scale * 0.12;
  const offsetY = targetFloorY - subProj.floorY;
  const ghostToPx = (q: Vec2): Vec2 => {
    const [px, py] = subProj.toPx(q);
    return [px + offsetX, py + offsetY];
  };
  const ghostProj: StageProjection = {
    ...subProj,
    toPx: ghostToPx,
    worldToPx: (pt3: Vec3): Vec2 => {
      const p = Skeleton.projectPoint(pt3, yaw, pitch);
      return ghostToPx([p[0], p[1]]);
    },
  };

  const ghostFloorCenter = ghostProj.worldToPx([subProj.anchorX, 0, subProj.anchorZ]);
  StageShadows.paintFootShadow(
    ctx,
    ghostFloorCenter,
    subProj.scale * 0.34,
    subProj.scale * 0.09,
    colors.shadowRgb,
    0.15,
  );
  ctx.save();
  ctx.globalAlpha = 0.28;
  paintSculptedAthlete(ctx, ghostSample.pose, null, yaw, pitch, ghostProj, {
    ...colors,
    jointDot: null,
  });
  ctx.restore();
}

function stageColors(
  variant: ArtStageVariant,
  darkMode: boolean,
  warmAura: boolean,
  closeFraming: boolean,
) {
  return closeFraming
    ? StageEnv.resolveCloseStageColors(darkMode)
    : StageEnv.resolveThemeColors(variant, warmAura, darkMode);
}

export function paintArtDirectedStage(options: PaintArtStageOptions): MovementPhaseSnapshot {
  const {
    ctx,
    clip,
    framing,
    seconds,
    yaw,
    width,
    height,
    variant,
    darkMode = variant !== 'sunlit',
    warmAura,
    ghostClip,
    ghostFraming,
    transitionFromPose,
    transitionProgress,
    localizedMuscles,
    still,
    closeFraming,
  } = {
    warmAura: false,
    ghostClip: null,
    ghostFraming: null,
    transitionFromPose: null,
    transitionProgress: 1,
    localizedMuscles: false,
    still: false,
    closeFraming: false,
    ...options,
  };
  const pitch = Skeleton.CAMERA_PITCH;
  const colors = stageColors(variant, darkMode, warmAura, closeFraming);
  const sample = StageMotion.evaluateRefinedStageSample(clip, seconds);
  const inTransition = transitionFromPose !== null && transitionProgress < 0.999;
  const pose = inTransition
    ? StageMotion.blendTransitionPose(transitionFromPose, sample.pose, transitionProgress)
    : sample.pose;
  const scene = inTransition && transitionProgress < 0.35 ? null : sample.scene;
  const proj = StageEnv.buildProjection(
    pose,
    scene,
    framing,
    yaw,
    pitch,
    width,
    height,
    0.085,
    closeFraming,
  );

  StageEnv.paintBackdropAndFloor(
    ctx,
    width,
    height,
    proj,
    variant,
    warmAura,
    colors,
    seconds,
    sample.phase.groundForce,
    darkMode,
    closeFraming,
  );
  if (ghostClip !== null && width >= 560) {
    paintGhostSilhouette(
      ctx,
      ghostClip,
      ghostFraming,
      seconds,
      yaw,
      pitch,
      proj,
      width,
      height,
      colors,
    );
  }
  StageShadows.paintGroundedShadows(ctx, pose, proj, colors, sample.phase.groundForce);
  if (!localizedMuscles) {
    paintMuscleActivationGlow(ctx, pose, proj, colors, sample.phase.muscles);
  }
  if (!still) {
    StageTrail.paintKineticTrail(
      ctx,
      clip,
      seconds,
      proj,
      variant,
      colors,
      inTransition ? Vec.clamp((transitionProgress - 0.35) / 0.65, 0, 1) : 1,
    );
  }
  paintSculptedAthlete(
    ctx,
    pose,
    scene,
    yaw,
    pitch,
    proj,
    colors,
    localizedMuscles && !inTransition ? sample.phase.muscles : undefined,
  );

  return sample.phase;
}
