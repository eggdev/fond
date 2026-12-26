import type {
  GripSpec,
  JointName,
  ParsedContact,
  Pose,
  PropInput,
  PropScene,
  PropSpec,
  PropWorld,
  Vec2,
  Vec3,
} from '@repo/workout/types/mannequin-core';
import * as PoseMath from '@repo/workout/ui/mannequin-pose-math';
import * as Skeleton from '@repo/workout/ui/mannequin-skeleton';
import * as Vec from '@repo/workout/ui/mannequin-vec';
import { Match } from 'effect';

const BOX_SIZE: Vec3 = [0.6, 0.5, 0.75];
const BENCH_SIZE: Vec3 = [1.2, 0.43, 0.3];
const STEP_SIZE: Vec3 = [0.8, 0.15, 0.35];
const PILATES_BOARD_AT: Vec2 = [0, 0];
const PILATES_BOARD_SIZE: Vec3 = [1.06, 0.04, 0.42];

export const PROP_DEFAULTS = {
  barbell: { length: 2.2, plates: 0.225 },
  pvc: { length: 1.5, plates: 0 },
  dumbbell: { grip: 'neutral' as const },
  kettlebell: {},
  ball: { radius: 0.17 },
  plate: { radius: 0.225 },
  band: {},
  box: { size: BOX_SIZE },
  bench: { size: BENCH_SIZE },
  step: { size: STEP_SIZE },
  bar: { length: 1.2 },
  rings: { spread: 0.5 },
  parallel_bars: { spread: 0.5, length: 0.5 },
  wall: {},
  stationary_bike: { crank: 0 },
  pilates_board: { at: PILATES_BOARD_AT, size: PILATES_BOARD_SIZE, handles: false },
} as const;

const STATIC_TYPES = new Set<PropInput['type']>([
  'box',
  'bench',
  'step',
  'bar',
  'rings',
  'parallel_bars',
  'wall',
  'stationary_bike',
  'pilates_board',
]);

const BAR_RADIUS = 0.02;
const BAR_SUPPORT_HALF_WIDTH = 0.05;

export type HangingContact = {
  joint: JointName;
  prop: string;
};

export function propSpec(prop: PropInput): PropSpec {
  return Match.value(prop).pipe(
    Match.discriminatorsExhaustive('type')({
      barbell: (p): PropSpec => ({
        id: p.id,
        type: 'barbell',
        length: p.length ?? PROP_DEFAULTS.barbell.length,
        plates: p.plates ?? PROP_DEFAULTS.barbell.plates,
      }),
      pvc: (p): PropSpec => ({
        id: p.id,
        type: 'pvc',
        length: p.length ?? PROP_DEFAULTS.pvc.length,
        plates: p.plates ?? PROP_DEFAULTS.pvc.plates,
      }),
      dumbbell: (p): PropSpec => ({
        id: p.id,
        type: 'dumbbell',
        hand: p.hand,
        grip: p.grip ?? PROP_DEFAULTS.dumbbell.grip,
      }),
      kettlebell: (p): PropSpec => ({ id: p.id, type: 'kettlebell', hand: p.hand }),
      ball: (p): PropSpec => ({
        id: p.id,
        type: 'ball',
        radius: p.radius ?? PROP_DEFAULTS.ball.radius,
      }),
      plate: (p): PropSpec => ({
        id: p.id,
        type: 'plate',
        radius: p.radius ?? PROP_DEFAULTS.plate.radius,
      }),
      band: (p): PropSpec => ({ id: p.id, type: 'band', from: p.from, to: p.to }),
      box: (p): PropSpec => ({
        id: p.id,
        type: 'box',
        at: [p.at[0], p.at[1]],
        size: Vec.cloneVec3(p.size ?? PROP_DEFAULTS.box.size),
      }),
      bench: (p): PropSpec => ({
        id: p.id,
        type: 'bench',
        at: [p.at[0], p.at[1]],
        size: Vec.cloneVec3(p.size ?? PROP_DEFAULTS.bench.size),
      }),
      step: (p): PropSpec => ({
        id: p.id,
        type: 'step',
        at: [p.at[0], p.at[1]],
        size: Vec.cloneVec3(p.size ?? PROP_DEFAULTS.step.size),
      }),
      bar: (p): PropSpec => ({
        id: p.id,
        type: 'bar',
        at: Vec.cloneVec3(p.at),
        length: p.length ?? PROP_DEFAULTS.bar.length,
      }),
      rings: (p): PropSpec => ({
        id: p.id,
        type: 'rings',
        at: Vec.cloneVec3(p.at),
        spread: p.spread ?? PROP_DEFAULTS.rings.spread,
      }),
      parallel_bars: (p): PropSpec => ({
        id: p.id,
        type: 'parallel_bars',
        at: Vec.cloneVec3(p.at),
        spread: p.spread ?? PROP_DEFAULTS.parallel_bars.spread,
        length: p.length ?? PROP_DEFAULTS.parallel_bars.length,
      }),
      wall: (p): PropSpec => ({ id: p.id, type: 'wall', x: p.x, faces: p.faces }),
      stationary_bike: (p): PropSpec => ({
        id: p.id,
        type: 'stationary_bike',
        crank: p.crank ?? PROP_DEFAULTS.stationary_bike.crank,
        ...(p.heading === undefined ? {} : { heading: p.heading }),
      }),
      pilates_board: (p): PropSpec => ({
        id: p.id,
        type: 'pilates_board',
        at: [
          p.at?.[0] ?? PROP_DEFAULTS.pilates_board.at[0],
          p.at?.[1] ?? PROP_DEFAULTS.pilates_board.at[1],
        ],
        size: Vec.cloneVec3(p.size ?? PROP_DEFAULTS.pilates_board.size),
        handles: p.handles ?? PROP_DEFAULTS.pilates_board.handles,
        ...(p.trackJoint === undefined ? {} : { trackJoint: p.trackJoint }),
      }),
    }),
  );
}

export function isStaticProp(prop: PropInput | PropSpec): boolean {
  return STATIC_TYPES.has(prop.type);
}

export function parseContact(contact: string): ParsedContact | null {
  const at = contact.indexOf('@');
  const rawJoint = at === -1 ? contact : contact.slice(0, at);
  if (!Skeleton.isJointName(rawJoint)) {
    return null;
  }
  return { joint: rawJoint, prop: at === -1 ? null : contact.slice(at + 1) };
}

export function buildWorld(props?: ReadonlyArray<PropInput> | null): PropWorld | null {
  const statics = (props ?? []).filter(isStaticProp).map(propSpec);
  if (statics.length === 0) {
    return null;
  }
  const world: PropWorld = { surfaces: [], grips: {}, walls: {}, props: {} };
  for (const p of statics) {
    world.props[p.id] = p;
    if (p.type === 'box' || p.type === 'bench' || p.type === 'step' || p.type === 'pilates_board') {
      const [lx, h, lz] = p.size;
      world.surfaces.push({
        id: p.id,
        x0: p.at[0] - lx / 2,
        x1: p.at[0] + lx / 2,
        z0: p.at[1] - lz / 2,
        z1: p.at[1] + lz / 2,
        top: h,
      });
    } else if (p.type === 'parallel_bars') {
      for (const s of [-1, 1] as const) {
        const z = p.at[2] + (s * p.spread) / 2;
        world.surfaces.push({
          id: p.id,
          x0: p.at[0] - p.length / 2,
          x1: p.at[0] + p.length / 2,
          z0: z - BAR_SUPPORT_HALF_WIDTH,
          z1: z + BAR_SUPPORT_HALF_WIDTH,
          top: p.at[1] + BAR_RADIUS,
        });
      }
    } else if (p.type === 'bar') {
      world.grips[p.id] = {
        segment: [
          [p.at[0], p.at[1], p.at[2] - p.length / 2],
          [p.at[0], p.at[1], p.at[2] + p.length / 2],
        ],
      };
    } else if (p.type === 'rings') {
      world.grips[p.id] = {
        points: ([-1, 1] as const).map((s): Vec3 => [
          p.at[0],
          p.at[1],
          p.at[2] + (s * p.spread) / 2,
        ]),
      };
    } else if (p.type === 'wall') {
      world.walls[p.id] = { x: p.x, sign: p.faces === '-x' ? -1 : 1 };
    }
  }
  return world;
}

export function hangingContacts(
  contacts: ReadonlyArray<string>,
  world: PropWorld | null,
): HangingContact[] {
  if (!world) {
    return [];
  }
  const out: HangingContact[] = [];
  for (const raw of contacts) {
    const c = parseContact(raw);
    if (c && c.prop && world.grips[c.prop]) {
      out.push({ joint: c.joint, prop: c.prop });
    }
  }
  return out;
}

export function hangOn(pose: Pose, hangs: ReadonlyArray<HangingContact>, world: PropWorld): Pose {
  if (hangs.length === 0) {
    return pose;
  }
  let dy = 0;
  for (const h of hangs) {
    const grip = world.grips[h.prop];
    if (grip) {
      dy += PoseMath.gripPoint(grip, pose[h.joint])[1] - pose[h.joint][1];
    }
  }
  dy /= hangs.length;
  const out = Skeleton.copyPose(pose);
  for (const joint of Skeleton.JOINTS) {
    const p = pose[joint];
    out[joint] = [p[0], p[1] + dy, p[2]];
  }
  return out;
}

export function placePose(
  raw: Pose,
  lift = 0,
  world: PropWorld | null = null,
  contacts: ReadonlyArray<string> = [],
): Pose {
  if (!world) {
    return Skeleton.normalizePose(raw, lift);
  }
  const pose = Skeleton.correctBones(raw);
  const hangs = hangingContacts(contacts, world);
  return hangs.length > 0 ? hangOn(pose, hangs, world) : Skeleton.ground(pose, lift, world);
}

function flipVec3(q: Vec3): Vec3 {
  return [-q[0], q[1], -q[2]];
}

export function rotateWorld(world: PropWorld | null, degrees: number): PropWorld | null {
  if (!world) {
    return null;
  }
  const turns = ((Math.round(degrees / 180) % 2) + 2) % 2;
  if (Math.abs(degrees / 180 - Math.round(degrees / 180)) > 1e-9) {
    return null;
  }
  if (!turns) {
    return world;
  }
  const grips: globalThis.Record<string, GripSpec> = {};
  for (const [id, g] of Object.entries(world.grips)) {
    grips[id] = g.points
      ? { points: g.points.map(flipVec3) }
      : { segment: [flipVec3(g.segment[0]), flipVec3(g.segment[1])] };
  }
  const walls: globalThis.Record<string, { x: number; sign: 1 | -1 }> = {};
  for (const [id, w] of Object.entries(world.walls)) {
    walls[id] = { x: -w.x, sign: w.sign === 1 ? -1 : 1 };
  }
  return {
    surfaces: world.surfaces.map((s) => ({
      id: s.id,
      x0: -s.x1,
      x1: -s.x0,
      z0: -s.z1,
      z1: -s.z0,
      top: s.top,
    })),
    grips,
    walls,
    props: world.props,
  };
}

function mirrorHandLR(h: 'left' | 'right'): 'left' | 'right' {
  return h === 'left' ? 'right' : 'left';
}

function mirrorHandLRB(h: 'left' | 'right' | 'both'): 'left' | 'right' | 'both' {
  return h === 'both' ? 'both' : mirrorHandLR(h);
}

function mirrorAnchor(a: JointName | Vec3): JointName | Vec3 {
  return typeof a === 'string' ? Skeleton.MIRROR_JOINT[a] : [a[0], a[1], -a[2]];
}

export function mirrorProps(props?: ReadonlyArray<PropInput> | null): PropInput[] {
  return (props ?? []).map((prop): PropInput =>
    Match.value(prop).pipe(
      Match.discriminatorsExhaustive('type')({
        dumbbell: (p): PropInput => ({ ...p, hand: mirrorHandLR(p.hand) }),
        kettlebell: (p): PropInput => ({ ...p, hand: mirrorHandLRB(p.hand) }),
        band: (p): PropInput => ({ ...p, from: mirrorAnchor(p.from), to: mirrorAnchor(p.to) }),
        box: (p): PropInput => ({ ...p, at: [p.at[0], -p.at[1]] }),
        bench: (p): PropInput => ({ ...p, at: [p.at[0], -p.at[1]] }),
        step: (p): PropInput => ({ ...p, at: [p.at[0], -p.at[1]] }),
        bar: (p): PropInput => ({ ...p, at: [p.at[0], p.at[1], -p.at[2]] }),
        rings: (p): PropInput => ({ ...p, at: [p.at[0], p.at[1], -p.at[2]] }),
        parallel_bars: (p): PropInput => ({ ...p, at: [p.at[0], p.at[1], -p.at[2]] }),
        barbell: (p): PropInput => ({ ...p }),
        pvc: (p): PropInput => ({ ...p }),
        ball: (p): PropInput => ({ ...p }),
        plate: (p): PropInput => ({ ...p }),
        wall: (p): PropInput => ({ ...p }),
        stationary_bike: (p): PropInput => ({ ...p }),
        pilates_board: (p): PropInput => ({
          ...p,
          ...(p.at === undefined ? {} : { at: [p.at[0], -p.at[1]] }),
          ...(p.trackJoint === undefined
            ? {}
            : { trackJoint: Skeleton.MIRROR_JOINT[p.trackJoint] }),
        }),
      }),
    ),
  );
}

export function propScene(
  props?: ReadonlyArray<PropInput> | null,
  heading = 0,
  heldOnly = false,
): PropScene | null {
  const shown = (props ?? []).filter((prop) => !heldOnly || !isStaticProp(prop));
  return shown.length > 0 ? { props: shown.map(propSpec), heading } : null;
}
