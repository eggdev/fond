import type {
  JointName,
  Pose,
  PropLayer,
  PropScene,
  PropTone,
  Vec2,
  Vec3,
  WorkoutTimeline,
} from '@repo/workout/types/mannequin-core';

export type PropWorldData = {
  a?: Vec3 | undefined;
  b?: Vec3 | undefined;
  c?: Vec3 | undefined;
  r?: number | undefined;
  points?: Vec3[] | undefined;
  normal?: Vec3 | undefined;
  wall?: boolean | undefined;
};

export type DrawLineItem = {
  type: 'line';
  from: Vec2;
  to: Vec2;
  side: 'l' | 'r' | 'c';
  kind: 'torso' | 'girdle' | 'limb';
  depth: number;
};

export type DrawHeadItem = {
  type: 'head';
  at: Vec2;
  radius: number;
  face: Vec2;
  depth: number;
};

export type DrawPropBase = {
  type: 'prop';
  width: number;
  depth: number;
  layer: PropLayer;
  world: PropWorldData;
  tone?: PropTone | undefined;
  group?: string | undefined;
  rank?: number | undefined;
  solid?: string | undefined;
  joints?: JointName[] | undefined;
};

export type DrawPropLineItem = DrawPropBase & {
  shape: 'line';
  from: Vec2;
  to: Vec2;
  caps?: [boolean, boolean] | undefined;
  tiedTo?: Set<string> | undefined;
  source?: DrawPropLineItem | undefined;
};

export type DrawPropPolyItem = DrawPropBase & {
  shape: 'poly';
  points: Vec2[];
  fill: boolean;
  open?: boolean | undefined;
  seeThrough?: boolean | undefined;
  tiedTo?: Set<string> | undefined;
};

export type DrawPropItem = DrawPropLineItem | DrawPropPolyItem;
export type DrawItem = DrawLineItem | DrawHeadItem | DrawPropItem;

export type DrawListResult = {
  items: DrawItem[];
  mat: [Vec2, Vec2, Vec2, Vec2];
};

export type CapsulePart = {
  kind: 'capsule';
  a: Vec2;
  b: Vec2;
  width: number;
  tone: 'l' | 'r' | 'head';
  joints: [JointName, JointName];
  depth: number;
  at3: Vec3;
  forward3?: Vec3 | undefined;
};

export type HullPart = {
  kind: 'hull';
  points: Vec2[];
  width: number;
  tone: 'torso';
  joints: JointName[];
  depth: number;
  at3: Vec3;
  forward3: Vec3;
};

export type DiscPart = {
  kind: 'disc';
  at: Vec2;
  radius: number;
  tone: 'head';
  joints: ['head'];
  depth: number;
  at3: Vec3;
  forward3: Vec3;
  face: {
    at: Vec2;
    alpha: number;
  };
};

export type BodyPart = CapsulePart | HullPart | DiscPart;

export type PropGroupItem = {
  group: string;
  items: DrawPropItem[];
  depth: number;
};

export type SolidPlane = {
  n: Vec3;
  at: Vec3;
};

export type SolidPropItem = {
  solid: string;
  items: DrawPropPolyItem[];
  depth: number;
  planes: SolidPlane[];
};

export type PaintOrderItem = BodyPart | DrawPropItem | PropGroupItem | SolidPropItem;

export type MannequinPalette = {
  outline: string;
  l: string;
  r: string;
  torso: string;
  head: string;
  held: string;
  fixed: string;
  floor: string;
  shadow: string;
};

export type FloorLinesOp = {
  kind: 'floorLines';
  segments: [Vec2, Vec2][];
  stroke: string;
  strokeWidth: number;
};

export type ShadowOp = {
  kind: 'shadow';
  matrix: [number, number, number, number, number, number];
  color: string;
  opacity: number;
};

export type LineOp = {
  kind: 'line';
  from: Vec2;
  to: Vec2;
  stroke: string;
  strokeWidth: number;
  lineCap: 'round' | 'butt';
  opacity?: number | undefined;
};

export type CircleOp = {
  kind: 'circle';
  center: Vec2;
  radius: number;
  fill: string;
  opacity?: number | undefined;
};

export type PolygonOp = {
  kind: 'polygon';
  points: Vec2[];
  closed: boolean;
  fill?: string | undefined;
  stroke?: string | undefined;
  strokeWidth?: number | undefined;
  lineJoin?: 'round' | undefined;
  lineCap?: 'round' | undefined;
  fillOpacity?: number | undefined;
  strokeOpacity?: number | undefined;
};

export type SeamOp = {
  kind: 'seam';
  clipCapsule: { a: Vec2; b: Vec2; radius: number };
  clipCircle: { center: Vec2; radius: number };
  otherCapsule: { a: Vec2; b: Vec2; width: number };
  joint: Vec2;
  color: string;
};

export type MannequinDrawOp = FloorLinesOp | ShadowOp | LineOp | CircleOp | PolygonOp | SeamOp;

export type MannequinDrawFrame = {
  width: number;
  height: number;
  scale: number;
  outlineWidth: number;
  yaw: number;
  pitch: number;
  palette: MannequinPalette;
  ops: MannequinDrawOp[];
};

export type ClipFraming = {
  readonly anchorX: number;
  readonly anchorZ: number;
  readonly lo: number;
  readonly hi: number;
  readonly maxSpanX: number;
};

export type BuildMannequinFrameOptions = {
  pose: Pose;
  yaw: number;
  scene?: PropScene | null | undefined;
  width: number;
  height: number;
  palette?: MannequinPalette | undefined;
  showFloor?: boolean | undefined;
  margin?: number | undefined;
  pitch?: number | undefined;
  camera?: { x: number; floor: number } | undefined;
  framing?: ClipFraming | undefined;
  scale?: number | undefined;
  floorPx?: number | undefined;
  viewWidthM?: number | undefined;
  viewHeightM?: number | undefined;
};

export type BuildStillFrameOptions = {
  timeline: WorkoutTimeline;
  index: number;
  width: number;
  height: number;
  palette?: MannequinPalette | undefined;
  margin?: number | undefined;
};

export type SvgLinePrimitive = {
  tag: 'line';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  stroke: string;
  strokeWidth: number;
  strokeLinecap: 'round' | 'butt';
  opacity?: number | undefined;
};

export type SvgCirclePrimitive = {
  tag: 'circle';
  cx: number;
  cy: number;
  r: number;
  fill: string;
  opacity?: number | undefined;
  transform?: string | undefined;
};

export type SvgPolygonPrimitive = {
  tag: 'polygon';
  points: string;
  fill: string;
  stroke: string;
  strokeWidth?: number | undefined;
  strokeLinejoin?: 'round' | undefined;
  strokeLinecap?: 'round' | undefined;
  fillOpacity?: number | undefined;
  strokeOpacity?: number | undefined;
};

export type SvgPathPrimitive = {
  tag: 'path';
  d: string;
  fill: string;
  stroke: string;
  strokeWidth?: number | undefined;
  strokeLinejoin?: 'round' | undefined;
  strokeLinecap?: 'round' | undefined;
  fillOpacity?: number | undefined;
  strokeOpacity?: number | undefined;
};

export type SvgPrimitive =
  | SvgLinePrimitive
  | SvgCirclePrimitive
  | SvgPolygonPrimitive
  | SvgPathPrimitive;

export type CanvasGradientLike = {
  addColorStop: (offset: number, color: string) => void;
};

export type Canvas2DLike = {
  lineCap: CanvasLineCap;
  lineJoin: CanvasLineJoin;
  lineWidth: number;
  globalAlpha: number;
  strokeStyle: string | CanvasGradientLike | CanvasPattern;
  fillStyle: string | CanvasGradientLike | CanvasPattern;
  save: () => void;
  restore: () => void;
  beginPath: () => void;
  closePath: () => void;
  moveTo: (x: number, y: number) => void;
  lineTo: (x: number, y: number) => void;
  arc: (x: number, y: number, radius: number, startAngle: number, endAngle: number) => void;
  stroke: () => void;
  fill: () => void;
  clip: () => void;
  transform: (a: number, b: number, c: number, d: number, e: number, f: number) => void;
  createRadialGradient: (
    x0: number,
    y0: number,
    r0: number,
    x1: number,
    y1: number,
    r1: number,
  ) => CanvasGradientLike;
};
