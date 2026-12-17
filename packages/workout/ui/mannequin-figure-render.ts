import type { MotionClip, Pose, PropScene, Vec2 } from '@repo/workout/types/mannequin-core';
import type {
  BodyPart,
  BuildMannequinFrameOptions,
  BuildStillFrameOptions,
  ClipFraming,
  DrawPropItem,
  MannequinDrawFrame,
  MannequinDrawOp,
  MannequinPalette,
  SeamOp,
} from '@repo/workout/types/mannequin-render';
import * as MannequinEmit from '@repo/workout/ui/mannequin-emit';
import * as FigureGeometry from '@repo/workout/ui/mannequin-figure-geometry';
import * as PaintOrder from '@repo/workout/ui/mannequin-paint-order';
import * as PropsProject from '@repo/workout/ui/mannequin-props-project';
import * as Skeleton from '@repo/workout/ui/mannequin-skeleton';
import * as Vec from '@repo/workout/ui/mannequin-vec';

const VIEW_WIDTH_M = 2.5;
const VIEW_HEIGHT_M = 2.05;
const OUTLINE_M = 0.02;
const MIN_OUTLINE_PX = 1;
const SEAM_BLEED_PX = 1.5;
const FACE_MARK_M = 0.022;
const FRAMING_TOP_M = 0.12;
const FRAMING_BOTTOM_M = -0.08;
const FRAMING_SAMPLES = 24;
const FRAMING_TURNS: ReadonlyArray<number> = [0, 45, 90, 135];

function sampleClipTimes(clip: MotionClip): number[] {
  const span = clip.spanS || clip.repS || 0;
  if (span <= 0) {
    return [0];
  }
  const times: number[] = [];
  for (let i = 0; i <= FRAMING_SAMPLES; i += 1) {
    times.push((span * i) / FRAMING_SAMPLES);
  }
  for (const kt of clip.keyTimes) {
    if (kt >= 0 && kt <= span) {
      times.push(kt);
    }
  }
  return times;
}

/**
 * Computes a fixed whole-cycle 3D framing envelope for a clip so the body and
 * floor stay anchored inside a motion dead zone during in-place movements
 * (such as leg kicks) and spin smoothly around one center during 360° orbit.
 */
export function computeClipFraming(clip: MotionClip, pitch = Skeleton.CAMERA_PITCH): ClipFraming {
  const times = sampleClipTimes(clip);
  const samples = times.map((t) => ({
    pose: clip.poseAt(t),
    scene: clip.sceneAt(t),
  }));

  let worldMinX = Infinity;
  let worldMaxX = -Infinity;
  let worldMinZ = Infinity;
  let worldMaxZ = -Infinity;
  for (const sample of samples) {
    for (const q of FigureGeometry.framePoints(sample.pose, 0, pitch, sample.scene)) {
      worldMinX = Math.min(worldMinX, q[0]);
      worldMaxX = Math.max(worldMaxX, q[0]);
    }
    for (const q of FigureGeometry.framePoints(sample.pose, 90, pitch, sample.scene)) {
      const z = -q[0];
      worldMinZ = Math.min(worldMinZ, z);
      worldMaxZ = Math.max(worldMaxZ, z);
    }
  }
  const anchorX = Number.isFinite(worldMinX) ? (worldMinX + worldMaxX) / 2 : 0;
  const anchorZ = Number.isFinite(worldMinZ) ? (worldMinZ + worldMaxZ) / 2 : 0;

  let lo = FRAMING_BOTTOM_M;
  let hi = 0;
  let maxSpanX = 0.5;
  for (const turn of FRAMING_TURNS) {
    const anchorFloorY = Skeleton.projectPoint([anchorX, 0, anchorZ], turn, pitch)[1];
    for (const sample of samples) {
      const pts = FigureGeometry.framePoints(sample.pose, turn, pitch, sample.scene);
      let minX = Infinity;
      let maxX = -Infinity;
      for (const q of pts) {
        minX = Math.min(minX, q[0]);
        maxX = Math.max(maxX, q[0]);
        lo = Math.min(lo, q[1] - anchorFloorY);
        hi = Math.max(hi, q[1] - anchorFloorY);
      }
      if (Number.isFinite(minX)) {
        maxSpanX = Math.max(maxSpanX, maxX - minX);
      }
    }
  }

  return {
    anchorX,
    anchorZ,
    lo,
    hi: hi + FRAMING_TOP_M,
    maxSpanX,
  };
}

function applyHorizontalDeadZone(
  baseCamX: number,
  deadHalfW: number,
  poseMinX: number,
  poseMaxX: number,
): number {
  const overflowLeft = baseCamX - deadHalfW - poseMinX;
  const overflowRight = poseMaxX - (baseCamX + deadHalfW);
  if (overflowLeft <= 0 && overflowRight <= 0) {
    return baseCamX;
  }
  if (overflowRight > 0 && overflowLeft <= 0) {
    return baseCamX + overflowRight;
  }
  if (overflowLeft > 0 && overflowRight <= 0) {
    return baseCamX - overflowLeft;
  }
  return (poseMinX + poseMaxX) / 2;
}

function emitCapsuleSeams(
  ops: MannequinDrawOp[],
  part: Extract<BodyPart, { kind: 'capsule' }>,
  toPx: (q: Vec2) => Vec2,
  scale: number,
  o: number,
  palette: MannequinPalette,
  painted: ReadonlyArray<BodyPart>,
): void {
  const r = (part.width * scale) / 2 + o;
  const partA = toPx(part.a);
  const partB = toPx(part.b);
  for (let index = 0; index < painted.length; index += 1) {
    const other = painted[index];
    if (!other || other.kind !== 'capsule') {
      continue;
    }
    for (let end = 0; end < part.joints.length; end += 1) {
      const joint = part.joints[end];
      if (!joint || !other.joints.includes(joint) || !FigureGeometry.sharesSeam(part, other)) {
        continue;
      }
      const at = end === 0 ? part.a : part.b;
      if (
        painted.slice(index + 1).some((between) => FigureGeometry.comesNear(between, at, r / scale))
      ) {
        continue;
      }
      const j = toPx(at);
      const seamOp: SeamOp = {
        kind: 'seam',
        clipCapsule: { a: partA, b: partB, radius: r + SEAM_BLEED_PX },
        clipCircle: { center: j, radius: r + SEAM_BLEED_PX },
        otherCapsule: { a: toPx(other.a), b: toPx(other.b), width: other.width * scale },
        joint: j,
        color: palette[other.tone],
      };
      ops.push(seamOp);
    }
  }
}

function emitPartOps(
  ops: MannequinDrawOp[],
  part: BodyPart,
  toPx: (q: Vec2) => Vec2,
  scale: number,
  o: number,
  palette: MannequinPalette,
  painted: ReadonlyArray<BodyPart>,
): void {
  if (part.kind === 'capsule') {
    ops.push({
      kind: 'line',
      from: toPx(part.a),
      to: toPx(part.b),
      stroke: palette.outline,
      strokeWidth: part.width * scale + 2 * o,
      lineCap: 'round',
    });
    emitCapsuleSeams(ops, part, toPx, scale, o, palette, painted);
    ops.push({
      kind: 'line',
      from: toPx(part.a),
      to: toPx(part.b),
      stroke: palette[part.tone],
      strokeWidth: part.width * scale,
      lineCap: 'round',
    });
    return;
  }

  if (part.kind === 'hull') {
    const pts = part.points.map(toPx);
    ops.push(
      {
        kind: 'polygon',
        points: pts,
        closed: true,
        fill: palette.outline,
        stroke: palette.outline,
        strokeWidth: part.width * scale + 2 * o,
        lineJoin: 'round',
        lineCap: 'round',
      },
      {
        kind: 'polygon',
        points: pts,
        closed: true,
        fill: palette[part.tone],
        stroke: palette[part.tone],
        strokeWidth: part.width * scale,
        lineJoin: 'round',
        lineCap: 'round',
      },
    );
    return;
  }

  const center = toPx(part.at);
  ops.push(
    { kind: 'circle', center, radius: part.radius * scale + o, fill: palette.outline },
    { kind: 'circle', center, radius: part.radius * scale, fill: palette[part.tone] },
  );
  if (part.face.alpha > 0) {
    ops.push({
      kind: 'circle',
      center: toPx(part.face.at),
      radius: Math.max(FACE_MARK_M * scale, o),
      fill: palette.outline,
      opacity: part.face.alpha,
    });
  }
}

function computeFramedFloorTransform(params: {
  readonly pose: Pose;
  readonly yaw: number;
  readonly pitch: number;
  readonly scene: PropScene | null;
  readonly w: number;
  readonly h: number;
  readonly margin: number;
  readonly camera: BuildMannequinFrameOptions['camera'];
  readonly framing: ClipFraming;
  readonly explicitScale: number | undefined;
  readonly explicitFloorPx: number | undefined;
  readonly viewWidthM: number;
  readonly viewHeightM: number;
}): { readonly scale: number; readonly toPx: (q: Vec2) => Vec2 } {
  const {
    pose,
    yaw,
    pitch,
    scene,
    w,
    h,
    margin,
    camera,
    framing,
    explicitScale,
    explicitFloorPx,
    viewWidthM,
    viewHeightM,
  } = params;
  const projectedAnchor = Skeleton.projectPoint([framing.anchorX, 0, framing.anchorZ], yaw, pitch);
  const baseCamX = camera?.x ?? projectedAnchor[0];
  const baseFloorY = camera?.floor ?? projectedAnchor[1];
  const availW = Math.max(1, w * (1 - 2 * margin));
  const availH = Math.max(1, h * (1 - 2 * margin));
  const full = Math.min(availW / viewWidthM, availH / viewHeightM);
  const spanY = Math.max(framing.hi - framing.lo, 0.5);
  const scale = explicitScale ?? Math.min(full, availW / framing.maxSpanX, availH / spanY);
  const centre = h * 0.5 + ((framing.hi + framing.lo) / 2) * scale;
  const floorPx =
    explicitFloorPx ?? Vec.clamp(centre, h * margin, h * (1 - margin) + FRAMING_BOTTOM_M * scale);
  const fpts = FigureGeometry.framePoints(pose, yaw, pitch, scene);
  let poseMinX = Infinity;
  let poseMaxX = -Infinity;
  for (const q of fpts) {
    poseMinX = Math.min(poseMinX, q[0]);
    poseMaxX = Math.max(poseMaxX, q[0]);
  }
  const deadHalfW = availW / (2 * scale);
  const camX =
    camera?.x !== undefined || !Number.isFinite(poseMinX)
      ? baseCamX
      : applyHorizontalDeadZone(baseCamX, deadHalfW, poseMinX, poseMaxX);
  return {
    scale,
    toPx: ([sx, sy]: Vec2): Vec2 => [
      w / 2 + (sx - camX) * scale,
      floorPx - (sy - baseFloorY) * scale,
    ],
  };
}

function computeFrameTransform(params: {
  readonly pose: Pose;
  readonly yaw: number;
  readonly pitch: number;
  readonly scene: PropScene | null;
  readonly parts: ReadonlyArray<BodyPart>;
  readonly props: ReadonlyArray<DrawPropItem>;
  readonly w: number;
  readonly h: number;
  readonly showFloor: boolean;
  readonly margin: number;
  readonly camera: BuildMannequinFrameOptions['camera'];
  readonly framing: ClipFraming | undefined;
  readonly explicitScale: number | undefined;
  readonly explicitFloorPx: number | undefined;
  readonly viewWidthM: number;
  readonly viewHeightM: number;
}): { readonly scale: number; readonly toPx: (q: Vec2) => Vec2 } {
  const {
    pose,
    yaw,
    pitch,
    scene,
    parts,
    props,
    w,
    h,
    showFloor,
    margin,
    camera,
    framing,
    explicitScale,
    explicitFloorPx,
    viewWidthM,
    viewHeightM,
  } = params;

  if (camera !== undefined && explicitScale !== undefined && explicitFloorPx !== undefined) {
    return {
      scale: explicitScale,
      toPx: ([sx, sy]: Vec2): Vec2 => [
        w / 2 + (sx - camera.x) * explicitScale,
        explicitFloorPx - (sy - camera.floor) * explicitScale,
      ],
    };
  }

  if (showFloor && framing !== undefined) {
    return computeFramedFloorTransform({
      pose,
      yaw,
      pitch,
      scene,
      w,
      h,
      margin,
      camera,
      framing,
      explicitScale,
      explicitFloorPx,
      viewWidthM,
      viewHeightM,
    });
  }

  if (showFloor) {
    const fpts = FigureGeometry.framePoints(pose, yaw, pitch, scene);
    const xs = fpts.map((q) => q[0]);
    const ys = fpts.map((q) => q[1]);
    const floorY =
      camera?.floor ?? Skeleton.projectPoint([pose.pelvis[0], 0, pose.pelvis[2]], yaw, pitch)[1];
    const camX = camera?.x ?? (Math.min(...xs) + Math.max(...xs)) / 2;
    const lo = Math.min(FRAMING_BOTTOM_M, ...ys.map((y) => y - floorY));
    const hi = Math.max(0, ...ys.map((y) => y - floorY)) + FRAMING_TOP_M;
    const spanX = Math.max(Math.max(...xs) - Math.min(...xs), 0.5);
    const spanY = Math.max(hi - lo, 0.5);
    const availW = Math.max(1, w * (1 - 2 * margin));
    const availH = Math.max(1, h * (1 - 2 * margin));
    const full = Math.min(availW / viewWidthM, availH / viewHeightM);
    const scale = explicitScale ?? Math.min(full, availW / spanX, availH / spanY);
    const centre = h * 0.5 + ((hi + lo) / 2) * scale;
    const floorPx =
      explicitFloorPx ?? Vec.clamp(centre, h * margin, h * (1 - margin) + FRAMING_BOTTOM_M * scale);
    return {
      scale,
      toPx: ([sx, sy]: Vec2): Vec2 => [
        w / 2 + (sx - camX) * scale,
        floorPx - (sy - floorY) * scale,
      ],
    };
  }

  const points: Vec2[] = [...parts, ...props].flatMap(FigureGeometry.itemPoints);
  const xs = points.map((p) => p[0]);
  const ys = [...points.map((p) => p[1]), 0];
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const scale =
    explicitScale ?? (Math.min(w, h) * (1 - 2 * margin)) / Math.max(maxX - minX, maxY - minY, 0.5);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  return {
    scale,
    toPx: ([sx, sy]: Vec2): Vec2 => [w / 2 + (sx - cx) * scale, h / 2 - (sy - cy) * scale],
  };
}

export function buildMannequinFrame(options: BuildMannequinFrameOptions): MannequinDrawFrame {
  const {
    pose,
    yaw,
    scene = null,
    width,
    height,
    palette = FigureGeometry.DEFAULT_LIGHT_PALETTE,
    showFloor = true,
    margin = 0.1,
    pitch = Skeleton.CAMERA_PITCH,
    camera,
    framing,
    scale: explicitScale,
    floorPx: explicitFloorPx,
    viewWidthM = VIEW_WIDTH_M,
    viewHeightM = VIEW_HEIGHT_M,
  } = options;

  const w = Math.max(1, width);
  const h = Math.max(1, height);
  const list = PropsProject.drawList(pose, yaw, pitch, scene);
  const props = list.items.filter((item): item is DrawPropItem => item.type === 'prop');
  const parts = FigureGeometry.bodyParts(pose, yaw, pitch);

  const { scale, toPx } = computeFrameTransform({
    pose,
    yaw,
    pitch,
    scene,
    parts,
    props,
    w,
    h,
    showFloor,
    margin,
    camera,
    framing,
    explicitScale,
    explicitFloorPx,
    viewWidthM,
    viewHeightM,
  });

  const outlineWidth = Math.max(OUTLINE_M * scale, MIN_OUTLINE_PX);
  const ops: MannequinDrawOp[] = [];

  if (showFloor) {
    MannequinEmit.emitFloorOps(ops, list.mat, toPx, scale, palette);
    MannequinEmit.emitShadowOp(ops, pose, yaw, pitch, toPx, palette);
  }

  const painted: BodyPart[] = [];
  for (const item of PaintOrder.paintOrder(parts, props, yaw, pitch)) {
    if (FigureGeometry.isSolidItem(item)) {
      for (const face of item.items) {
        MannequinEmit.emitPropOps(ops, face, toPx, scale, outlineWidth, palette);
      }
      continue;
    }
    if (FigureGeometry.isPropGroupItem(item)) {
      for (const shape of item.items) {
        MannequinEmit.emitPropOps(ops, shape, toPx, scale, outlineWidth, palette);
      }
      continue;
    }
    if (!FigureGeometry.isBodyPart(item)) {
      MannequinEmit.emitPropOps(ops, item, toPx, scale, outlineWidth, palette);
      continue;
    }
    emitPartOps(ops, item, toPx, scale, outlineWidth, palette, painted);
    painted.push(item);
  }

  return { width: w, height: h, scale, outlineWidth, yaw, pitch, palette, ops };
}

export function buildStillFrame(options: BuildStillFrameOptions): MannequinDrawFrame | null {
  const {
    timeline,
    index,
    width,
    height,
    palette = FigureGeometry.DEFAULT_LIGHT_PALETTE,
    margin = 0.1,
  } = options;
  const pose = timeline.firstPose(index);
  if (!pose) {
    return null;
  }
  const scene = timeline.firstScene(index);
  const entry = timeline.entries[index];
  const yaw = entry?.yaw ?? Skeleton.CAMERA_YAW.side;
  return buildMannequinFrame({
    pose,
    yaw,
    scene,
    width,
    height,
    palette,
    showFloor: false,
    margin,
  });
}
