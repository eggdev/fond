import type {
  JointName,
  Pose,
  PropScene,
  PropTone,
  Vec2,
  Vec3,
} from '@repo/workout/types/mannequin-core';
import type {
  BodyPart,
  CapsulePart,
  DiscPart,
  DrawPropItem,
  DrawPropLineItem,
  HullPart,
  MannequinPalette,
  PaintOrderItem,
  PropGroupItem,
  SolidPropItem,
} from '@repo/workout/types/mannequin-render';
import * as PropsShapes from '@repo/workout/ui/mannequin-props-shapes';
import * as Skeleton from '@repo/workout/ui/mannequin-skeleton';
import * as Vec from '@repo/workout/ui/mannequin-vec';

const WIDTH_M = { arm: 0.095, leg: 0.12, foot: 0.075, neck: 0.075 } as const;
const TORSO_HALF_DEPTH_M = 0.045;
const TORSO_ROUND_M = 0.11;
const TORSO_SHOULDER_INSET = 0.3;
const TORSO_SHOULDER_RAISE_M = 0.03;
const TORSO_DEPTH_BIAS_M = 0.05;
const FACE_MARK_AT = 0.6;
const FACE_MARK_FADE: readonly [number, number] = [-0.15, 0.05];
export const ORBIT_DEG_PER_WIDTH = 360;
const PIECE_M = 0.2;
const PIECE_MIN_WIDTH_M = 0.03;

const LIMBS: ReadonlyArray<readonly [JointName, JointName, 'l' | 'r', keyof typeof WIDTH_M]> = [
  ['shoulder_l', 'elbow_l', 'l', 'arm'],
  ['elbow_l', 'hand_l', 'l', 'arm'],
  ['shoulder_r', 'elbow_r', 'r', 'arm'],
  ['elbow_r', 'hand_r', 'r', 'arm'],
  ['hip_l', 'knee_l', 'l', 'leg'],
  ['knee_l', 'ankle_l', 'l', 'leg'],
  ['ankle_l', 'toe_l', 'l', 'foot'],
  ['hip_r', 'knee_r', 'r', 'leg'],
  ['knee_r', 'ankle_r', 'r', 'leg'],
  ['ankle_r', 'toe_r', 'r', 'foot'],
];

export const DEFAULT_LIGHT_PALETTE: MannequinPalette = {
  outline: '#16171b',
  l: '#ffffff',
  r: '#5c5f68',
  torso: '#b4b7bf',
  head: '#c2c4ca',
  held: '#1f7ae8',
  fixed: '#8d9098',
  floor: 'rgba(30, 40, 60, 0.13)',
  shadow: 'rgba(25, 30, 40, 0.3)',
};

export const DEFAULT_DARK_PALETTE: MannequinPalette = {
  outline: '#0b0c0f',
  l: '#f4f4f6',
  r: '#585a62',
  torso: '#a4a6ae',
  head: '#9fa0a6',
  held: '#2e8bff',
  fixed: '#6f7178',
  floor: 'rgba(255, 255, 255, 0.075)',
  shadow: 'rgba(0, 0, 0, 0.6)',
};

function meanVec3(list: ReadonlyArray<Vec3>): Vec3 {
  let acc: Vec3 = [0, 0, 0];
  for (const v of list) {
    acc = Vec.add(acc, v);
  }
  return Vec.scale(acc, 1 / Math.max(1, list.length));
}

function meanZ(list: ReadonlyArray<Vec3>): number {
  let sum = 0;
  for (const q of list) {
    sum += q[2];
  }
  return sum / Math.max(1, list.length);
}

export function orbitYaw(startDeg: number, dxPx: number, widthPx: number): number {
  return startDeg - (dxPx / Math.max(1, widthPx)) * ORBIT_DEG_PER_WIDTH;
}

export function normalizeOrbitYaw(yawDeg: number): number {
  return ((Math.round(yawDeg) % 360) + 360) % 360;
}

export function bodyParts(
  pose: Pose,
  yawDegrees: number,
  pitchDegrees = Skeleton.CAMERA_PITCH,
): BodyPart[] {
  const proj = (q: Vec3): Vec3 => Skeleton.projectPoint(q, yawDegrees, pitchDegrees);
  const p = Skeleton.projectPose(pose, yawDegrees, pitchDegrees);
  const at = (joint: JointName): Vec2 => [p[joint][0], p[joint][1]];
  const mid3 = (a: JointName, b: JointName): Vec3 => [
    (pose[a][0] + pose[b][0]) / 2,
    (pose[a][1] + pose[b][1]) / 2,
    (pose[a][2] + pose[b][2]) / 2,
  ];

  const parts: BodyPart[] = LIMBS.map(([a, b, side, size]): CapsulePart => ({
    kind: 'capsule',
    a: at(a),
    b: at(b),
    width: WIDTH_M[size],
    tone: side,
    joints: [a, b],
    depth: (p[a][2] + p[b][2]) / 2,
    at3: mid3(a, b),
  }));

  const across = Vec.sub(pose.shoulder_r, pose.shoulder_l);
  const spine = Vec.normalize(Vec.sub(pose.chest, pose.pelvis)) ?? [0, 1, 0];
  const forward = Vec.normalize(Vec.cross(spine, across)) ?? [1, 0, 0];
  const corners: Vec3[] = [
    Vec.add(
      Vec.add(
        pose.shoulder_l,
        Vec.scale(Vec.sub(pose.chest, pose.shoulder_l), TORSO_SHOULDER_INSET),
      ),
      Vec.scale(spine, TORSO_SHOULDER_RAISE_M),
    ),
    Vec.add(
      Vec.add(
        pose.shoulder_r,
        Vec.scale(Vec.sub(pose.chest, pose.shoulder_r), TORSO_SHOULDER_INSET),
      ),
      Vec.scale(spine, TORSO_SHOULDER_RAISE_M),
    ),
    pose.hip_l,
    pose.hip_r,
  ];
  const box = corners
    .flatMap((c): Vec3[] => [
      Vec.add(c, Vec.scale(forward, TORSO_HALF_DEPTH_M)),
      Vec.add(c, Vec.scale(forward, -TORSO_HALF_DEPTH_M)),
    ])
    .map(proj);
  const torso: HullPart = {
    kind: 'hull',
    points: Vec.hull2(box.map((q): Vec2 => [q[0], q[1]])),
    width: TORSO_ROUND_M,
    tone: 'torso',
    joints: ['shoulder_l', 'shoulder_r', 'hip_l', 'hip_r', 'chest'],
    depth: meanZ(box) + TORSO_DEPTH_BIAS_M,
    at3: meanVec3(corners),
    forward3: forward,
  };
  parts.push(torso);

  const facing = Vec.normalize(Vec.cross(Vec.sub(pose.head, pose.chest), across)) ?? [1, 0, 0];
  const toCamera = proj(facing)[2];
  const faceAt = proj(Vec.add(pose.head, Vec.scale(facing, Skeleton.HEAD_RADIUS * FACE_MARK_AT)));
  const head: DiscPart = {
    kind: 'disc',
    at: at('head'),
    radius: Skeleton.HEAD_RADIUS,
    tone: 'head',
    joints: ['head'],
    depth: p.head[2] + TORSO_DEPTH_BIAS_M,
    at3: pose.head,
    forward3: facing,
    face: {
      at: [faceAt[0], faceAt[1]],
      alpha: Vec.clamp(
        (toCamera - FACE_MARK_FADE[0]) / (FACE_MARK_FADE[1] - FACE_MARK_FADE[0]),
        0,
        1,
      ),
    },
  };
  const neck: CapsulePart = {
    kind: 'capsule',
    a: at('chest'),
    b: at('head'),
    width: WIDTH_M.neck,
    tone: 'head',
    joints: ['chest', 'head'],
    depth: Math.min(torso.depth, head.depth) - 1e-4,
    at3: mid3('chest', 'head'),
    forward3: forward,
  };
  parts.push(neck, head);
  return parts.toSorted((x, y) => x.depth - y.depth);
}

export function sharesSeam(part: BodyPart, other: BodyPart): boolean {
  return (
    part.kind === 'capsule' &&
    other.kind === 'capsule' &&
    part.tone === other.tone &&
    part.joints.some((joint) => other.joints.includes(joint))
  );
}

function segmentDistance(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  const t = len2 > 0 ? Vec.clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2, 0, 1) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}

export function comesNear(part: BodyPart, p: Vec2, reach: number): boolean {
  if (part.kind === 'capsule') {
    return segmentDistance(p, part.a, part.b) < part.width / 2 + reach;
  }
  if (part.kind === 'disc') {
    return Math.hypot(p[0] - part.at[0], p[1] - part.at[1]) < part.radius + reach;
  }
  const { points } = part;
  let inside = false;
  let nearest = Infinity;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const a = points[i];
    const b = points[j];
    if (!a || !b) {
      continue;
    }
    if (
      a[1] > p[1] !== b[1] > p[1] &&
      p[0] < a[0] + ((p[1] - a[1]) * (b[0] - a[0])) / (b[1] - a[1])
    ) {
      inside = !inside;
    }
    nearest = Math.min(nearest, segmentDistance(p, a, b));
  }
  return inside || nearest < part.width / 2 + reach;
}

export function toneOf(item: Pick<DrawPropItem, 'tone' | 'layer'>): PropTone {
  if (item.tone) {
    return item.tone;
  }
  return item.layer === 'back' ? 'fixed' : 'held';
}

export function isBodyPart(item: PaintOrderItem): item is BodyPart {
  return 'kind' in item;
}

export function isSolidItem(item: PaintOrderItem): item is SolidPropItem {
  return 'solid' in item && 'items' in item;
}

export function isPropGroupItem(item: PaintOrderItem): item is PropGroupItem {
  return 'group' in item && 'items' in item;
}

export function anchorOf(item: PaintOrderItem): Vec3 | null {
  if (isBodyPart(item)) {
    return item.at3;
  }
  if (isSolidItem(item) || isPropGroupItem(item)) {
    const anchors = item.items.map(anchorOf).filter((q): q is Vec3 => q !== null);
    if (anchors.length === 0) {
      return null;
    }
    return meanVec3(anchors);
  }
  const w = item.world;
  if (w.a && w.b) {
    return Vec.scale(Vec.add(w.a, w.b), 0.5);
  }
  if (w.c) {
    return w.c;
  }
  if (w.points && w.points.length > 0) {
    return meanVec3(w.points);
  }
  return null;
}

export function linePieces(
  item: DrawPropLineItem,
  yaw: number,
  pitch = Skeleton.CAMERA_PITCH,
): DrawPropLineItem[] {
  const w = item.world;
  if (!w.a || !w.b || item.width < PIECE_MIN_WIDTH_M) {
    return [item];
  }
  const d = Vec.sub(w.b, w.a);
  const len = Math.hypot(d[0], d[1], d[2]);
  const n = Math.max(1, Math.ceil(len / PIECE_M));
  if (n === 1) {
    return [item];
  }
  const wa = w.a;
  const wb = w.b;
  const lerp3 = (t: number): Vec3 => Vec.add(wa, Vec.scale(Vec.sub(wb, wa), t));
  return globalThis.Array.from({ length: n }, (_, i): DrawPropLineItem => {
    const a = lerp3(i / n);
    const b = lerp3((i + 1) / n);
    const pa = Skeleton.projectPoint(a, yaw, pitch);
    const pb = Skeleton.projectPoint(b, yaw, pitch);
    return {
      ...item,
      from: [pa[0], pa[1]],
      to: [pb[0], pb[1]],
      depth: (pa[2] + pb[2]) / 2,
      world: { a, b },
      caps: [i === 0, i === n - 1],
    };
  });
}

export function groupProps(items: ReadonlyArray<DrawPropItem>): (DrawPropItem | PropGroupItem)[] {
  const out: (DrawPropItem | PropGroupItem)[] = [];
  const groups = new Map<string, PropGroupItem>();
  for (const item of items) {
    if (!item.group) {
      out.push(item);
      continue;
    }
    let group = groups.get(item.group);
    if (!group) {
      group = { group: item.group, items: [], depth: 0 };
      groups.set(item.group, group);
      out.push(group);
    }
    group.items.push(item);
  }
  for (const g of groups.values()) {
    g.items.sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0) || a.depth - b.depth);
    let sum = 0;
    for (const item of g.items) {
      sum += item.depth;
    }
    g.depth = sum / Math.max(1, g.items.length);
  }
  return out;
}

function equipmentPoints(pose: Pose, scene: PropScene): [Vec3, number][] {
  const out: [Vec3, number][] = [];
  for (const shape of PropsShapes.propShapes(scene, pose)) {
    if (shape.shape === 'face' && shape.always) {
      continue;
    }
    if (shape.shape === 'line') {
      out.push([shape.a, shape.width / 2], [shape.b, shape.width / 2]);
    } else if (shape.shape === 'ball') {
      out.push([shape.c, shape.r]);
    } else if (shape.shape === 'cylinder') {
      out.push([shape.a, shape.r], [shape.b, shape.r]);
    } else if (shape.shape === 'arch') {
      out.push([shape.hand, shape.half], [shape.bell, shape.r]);
    } else {
      const halfW = shape.shape === 'poly' ? shape.width / 2 : 0;
      for (const q of shape.points) {
        out.push([q, halfW]);
      }
    }
  }
  return out;
}

export function framePoints(
  pose: Pose,
  yaw: number,
  pitch: number,
  scene: PropScene | null,
  equipment: ReadonlyArray<[Vec3, number]> = scene ? equipmentPoints(pose, scene) : [],
): Vec2[] {
  const a = Vec.rad(yaw);
  const b = Vec.rad(pitch);
  const rx = Math.cos(a);
  const rz = -Math.sin(a);
  const tx = Math.sin(a);
  const tz = Math.cos(a);
  const cp = Math.cos(b);
  const sp = Math.sin(b);
  const project = (q: Vec3): Vec2 => [
    q[0] * rx + q[2] * rz,
    q[1] * cp - (q[0] * tx + q[2] * tz) * sp,
  ];
  const points: Vec2[] = Skeleton.JOINTS.map((joint) => project(pose[joint]));
  for (const [q, r] of equipment) {
    const [x, y] = project(q);
    points.push([x - r, y - r], [x + r, y + r]);
  }
  return points;
}

export function itemPoints(item: BodyPart | DrawPropItem): Vec2[] {
  if ('kind' in item) {
    if (item.kind === 'capsule') {
      return [item.a, item.b];
    }
    if (item.kind === 'hull') {
      return item.points;
    }
    return [
      [item.at[0], item.at[1] + item.radius],
      [item.at[0], item.at[1] - item.radius],
    ];
  }
  return item.shape === 'poly' ? item.points : [item.from, item.to];
}
