import type { StageDrawingContext, StageWebGlContext } from '@repo/workout/ui/art-stage-context';
import type { ScreenCalloutLeader } from '@repo/workout/ui/art-stage-mesh-props';
import type { MovementPhaseSnapshot } from '@repo/workout/ui/art-stage-motion';
import * as ArtStageRender from '@repo/workout/ui/art-stage-render';
import * as StageWebGl from '@repo/workout/ui/art-stage-webgl';
import type { KineticCut3dConfig } from '@repo/workout/ui/kinetic-cut3d-config';

import { getLabExercise } from '@/src/gallery-lab-kinetic-clips';
import type { KineticExerciseId } from '@/src/gallery-lab-kinetic-config';

export type RenderKinetic3dSceneInput = {
  readonly exerciseId: KineticExerciseId;
  readonly seconds: number;
  readonly yawOffsetDeg: number;
  readonly pitchDeg?: number;
  readonly zoom?: number;
  readonly width: number;
  readonly height: number;
  readonly dpr?: number;
};

export function renderKinetic3dWebGl(
  gl: StageWebGlContext,
  scene: RenderKinetic3dSceneInput,
  config: KineticCut3dConfig,
  onCallout?: (leader: ScreenCalloutLeader | null) => void,
): MovementPhaseSnapshot | null {
  const loaded = getLabExercise(scene.exerciseId);
  return StageWebGl.paintWebGlArtStage({
    gl,
    clip: loaded.clip,
    framing: loaded.framing,
    seconds: scene.seconds,
    yaw: loaded.baseYaw + scene.yawOffsetDeg,
    pitch: scene.pitchDeg ?? 9,
    zoom: scene.zoom ?? 1,
    width: Math.max(1, scene.width),
    height: Math.max(1, scene.height),
    dpr: scene.dpr ?? 1,
    variant: 'sunlit',
    darkMode: config.darkMode,
    cut3dConfig: config,
    ...(onCallout ? { onCallout } : {}),
  });
}

export function renderKinetic3dVector(
  ctx: StageDrawingContext,
  scene: RenderKinetic3dSceneInput,
  config: KineticCut3dConfig,
  onCallout?: (leader: ScreenCalloutLeader | null) => void,
): MovementPhaseSnapshot {
  const loaded = getLabExercise(scene.exerciseId);
  return ArtStageRender.paintArtDirectedStage({
    ctx,
    clip: loaded.clip,
    framing: loaded.framing,
    seconds: scene.seconds,
    yaw: loaded.baseYaw + scene.yawOffsetDeg,
    pitch: scene.pitchDeg ?? 9,
    zoom: scene.zoom ?? 1,
    width: Math.max(1, scene.width),
    height: Math.max(1, scene.height),
    variant: 'sunlit',
    darkMode: config.darkMode,
    localizedMuscles: true,
    closeFraming: true,
    cut3dConfig: config,
    ...(onCallout ? { onCallout } : {}),
  });
}
