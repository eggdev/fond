import type {
  JointName,
  Pose,
  PropLayer,
  PropScene,
  PropSpec,
  Vec2,
  Vec3,
  WorldPropShape,
} from '@repo/workout/types/mannequin-core';
import * as PropsBoard from '@repo/workout/ui/mannequin-props-board';
import * as PropsGeom from '@repo/workout/ui/mannequin-props-geom';
import * as PropsWorld from '@repo/workout/ui/mannequin-props-world';
import * as Skeleton from '@repo/workout/ui/mannequin-skeleton';
import * as Vec from '@repo/workout/ui/mannequin-vec';
import { Match } from 'effect';

const RING_RADIUS = 0.09;
const BARBELL_SLEEVE_M = 0.72;
const BARBELL_BAR_M = 0.045;
const PVC_BAR_M = 0.035;
const BARBELL_PLATE_M = 0.065;
const BAR_IN_HAND_M = 0.03;
const DUMBBELL_HALF_M = 0.17;
const DUMBBELL_HEAD_M = 0.075;
const DUMBBELL_HEAD_RADIUS_M = 0.06;
const DUMBBELL_HANDLE_M = 0.025;
const KETTLEBELL_RADIUS = 0.1;
const KETTLEBELL_REACH_M = 0.15;
const KETTLEBELL_HANDLE_HALF_M = 0.095;
const KETTLEBELL_HANDLE_M = 0.03;
const HELD_PLATE_M = 0.05;
const BAND_M = 0.02;
const WALL_HALF_WIDTH_M = 0.9;
const WALL_HEIGHT_M = 2.4;
const STRAP_LENGTH_M = 1.2;
const POST_OVERHANG_M = 0.12;
const FIXED_BAR_M = 0.045;
const FIXED_POST_M = 0.04;
const RING_M = 0.032;
const STRAP_M = 0.022;
const HANDOFF_EASE = 0.3;

type ShapeBuilderCtx = {
  readonly shapes: WorldPropShape[];
  readonly pose: Pose;
  readonly scene: PropScene;
  readonly mid: Vec3;
  readonly handoff: number | null;
};

function markGrouped(shapes: WorldPropShape[], first: number, group: string): void {
  for (let i = first; i < shapes.length; i += 1) {
    const s = shapes[i];
    if (s) {
      s.group = group;
      s.rank = i > first ? 1 : 0;
    }
  }
}

function handOfCtx(ctx: ShapeBuilderCtx, hand: 'left' | 'right' | 'both'): Vec3 {
  if (hand === 'both') {
    return ctx.mid;
  }
  const side: 'l' | 'r' = hand === 'right' ? 'r' : 'l';
  const fromJoint: JointName = side === 'l' ? 'hand_l' : 'hand_r';
  const toJoint: JointName = side === 'l' ? 'hand_r' : 'hand_l';
  return ctx.handoff === null
    ? ctx.pose[fromJoint]
    : Vec.lerpVec(ctx.pose[fromJoint], ctx.pose[toJoint], ctx.handoff);
}

function travelOutCtx(ctx: ShapeBuilderCtx, offsets: ReadonlyArray<Vec3>, radius: number): Vec3 {
  if (ctx.handoff === null) {
    return [0, 0, 0];
  }
  const forward = Skeleton.bodyForward(ctx.pose);
  const depthL = Vec.dot(Vec.sub(ctx.pose.hand_l, ctx.pose.pelvis), forward);
  const depthR = Vec.dot(Vec.sub(ctx.pose.hand_r, ctx.pose.pelvis), forward);
  const reach = Math.max(...offsets.map((o) => -Vec.dot(o, forward)));
  const need = PropsGeom.TORSO_HALF_DEPTH_M + radius + reach - Math.min(depthL, depthR);
  const arch = Math.min(1, Math.sin(Math.PI * ctx.handoff) / Math.sin(Math.PI * HANDOFF_EASE));
  return Vec.scale(forward, Math.max(0, need) * arch);
}

function addBarLike(
  ctx: ShapeBuilderCtx,
  index: number,
  lengthM: number,
  plates: number,
  barWidth: number,
): void {
  const { pose, mid, shapes } = ctx;
  const u = Vec.normalize(Vec.sub(pose.hand_r, pose.hand_l)) ?? [0, 0, 1];
  const fingers = Vec.normalize(
    Vec.add(Vec.sub(pose.hand_l, pose.elbow_l), Vec.sub(pose.hand_r, pose.elbow_r)),
  );
  const c = fingers
    ? Vec.add(
        mid,
        Vec.scale(
          Vec.normalize(Vec.sub(fingers, Vec.scale(u, Vec.dot(fingers, u)))) ?? [0, 0, 0],
          BAR_IN_HAND_M,
        ),
      )
    : mid;
  shapes.push({
    shape: 'line',
    a: Vec.add(c, Vec.scale(u, -lengthM / 2)),
    b: Vec.add(c, Vec.scale(u, lengthM / 2)),
    width: barWidth,
    layer: 'held',
  });
  if (plates > 0) {
    for (const s of [-1, 1] as const) {
      const first = shapes.length;
      shapes.push({
        shape: 'cylinder',
        a: Vec.add(c, Vec.scale(u, s * BARBELL_SLEEVE_M)),
        b: Vec.add(c, Vec.scale(u, s * (BARBELL_SLEEVE_M + BARBELL_PLATE_M))),
        r: plates,
        layer: 'held',
      });
      markGrouped(shapes, first, `plate_${index}_${s}`);
      const plateShape = shapes[first];
      if (plateShape) {
        plateShape.rank = 1;
      }
    }
  }
}

function addBoxLike(
  ctx: ShapeBuilderCtx,
  index: number,
  type: 'box' | 'bench' | 'step',
  at: Vec2,
  size: Vec3,
): void {
  const [lx, h, lz] = size;
  const [x, z] = at;
  const turn = (q: Vec3): Vec3 => Vec.turnPoint(q, ctx.scene.heading);
  const addBlock = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => {
    for (const f of Vec.blockFaces(x0, x1, y0, y1, z0, z1)) {
      ctx.shapes.push({
        shape: 'face',
        points: f.points.map(turn),
        normal: turn(f.normal),
        layer: 'back',
        solid: `${type}_${index}`,
      });
    }
  };
  if (type === 'bench') {
    const slab = Math.min(0.07, h / 3);
    addBlock(x - lx / 2, x + lx / 2, h - slab, h, z - lz / 2, z + lz / 2);
    for (const s of [-1, 1] as const) {
      const legX = x + s * (lx / 2 - 0.12);
      ctx.shapes.push(
        {
          shape: 'line',
          a: turn([legX, 0, z]),
          b: turn([legX, h - slab, z]),
          width: 0.05,
          layer: 'back',
        },
        {
          shape: 'line',
          a: turn([legX, 0, z - lz / 2]),
          b: turn([legX, 0, z + lz / 2]),
          width: 0.03,
          layer: 'back',
        },
      );
    }
    return;
  }
  addBlock(x - lx / 2, x + lx / 2, 0, h, z - lz / 2, z + lz / 2);
}

function appendPropShapes(ctx: ShapeBuilderCtx, prop: PropSpec, index: number): void {
  const { shapes, pose, scene, mid, handoff } = ctx;
  const turn = (q: Vec3): Vec3 => Vec.turnPoint(q, scene.heading);
  const pushLine = (a: Vec3, b: Vec3, width: number, layer: PropLayer = 'held'): void => {
    shapes.push({ shape: 'line', a, b, width, layer });
  };
  const anchor = (a: JointName | Vec3): Vec3 =>
    typeof a === 'string' ? pose[a] : Vec.turnPoint(a, scene.heading);

  Match.value(prop).pipe(
    Match.discriminatorsExhaustive('type')({
      barbell: (p) => addBarLike(ctx, index, p.length, p.plates, BARBELL_BAR_M),
      pvc: (p) => addBarLike(ctx, index, p.length, p.plates, PVC_BAR_M),
      dumbbell: (p) => {
        const side: 'l' | 'r' = p.hand === 'right' ? 'r' : 'l';
        const u =
          handoff === null
            ? PropsGeom.dumbbellAxis(pose, side, p.grip)
            : (Vec.normalize(
                PropsGeom.blendLines(
                  PropsGeom.dumbbellAxis(pose, side, p.grip),
                  1 - handoff,
                  PropsGeom.dumbbellAxis(pose, PropsGeom.otherSide(side), p.grip),
                  handoff,
                ),
              ) ?? PropsGeom.dumbbellAxis(pose, side, p.grip));
        const c = Vec.add(
          handOfCtx(ctx, p.hand),
          travelOutCtx(
            ctx,
            [Vec.scale(u, -DUMBBELL_HALF_M), [0, 0, 0], Vec.scale(u, DUMBBELL_HALF_M)],
            DUMBBELL_HEAD_RADIUS_M,
          ),
        );
        const first = shapes.length;
        pushLine(
          Vec.add(c, Vec.scale(u, -DUMBBELL_HALF_M)),
          Vec.add(c, Vec.scale(u, DUMBBELL_HALF_M)),
          DUMBBELL_HANDLE_M,
        );
        for (const s of [-1, 1] as const) {
          shapes.push({
            shape: 'cylinder',
            a: Vec.add(c, Vec.scale(u, s * (DUMBBELL_HALF_M - DUMBBELL_HEAD_M))),
            b: Vec.add(c, Vec.scale(u, s * DUMBBELL_HALF_M)),
            r: DUMBBELL_HEAD_RADIUS_M,
            layer: 'held',
          });
        }
        markGrouped(shapes, first, `dumbbell_${index}`);
      },
      kettlebell: (p) => {
        const arms: ReadonlyArray<'l' | 'r'> =
          p.hand === 'both' ? ['l', 'r'] : [p.hand === 'right' ? 'r' : 'l'];
        const firstArm = arms[0] ?? 'l';
        const reach =
          handoff === null || arms.length === 2
            ? PropsGeom.kettlebellReach(pose, arms)
            : (Vec.normalize(
                Vec.lerpVec(
                  PropsGeom.kettlebellReach(pose, arms),
                  PropsGeom.kettlebellReach(pose, [PropsGeom.otherSide(firstArm)]),
                  handoff,
                ),
              ) ?? [0, -1, 0]);
        const at = handOfCtx(ctx, p.hand);
        const handle =
          arms.length === 2
            ? at
            : Vec.add(
                at,
                travelOutCtx(
                  ctx,
                  [[0, 0, 0], Vec.scale(reach, KETTLEBELL_REACH_M)],
                  KETTLEBELL_RADIUS,
                ),
              );
        const centre = Vec.add(handle, Vec.scale(reach, KETTLEBELL_REACH_M));
        const first = shapes.length;
        const half =
          arms.length === 2
            ? Math.max(
                KETTLEBELL_HANDLE_HALF_M,
                Vec.length(Vec.sub(pose.hand_l, pose.hand_r)) / 2 + KETTLEBELL_HANDLE_HALF_M * 0.7,
              )
            : KETTLEBELL_HANDLE_HALF_M;
        shapes.push(
          {
            shape: 'arch',
            hand: handle,
            bell: centre,
            r: KETTLEBELL_RADIUS,
            half,
            width: KETTLEBELL_HANDLE_M,
            layer: 'held',
          },
          { shape: 'ball', c: centre, r: KETTLEBELL_RADIUS, layer: 'held' },
        );
        markGrouped(shapes, first, `kettlebell_${index}`);
      },
      ball: (p) => {
        shapes.push({
          shape: 'ball',
          c: PropsGeom.clearOfBody(pose, mid, [], p.radius),
          r: p.radius,
          layer: 'held',
        });
      },
      plate: (p) => {
        const u = Vec.normalize(Vec.sub(pose.hand_r, pose.hand_l)) ?? [0, 0, 1];
        const forward = Skeleton.bodyForward(pose);
        const n = Vec.normalize(Vec.sub(forward, Vec.scale(u, Vec.dot(forward, u)))) ?? [1, 0, 0];
        const rim = [
          ...Vec.circlePoints([0, 0, 0], n, p.radius, 16),
          Vec.scale(n, HELD_PLATE_M / 2),
          Vec.scale(n, -HELD_PLATE_M / 2),
        ];
        const c = PropsGeom.clearOfBody(pose, mid, rim, HELD_PLATE_M / 2);
        const first = shapes.length;
        shapes.push({
          shape: 'cylinder',
          a: Vec.add(c, Vec.scale(n, -HELD_PLATE_M / 2)),
          b: Vec.add(c, Vec.scale(n, HELD_PLATE_M / 2)),
          r: p.radius,
          layer: 'held',
        });
        markGrouped(shapes, first, `plate_${index}`);
        const plateShape = shapes[first];
        if (plateShape) {
          plateShape.rank = 1;
        }
      },
      band: (p) => {
        pushLine(anchor(p.from), anchor(p.to), BAND_M);
        const joints: JointName[] = [];
        if (typeof p.from === 'string') {
          joints.push(p.from);
        }
        if (typeof p.to === 'string') {
          joints.push(p.to);
        }
        const lastShape = shapes.at(-1);
        if (lastShape) {
          lastShape.joints = joints;
        }
      },
      box: (p) => addBoxLike(ctx, index, 'box', p.at, p.size),
      bench: (p) => addBoxLike(ctx, index, 'bench', p.at, p.size),
      step: (p) => addBoxLike(ctx, index, 'step', p.at, p.size),
      bar: (p) => {
        const [x, y, z] = p.at;
        pushLine(
          turn([x, y, z - p.length / 2]),
          turn([x, y, z + p.length / 2]),
          FIXED_BAR_M,
          'back',
        );
        for (const s of [-1, 1] as const) {
          const end = z + (s * p.length) / 2;
          pushLine(turn([x, 0, end]), turn([x, y + POST_OVERHANG_M, end]), FIXED_POST_M, 'back');
        }
      },
      rings: (p) => {
        const [x, y, z] = p.at;
        for (const s of [-1, 1] as const) {
          const zz = z + (s * p.spread) / 2;
          const centre: Vec3 = [x, y + RING_RADIUS, zz];
          shapes.push({
            shape: 'poly',
            points: Vec.circlePoints(centre, [0, 0, 1], RING_RADIUS, 16).map(turn),
            fill: false,
            layer: 'back',
            width: RING_M,
          });
          pushLine(
            turn([x, y + 2 * RING_RADIUS, zz]),
            turn([x, y + 2 * RING_RADIUS + STRAP_LENGTH_M, zz]),
            STRAP_M,
            'back',
          );
        }
      },
      parallel_bars: (p) => {
        const [x, y, z] = p.at;
        for (const s of [-1, 1] as const) {
          const zz = z + (s * p.spread) / 2;
          pushLine(
            turn([x - p.length / 2, y, zz]),
            turn([x + p.length / 2, y, zz]),
            FIXED_BAR_M,
            'back',
          );
          for (const e of [-1, 1] as const) {
            const xx = x + e * (p.length / 2 - 0.04);
            pushLine(turn([xx, 0, zz]), turn([xx, y, zz]), FIXED_POST_M, 'back');
          }
        }
      },
      stationary_bike: (p) => {
        const heading = p.heading ?? scene.heading;
        const turnBike = (q: Vec3): Vec3 => Vec.turnPoint(q, heading);
        for (const s of Skeleton.RIDER.bikeShapes(p.crank)) {
          if (s.shape === 'line') {
            shapes.push({
              shape: 'line',
              a: turnBike(s.a),
              b: turnBike(s.b),
              width: s.width,
              layer: s.layer,
              tone: 'fixed',
            });
          } else {
            shapes.push({
              shape: 'poly',
              points: s.points.map(turnBike),
              fill: s.fill,
              width: s.width,
              layer: s.layer,
              tone: 'fixed',
              ...(s.fill ? { solid: `bike_${index}` } : {}),
            });
          }
        }
      },
      wall: (p) => {
        const w = WALL_HALF_WIDTH_M;
        const pts: Vec3[] = [
          [p.x, 0, -w],
          [p.x, 0, w],
          [p.x, WALL_HEIGHT_M, w],
          [p.x, WALL_HEIGHT_M, -w],
        ];
        shapes.push({
          shape: 'face',
          layer: 'back',
          normal: turn([p.faces === '-x' ? -1 : 1, 0, 0]),
          points: pts.map(turn),
          always: true,
        });
      },
      pilates_board: (p) => PropsBoard.appendPilatesBoardShapes(shapes, pose, scene, p, index),
    }),
  );
}

export function propShapes(scene: PropScene, pose: Pose): WorldPropShape[] {
  const ctx: ShapeBuilderCtx = {
    shapes: [],
    pose,
    scene,
    mid: Vec.lerpVec(pose.hand_l, pose.hand_r, 0.5),
    handoff: typeof scene.handoff === 'number' ? scene.handoff : null,
  };

  for (let index = 0; index < scene.props.length; index += 1) {
    const prop = scene.props[index];
    if (!prop) {
      continue;
    }
    const firstShape = ctx.shapes.length;
    appendPropShapes(ctx, prop, index);
    if (!PropsWorld.isStaticProp(prop) && prop.type !== 'band') {
      PropsGeom.liftOffFloor(ctx.shapes.slice(firstShape));
    }
  }

  return ctx.shapes;
}
