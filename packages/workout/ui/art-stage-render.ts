import type { MotionClip, Pose, PropScene, Vec2, Vec3 } from '@repo/workout/types/mannequin-core';
import type { ClipFraming } from '@repo/workout/types/mannequin-render';
import type { StageDrawingContext } from '@repo/workout/ui/art-stage-context';
import * as Cut3d from '@repo/workout/ui/art-stage-cut3d';
import * as StageEnv from '@repo/workout/ui/art-stage-env';
import type {
  ArtStageVariant,
  StageProjection,
  StageThemeColors,
} from '@repo/workout/ui/art-stage-env';
import type { ScreenCalloutLeader } from '@repo/workout/ui/art-stage-mesh-props';
import * as StageMotion from '@repo/workout/ui/art-stage-motion';
import type { MovementPhaseSnapshot } from '@repo/workout/ui/art-stage-motion';
import type { MuscleActivationProfile } from '@repo/workout/ui/art-stage-muscles';
import * as StageShadows from '@repo/workout/ui/art-stage-shadows';
import * as StageTrail from '@repo/workout/ui/art-stage-trail';
import * as Cut3dConfig from '@repo/workout/ui/kinetic-cut3d-config';
import type { KineticCut3dConfig } from '@repo/workout/ui/kinetic-cut3d-config';
import * as Skeleton from '@repo/workout/ui/mannequin-skeleton';
import * as Vec from '@repo/workout/ui/mannequin-vec';

export type PaintArtStageOptions = {
  readonly ctx: StageDrawingContext;
  readonly clip: MotionClip;
  readonly framing: ClipFraming | null;
  readonly seconds: number;
  readonly yaw: number;
  readonly pitch?: number;
  readonly zoom?: number;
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
  readonly cut3dConfig?: KineticCut3dConfig;
  readonly onCallout?: (leader: ScreenCalloutLeader | null) => void;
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
  ctx.lineWidth = proj.scale * 0.14;
  for (const [from3, to3, weight] of segments) {
    if (weight < 0.22) {
      continue;
    }
    const a = proj.worldToPx(from3);
    const b = proj.worldToPx(to3);
    ctx.globalAlpha = Vec.clamp(weight * 0.72, 0.14, 0.8);
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
  }
  ctx.restore();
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
  darkMode: boolean,
  cut3dConfig?: KineticCut3dConfig,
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
  Cut3d.paintCut3dVectorAthlete({
    ctx,
    pose: ghostSample.pose,
    scene: null,
    yaw,
    pitch,
    proj: ghostProj,
    colors,
    darkMode,
    ...(cut3dConfig ? { cut3dConfig } : {}),
  });
  ctx.restore();
}

function paintVectorStagePass(args: {
  readonly ctx: StageDrawingContext;
  readonly clip: MotionClip;
  readonly pose: Pose;
  readonly scene: PropScene | null;
  readonly framing: ClipFraming | null;
  readonly phase: MovementPhaseSnapshot;
  readonly seconds: number;
  readonly yaw: number;
  readonly pitch: number;
  readonly width: number;
  readonly height: number;
  readonly variant: ArtStageVariant;
  readonly darkMode: boolean;
  readonly warmAura: boolean;
  readonly closeFraming: boolean;
  readonly localizedMuscles: boolean;
  readonly still: boolean;
  readonly inTransition: boolean;
  readonly transitionProgress: number;
  readonly ghostClip: MotionClip | null;
  readonly ghostFraming: ClipFraming | null;
  readonly cut3dConfig: KineticCut3dConfig | undefined;
  readonly onCallout: ((leader: ScreenCalloutLeader | null) => void) | undefined;
}): void {
  const {
    ctx,
    clip,
    pose,
    scene,
    framing,
    phase,
    seconds,
    yaw,
    pitch,
    width,
    height,
    variant,
    darkMode,
    warmAura,
    closeFraming,
    localizedMuscles,
    still,
    inTransition,
    transitionProgress,
    ghostClip,
    ghostFraming,
    cut3dConfig,
    onCallout,
  } = args;
  const activeConfig = cut3dConfig ?? Cut3dConfig.HARVESTED_CUT3D_CONFIG;
  const colors =
    closeFraming || activeConfig.mode === 'studio-clay'
      ? StageEnv.resolveCloseStageColors(darkMode)
      : StageEnv.resolveThemeColors(variant, warmAura, darkMode);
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
    phase.groundForce,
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
      darkMode,
      cut3dConfig,
    );
  }
  StageShadows.paintGroundedShadows(ctx, pose, proj, colors, phase.groundForce);
  if (!localizedMuscles) {
    paintMuscleActivationGlow(ctx, pose, proj, colors, phase.muscles);
  }
  if (!still && activeConfig.wakeBlades > 0) {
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
  Cut3d.paintCut3dVectorAthlete({
    ctx,
    pose,
    scene,
    yaw,
    pitch,
    width,
    height,
    proj,
    colors,
    darkMode,
    ...(inTransition ? {} : { muscles: phase.muscles }),
    ...(cut3dConfig ? { cut3dConfig } : {}),
    ...(onCallout ? { onCallout } : {}),
  });
}

const DEFAULT_STAGE_OPTS = {
  pitch: Skeleton.CAMERA_PITCH,
  zoom: 1,
  warmAura: false,
  ghostClip: null,
  ghostFraming: null,
  transitionFromPose: null,
  transitionProgress: 1,
  localizedMuscles: false,
  still: false,
  closeFraming: false,
} as const;

export function paintArtDirectedStage(options: PaintArtStageOptions): MovementPhaseSnapshot {
  const merged = { ...DEFAULT_STAGE_OPTS, ...options };
  const darkMode = merged.darkMode ?? merged.variant !== 'sunlit';
  const {
    ctx,
    clip,
    framing,
    seconds,
    yaw,
    pitch,
    zoom,
    width,
    height,
    variant,
    warmAura,
    ghostClip,
    ghostFraming,
    transitionFromPose,
    transitionProgress,
    localizedMuscles,
    still,
    closeFraming,
    cut3dConfig,
    onCallout,
  } = merged;
  const sample = StageMotion.evaluateRefinedStageSample(clip, seconds);
  const inTransition = transitionFromPose !== null && transitionProgress < 0.999;
  const pose = inTransition
    ? StageMotion.blendTransitionPose(transitionFromPose, sample.pose, transitionProgress)
    : sample.pose;
  const scene = inTransition && transitionProgress < 0.35 ? null : sample.scene;

  if (Cut3d.isBrowserCanvas2D(ctx) && width >= 48 && height >= 48) {
    const rendered = Cut3d.paintCanvas2dCut3dStage({
      ctx,
      clip,
      pose,
      scene,
      framing,
      phase: sample.phase,
      seconds,
      yaw,
      pitch,
      zoom,
      width,
      height,
      darkMode,
      inTransition,
      still,
      ...(cut3dConfig ? { cut3dConfig } : {}),
      ...(onCallout ? { onCallout } : {}),
    });
    if (rendered) {
      return sample.phase;
    }
  }

  paintVectorStagePass({
    ctx,
    clip,
    pose,
    scene,
    framing,
    phase: sample.phase,
    seconds,
    yaw,
    pitch,
    width,
    height,
    variant,
    darkMode,
    warmAura,
    closeFraming,
    localizedMuscles,
    still,
    inTransition,
    transitionProgress,
    ghostClip,
    ghostFraming,
    cut3dConfig,
    onCallout,
  });

  return sample.phase;
}
