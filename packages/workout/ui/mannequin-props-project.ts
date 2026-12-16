import type {
  JointName,
  Pose,
  PropScene,
  Vec2,
  Vec3,
  WorldPropShape,
} from '@repo/workout/types/mannequin-core';
import type { DrawItem, DrawListResult, DrawPropItem } from '@repo/workout/types/mannequin-render';
import * as PropsShapes from '@repo/workout/ui/mannequin-props-shapes';
import * as Skeleton from '@repo/workout/ui/mannequin-skeleton';
import * as Vec from '@repo/workout/ui/mannequin-vec';

const MAT_HALF_LENGTH = 1;
const MAT_HALF_WIDTH = 0.32;
const KETTLEBELL_HANDLE_HALF_M = 0.095;
const KETTLEBELL_HANDLE_PAST_M = 0.045;

const FIGURE_LINES: ReadonlyArray<
  readonly [JointName, JointName, 'l' | 'r' | 'c', 'torso' | 'girdle' | 'limb']
> = [
  ['pelvis', 'chest', 'c', 'torso'],
  ['chest', 'head', 'c', 'torso'],
  ['chest', 'shoulder_l', 'l', 'girdle'],
  ['chest', 'shoulder_r', 'r', 'girdle'],
  ['pelvis', 'hip_l', 'l', 'girdle'],
  ['pelvis', 'hip_r', 'r', 'girdle'],
  ['shoulder_l', 'elbow_l', 'l', 'limb'],
  ['elbow_l', 'hand_l', 'l', 'limb'],
  ['shoulder_r', 'elbow_r', 'r', 'limb'],
  ['elbow_r', 'hand_r', 'r', 'limb'],
  ['hip_l', 'knee_l', 'l', 'limb'],
  ['knee_l', 'ankle_l', 'l', 'limb'],
  ['ankle_l', 'toe_l', 'l', 'limb'],
  ['hip_r', 'knee_r', 'r', 'limb'],
  ['knee_r', 'ankle_r', 'r', 'limb'],
  ['ankle_r', 'toe_r', 'r', 'limb'],
];

function meanDepth(qs: ReadonlyArray<Vec3>): number {
  if (qs.length === 0) {
    return 0;
  }
  let sum = 0;
  for (const q of qs) {
    sum += q[2];
  }
  return sum / qs.length;
}

function projectShapeItems(
  shape: WorldPropShape,
  yawDegrees: number,
  pitchDegrees: number,
): DrawPropItem[] {
  const proj = (q: Vec3): Vec3 => Skeleton.projectPoint(q, yawDegrees, pitchDegrees);
  const yaw = Vec.rad(yawDegrees);
  const pitch = Vec.rad(pitchDegrees);
  const toCamera: Vec3 = [
    Math.sin(yaw) * Math.cos(pitch),
    Math.sin(pitch),
    Math.cos(yaw) * Math.cos(pitch),
  ];

  if (shape.shape === 'line') {
    const a = proj(shape.a);
    const b = proj(shape.b);
    return [
      {
        type: 'prop',
        shape: 'line',
        from: [a[0], a[1]],
        to: [b[0], b[1]],
        width: shape.width,
        depth: (a[2] + b[2]) / 2,
        layer: shape.layer,
        world: { a: shape.a, b: shape.b },
      },
    ];
  }

  if (shape.shape === 'arch') {
    const h = proj(shape.hand);
    const b = proj(shape.bell);
    let d: Vec2 = [h[0] - b[0], h[1] - b[1]];
    const dl = Math.hypot(d[0], d[1]);
    d = dl > 0.02 ? [d[0] / dl, d[1] / dl] : [0, 1];
    const across: Vec2 = [-d[1], d[0]];
    const base: Vec2 = [b[0] + d[0] * shape.r * 0.6, b[1] + d[1] * shape.r * 0.6];
    const reach = Math.max(
      Math.hypot(h[0] - base[0], h[1] - base[1]) + KETTLEBELL_HANDLE_PAST_M,
      KETTLEBELL_HANDLE_HALF_M,
    );
    const points: Vec2[] = globalThis.Array.from({ length: 17 }, (_, i): Vec2 => {
      const a = (Math.PI * i) / 16;
      const w = shape.half * Math.cos(a);
      const l = reach * Math.sin(a);
      return [base[0] + across[0] * w + d[0] * l, base[1] + across[1] * w + d[1] * l];
    });
    return [
      {
        type: 'prop',
        shape: 'poly',
        points,
        fill: false,
        open: true,
        width: shape.width,
        depth: h[2],
        layer: shape.layer,
        world: { a: shape.bell, b: shape.hand },
      },
    ];
  }

  if (shape.shape === 'ball') {
    const c = proj(shape.c);
    const points: Vec2[] = globalThis.Array.from({ length: 20 }, (_, i): Vec2 => {
      const a = (2 * Math.PI * i) / 20;
      return [c[0] + shape.r * Math.cos(a), c[1] + shape.r * Math.sin(a)];
    });
    return [
      {
        type: 'prop',
        shape: 'poly',
        points,
        fill: true,
        width: 0.02,
        depth: c[2],
        layer: shape.layer,
        world: { c: shape.c, r: shape.r },
      },
    ];
  }

  if (shape.shape === 'cylinder') {
    const axis = Vec.normalize(Vec.sub(shape.b, shape.a)) ?? [0, 0, 1];
    const ends: [Vec3[], Vec3[]] = [
      Vec.circlePoints(shape.a, axis, shape.r, 24),
      Vec.circlePoints(shape.b, axis, shape.r, 24),
    ];
    const qs = [...ends[0], ...ends[1]].map(proj);
    const centre = Vec.lerpVec(shape.a, shape.b, 0.5);
    const world = { a: shape.a, b: shape.b, r: shape.r };
    const outline: DrawPropItem = {
      type: 'prop',
      shape: 'poly',
      points: Vec.hull2(qs.map((q): Vec2 => [q[0], q[1]])),
      fill: true,
      width: 0.02,
      depth: proj(centre)[2],
      layer: shape.layer,
      world,
    };
    const facing = Vec.dot(axis, toCamera);
    if (Math.abs(facing) < 0.02) {
      return [outline];
    }
    const near = (facing > 0 ? ends[1] : ends[0]).map(proj);
    return [
      outline,
      {
        type: 'prop',
        shape: 'poly',
        points: near.map((q): Vec2 => [q[0], q[1]]),
        fill: true,
        width: 0.02,
        depth: outline.depth + 1e-6,
        layer: shape.layer,
        world,
      },
    ];
  }

  if (shape.shape === 'face') {
    const facing = Vec.dot(shape.normal, toCamera);
    if (facing <= 1e-6 && !shape.always) {
      return [];
    }
    const qs = shape.points.map(proj);
    const item: DrawPropItem = {
      type: 'prop',
      shape: 'poly',
      points: qs.map((q): Vec2 => [q[0], q[1]]),
      fill: true,
      width: 0.015,
      depth: meanDepth(qs),
      layer: shape.layer,
      world: { points: shape.points, normal: shape.normal, wall: Boolean(shape.always) },
    };
    if (shape.always && facing <= 1e-6) {
      item.seeThrough = true;
    }
    return [item];
  }

  const qs = shape.points.map(proj);
  return [
    {
      type: 'prop',
      shape: 'poly',
      points: qs.map((q): Vec2 => [q[0], q[1]]),
      fill: shape.fill,
      width: shape.width,
      depth: meanDepth(qs),
      layer: shape.layer,
      world: { points: shape.points },
    },
  ];
}

export function projectShape(
  shape: WorldPropShape,
  yawDegrees: number,
  pitchDegrees: number,
): DrawPropItem[] {
  const items = projectShapeItems(shape, yawDegrees, pitchDegrees);
  for (const item of items) {
    if (shape.tone !== undefined) {
      item.tone = shape.tone;
    }
    if (shape.group !== undefined) {
      item.group = shape.group;
      item.rank = shape.rank;
    }
    if (shape.solid !== undefined) {
      item.solid = shape.solid;
    }
    if (shape.joints !== undefined) {
      item.joints = shape.joints;
    }
  }
  return items;
}

export function drawList(
  pose: Pose,
  yawDegrees: number,
  pitchDegrees = Skeleton.CAMERA_PITCH,
  scene: PropScene | null = null,
): DrawListResult {
  const p = Skeleton.projectPose(pose, yawDegrees, pitchDegrees);
  const items: DrawItem[] = FIGURE_LINES.map(([a, b, side, kind]) => ({
    type: 'line' as const,
    from: [p[a][0], p[a][1]],
    to: [p[b][0], p[b][1]],
    side,
    kind,
    depth: (p[a][2] + p[b][2]) / 2,
  }));
  const faceDirection = Vec.normalize(
    Vec.cross(Vec.sub(pose.head, pose.chest), Vec.sub(pose.shoulder_r, pose.shoulder_l)),
  ) ?? [1, 0, 0];
  const face = Skeleton.projectPoint(
    Vec.add(pose.head, Vec.scale(faceDirection, Skeleton.HEAD_RADIUS * 0.75)),
    yawDegrees,
    pitchDegrees,
  );
  items.push({
    type: 'head',
    at: [p.head[0], p.head[1]],
    radius: Skeleton.HEAD_RADIUS,
    face: [face[0], face[1]],
    depth: p.head[2],
  });

  const projectMatCorner = (sx: number, sz: number): Vec2 => {
    const q = Skeleton.projectPoint(
      [sx * MAT_HALF_LENGTH, 0, sz * MAT_HALF_WIDTH],
      yawDegrees,
      pitchDegrees,
    );
    return [q[0], q[1]];
  };
  const mat: [Vec2, Vec2, Vec2, Vec2] = [
    projectMatCorner(-1, -1),
    projectMatCorner(1, -1),
    projectMatCorner(1, 1),
    projectMatCorner(-1, 1),
  ];

  if (!scene) {
    return { items: items.toSorted((x, y) => x.depth - y.depth), mat };
  }
  const shapes = PropsShapes.propShapes(scene, pose).flatMap((shape) =>
    projectShape(shape, yawDegrees, pitchDegrees),
  );
  const back = shapes.filter((item) => item.layer === 'back').toSorted((x, y) => x.depth - y.depth);
  const front: DrawItem[] = [...items, ...shapes.filter((item) => item.layer !== 'back')].toSorted(
    (x, y) => x.depth - y.depth,
  );
  return { items: [...back, ...front], mat };
}
