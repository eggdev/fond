import type { MotionClip, Pose, PropScene, Vec3 } from '@repo/workout/types/mannequin-core';
import type { ClipFraming } from '@repo/workout/types/mannequin-render';
import type { StageDrawingContext } from '@repo/workout/ui/art-stage-context';
import * as Cut3dBody from '@repo/workout/ui/art-stage-cut3d-body';
import * as Cut3dRaster from '@repo/workout/ui/art-stage-cut3d-raster';
import * as Cut3dRig from '@repo/workout/ui/art-stage-cut3d-rig';
import * as Cut3dShade from '@repo/workout/ui/art-stage-cut3d-shade';
import * as Cut3dVector from '@repo/workout/ui/art-stage-cut3d-vector';
import * as Cut3dWeights from '@repo/workout/ui/art-stage-cut3d-weights';
import type { StageProjection, StageThemeColors } from '@repo/workout/ui/art-stage-env';
import * as MeshGeo from '@repo/workout/ui/art-stage-mesh-geo';
import * as MeshProps from '@repo/workout/ui/art-stage-mesh-props';
import type { ScreenCalloutLeader } from '@repo/workout/ui/art-stage-mesh-props';
import type { MovementPhaseSnapshot } from '@repo/workout/ui/art-stage-motion';
import type { MuscleActivationProfile } from '@repo/workout/ui/art-stage-muscles';
import * as GlScene from '@repo/workout/ui/art-stage-webgl-scene';
import * as Cut3dConfig from '@repo/workout/ui/kinetic-cut3d-config';
import type { KineticCut3dConfig } from '@repo/workout/ui/kinetic-cut3d-config';
import * as Vec from '@repo/workout/ui/mannequin-vec';

const ZERO_MUSCLES: MuscleActivationProfile = {
  legs: [0, 0, 0, 0],
  trunk: [0, 0, 0, 0],
  upper: [0, 0, 0, 0],
  feelLabel: '',
};

type SoftwareRasterPool = {
  offCanvas: HTMLCanvasElement | null;
  offCtx: CanvasRenderingContext2D | null;
  imgData: ImageData | null;
  rw: number;
  rh: number;
  zBuf: Float32Array;
  skPos: Float32Array;
  skNrm: Float32Array;
  skHeat: Float32Array;
  scrX: Float32Array;
  scrY: Float32Array;
  invW: Float32Array;
  boneRows: Float32Array;
  heat: Float32Array;
  readonly propBuilder: MeshGeo.Cut3dMeshBuilder;
};

const pool: SoftwareRasterPool = {
  offCanvas: null,
  offCtx: null,
  imgData: null,
  rw: 0,
  rh: 0,
  zBuf: new Float32Array(0),
  skPos: new Float32Array(0),
  skNrm: new Float32Array(0),
  skHeat: new Float32Array(0),
  scrX: new Float32Array(0),
  scrY: new Float32Array(0),
  invW: new Float32Array(0),
  boneRows: new Float32Array(Cut3dRig.NUM_BONES * 12),
  heat: new Float32Array(16),
  propBuilder: new MeshGeo.Cut3dMeshBuilder(),
};

export function isBrowserCanvas2D(ctx: StageDrawingContext): ctx is CanvasRenderingContext2D {
  return typeof CanvasRenderingContext2D !== 'undefined' && ctx instanceof CanvasRenderingContext2D;
}

function ensureRasterPool(doc: Document, rw: number, rh: number, vCount: number) {
  if (!pool.offCanvas || pool.offCanvas.ownerDocument !== doc) {
    pool.offCanvas = doc.createElement('canvas');
    pool.offCtx = pool.offCanvas.getContext('2d');
    pool.imgData = null;
  }
  if (!pool.offCanvas || !pool.offCtx) {
    return null;
  }
  if (pool.rw !== rw || pool.rh !== rh || !pool.imgData) {
    pool.rw = rw;
    pool.rh = rh;
    pool.offCanvas.width = rw;
    pool.offCanvas.height = rh;
    pool.imgData = pool.offCtx.createImageData(rw, rh);
    pool.zBuf = new Float32Array(rw * rh);
  }
  if (pool.skPos.length < vCount * 3) {
    pool.skPos = new Float32Array(vCount * 3);
    pool.skNrm = new Float32Array(vCount * 3);
    pool.skHeat = new Float32Array(vCount);
    pool.scrX = new Float32Array(vCount);
    pool.scrY = new Float32Array(vCount);
    pool.invW = new Float32Array(vCount);
  }
  return { offCanvas: pool.offCanvas, offCtx: pool.offCtx, imgData: pool.imgData };
}

export function paintCanvas2dCut3dStage(options: {
  readonly ctx: CanvasRenderingContext2D;
  readonly clip: MotionClip;
  readonly pose: Pose;
  readonly scene: PropScene | null;
  readonly framing: ClipFraming | null;
  readonly phase: MovementPhaseSnapshot;
  readonly seconds: number;
  readonly yaw: number;
  readonly pitch: number;
  readonly zoom?: number;
  readonly width: number;
  readonly height: number;
  readonly darkMode: boolean;
  readonly inTransition: boolean;
  readonly still: boolean;
  readonly cut3dConfig?: KineticCut3dConfig;
  readonly onCallout?: (leader: ScreenCalloutLeader | null) => void;
}): boolean {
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
    zoom = 1,
    width,
    height,
    darkMode,
    inTransition,
    still,
    cut3dConfig,
    onCallout,
  } = options;
  const rw = Math.max(64, Math.min(Math.round(width * 1.3), 600));
  const rh = Math.max(64, Math.round((rw * height) / Math.max(1, width)));
  const mesh = Cut3dBody.getSkinnedEcorcheMesh();
  const target = ensureRasterPool(ctx.canvas.ownerDocument, rw, rh, mesh.vertexCount);
  if (!target) {
    return false;
  }

  const config: KineticCut3dConfig = {
    ...(cut3dConfig ?? Cut3dConfig.HARVESTED_CUT3D_CONFIG),
    darkMode,
  };
  const cam = GlScene.buildPerspectiveCamera(
    pose,
    framing,
    Boolean(scene && scene.props.length > 0),
    yaw,
    pitch,
    width / Math.max(1, height),
    false,
    zoom,
  );

  const pixels = target.imgData.data;
  pool.zBuf.fill(0);
  const isClay = config.mode === 'studio-clay';
  Cut3dShade.fillStudioCoveBackground(
    pixels,
    rw,
    rh,
    cam,
    GlScene.buildFloorShadowPoints(pose, scene),
    darkMode,
    isClay,
  );

  const muscles = inTransition ? ZERO_MUSCLES : phase.muscles;
  Cut3dWeights.skinMeshOnCpu(
    mesh,
    Cut3dRig.computeSkinBoneRows(pose, scene, pool.boneRows),
    Cut3dRig.mapMuscleChannelHeat(muscles, config, pool.heat),
    pool.skPos,
    pool.skNrm,
    pool.skHeat,
  );
  Cut3dRaster.projectSkinnedVertices(mesh.vertexCount, pool, cam.viewProj, rw, rh);
  Cut3dRaster.rasterizeSkinnedBody(
    pixels,
    pool,
    rw,
    rh,
    mesh,
    cam,
    config,
    seconds * 0.85 * config.crestScale + (config.seed % 97) * 0.01,
  );

  const frame = MeshGeo.computeTorsoFrame(pose);
  const echoes =
    !still && !inTransition
      ? GlScene.sampleTrailingEchoPoses(clip, seconds, config.wakeBlades)
      : [];
  pool.propBuilder.reset();
  MeshProps.emitEquipmentProps3D(pool.propBuilder, pose, scene);
  MeshGeo.emitWakeEchoBlades3D(pool.propBuilder, pose, frame, echoes, muscles, config);
  Cut3dRaster.rasterizePropAndWakeTriangles(
    pixels,
    pool.zBuf,
    rw,
    rh,
    pool.propBuilder,
    cam,
    darkMode,
    isClay,
  );

  target.offCtx.putImageData(target.imgData, 0, 0);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(target.offCanvas, 0, 0, width, height);
  ctx.restore();

  if (onCallout) {
    const callout = inTransition
      ? null
      : MeshProps.resolvePrimaryMuscleCallout(
          pose,
          phase.muscles,
          frame,
          cam.camPos,
          config.tensionGain,
        );
    onCallout(MeshProps.projectCalloutLeader(callout, cam.viewProj, width, height));
  }
  return true;
}

export function paintCut3dVectorAthlete(options: {
  readonly ctx: StageDrawingContext;
  readonly pose: Pose;
  readonly scene: PropScene | null;
  readonly yaw: number;
  readonly pitch: number;
  readonly width?: number;
  readonly height?: number;
  readonly proj: StageProjection;
  readonly colors: StageThemeColors;
  readonly darkMode: boolean;
  readonly muscles?: MuscleActivationProfile;
  readonly cut3dConfig?: KineticCut3dConfig;
  readonly onCallout?: (leader: ScreenCalloutLeader | null) => void;
}): void {
  const {
    ctx,
    pose,
    scene,
    yaw,
    pitch,
    width = 0,
    height = 0,
    proj,
    colors,
    darkMode,
    muscles = ZERO_MUSCLES,
    cut3dConfig,
    onCallout,
  } = options;
  const config: KineticCut3dConfig = {
    ...(cut3dConfig ?? Cut3dConfig.HARVESTED_CUT3D_CONFIG),
    darkMode,
  };
  Cut3dVector.paintVectorEcorcheFigure({
    ctx,
    pose,
    scene,
    yaw,
    pitch,
    proj,
    colors,
    muscles,
    config,
  });

  if (onCallout && width >= 180 && height >= 120) {
    const yawRad = Vec.rad(yaw);
    const pitchRad = Vec.rad(pitch);
    const viewDir: Vec3 = [
      Math.sin(yawRad) * Math.cos(pitchRad),
      Math.sin(pitchRad),
      Math.cos(yawRad) * Math.cos(pitchRad),
    ];
    const callout = MeshProps.resolvePrimaryMuscleCallout(
      pose,
      muscles,
      MeshGeo.computeTorsoFrame(pose),
      Vec.add(pose.chest, Vec.scale(viewDir, 3)),
      config.tensionGain,
    );
    onCallout(
      callout
        ? MeshProps.formatLeaderFromAnchor(
            ...proj.worldToPx(callout.point),
            callout.label,
            width,
            height,
          )
        : null,
    );
  }
}
