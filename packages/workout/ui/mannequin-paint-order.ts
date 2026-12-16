import type { Vec3 } from '@repo/workout/types/mannequin-core';
import type {
  BodyPart,
  CapsulePart,
  DrawPropItem,
  DrawPropLineItem,
  DrawPropPolyItem,
  HullPart,
  PaintOrderItem,
  SolidPlane,
  SolidPropItem,
} from '@repo/workout/types/mannequin-render';
import * as FigureGeometry from '@repo/workout/ui/mannequin-figure-geometry';
import * as Skeleton from '@repo/workout/ui/mannequin-skeleton';
import * as Vec from '@repo/workout/ui/mannequin-vec';

const SOLID_FRONT_M = 1e-3;
const EDGE_ON = 0.1;
const CORE = new Set<string>(['torso', 'head']);

function isWall(item: DrawPropItem): boolean {
  return Boolean(item.world.wall);
}

function limbOf(joint: string): string | null {
  const m = /^(shoulder|elbow|hand|hip|knee|ankle|toe)_([lr])$/u.exec(joint);
  if (!m?.[1] || !m[2]) {
    return null;
  }
  const part = m[1];
  const side = m[2];
  return `${part === 'shoulder' || part === 'elbow' || part === 'hand' ? 'arm' : 'leg'}_${side}`;
}

function tieLooseProps(
  rest: ReadonlyArray<DrawPropItem>,
  parts: ReadonlyArray<BodyPart>,
): DrawPropItem[] {
  return rest
    .filter((item) => !item.solid)
    .map((item): DrawPropItem => {
      if (!item.joints || item.joints.length === 0) {
        return item;
      }
      const limbs = new Set(item.joints.map(limbOf).filter((l): l is string => l !== null));
      const tied = parts.filter(
        (part): part is CapsulePart =>
          part.kind === 'capsule' &&
          part.joints.some((j) => {
            const limb = limbOf(j);
            return limb !== null && limbs.has(limb);
          }),
      );
      return tied.length > 0
        ? {
            ...item,
            depth: Math.min(item.depth, ...tied.map((part) => part.depth - 1e-4)),
            tiedTo: limbs,
          }
        : item;
    });
}

function sideRelativeToPart(seen: number, front: number, near: number, mid: number): 1 | -1 {
  if (Math.abs(seen) >= EDGE_ON) {
    return front * seen > 0 ? 1 : -1;
  }
  return near > mid ? 1 : -1;
}

function computeLineSides(
  lines: ReadonlyArray<DrawPropLineItem>,
  core: ReadonlyArray<BodyPart>,
  toCamera: Vec3,
  yaw: number,
  pitch: number,
): Map<DrawPropLineItem, Map<BodyPart, 1 | -1>> {
  const sides = new Map<DrawPropLineItem, Map<BodyPart, 1 | -1>>();
  for (const line of lines) {
    const side = new Map<BodyPart, 1 | -1>();
    const { a, b } = line.world;
    if (a && b) {
      const ab = Vec.sub(b, a);
      const abLen2 = Math.max(1e-9, ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2);
      for (const part of core) {
        const q = part.at3;
        const f = part.forward3;
        if (!f) {
          continue;
        }
        const t = Vec.clamp(
          ((q[0] - a[0]) * ab[0] + (q[1] - a[1]) * ab[1] + (q[2] - a[2]) * ab[2]) / abLen2,
          0,
          1,
        );
        const nearest = Vec.add(a, Vec.scale(ab, t));
        const seen = f[0] * toCamera[0] + f[1] * toCamera[1] + f[2] * toCamera[2];
        const off = Vec.sub(nearest, q);
        const front = off[0] * f[0] + off[1] * f[1] + off[2] * f[2];
        const near = Skeleton.projectPoint(nearest, yaw, pitch)[2];
        const mid = Skeleton.projectPoint(q, yaw, pitch)[2];
        side.set(part, sideRelativeToPart(seen, front, near, mid));
      }
    }
    sides.set(line, side);
  }
  return sides;
}

function insertLinePiece(
  units: PaintOrderItem[],
  piece: DrawPropLineItem,
  line: DrawPropLineItem,
  side: ReadonlyMap<BodyPart, 1 | -1>,
): void {
  let at = units.findIndex((u) => u.depth > piece.depth);
  if (at === -1) {
    at = units.length;
  }
  let lo = 0;
  let hi = units.length;
  for (const [part, s] of side) {
    const i = units.indexOf(part);
    if (s > 0) {
      lo = Math.max(lo, i + 1);
    } else {
      hi = Math.min(hi, i);
    }
  }
  if (lo > hi) {
    const at3 = [...side.keys()].map((part) => units.indexOf(part));
    const torsoFront = [...side].some(([part, s]) => part.kind === 'hull' && s > 0);
    if (torsoFront) {
      lo = Math.max(...at3) + 1;
      hi = units.length;
    } else {
      lo = 0;
      hi = Math.min(...at3);
    }
  }
  if (line.tiedTo) {
    const { tiedTo } = line;
    const firstTied = units.findIndex(
      (u) =>
        FigureGeometry.isBodyPart(u) &&
        u.kind === 'capsule' &&
        u.joints.some((j) => {
          const limb = limbOf(j);
          return limb !== null && tiedTo.has(limb);
        }),
    );
    if (firstTied !== -1) {
      hi = Math.min(hi, firstTied);
      lo = Math.min(lo, hi);
    }
  }
  units.splice(Vec.clamp(at, lo, hi), 0, piece);
}

function buildOrderedSolids(rest: ReadonlyArray<DrawPropItem>, toCamera: Vec3): SolidPropItem[] {
  const solids = new Map<string, { solid: string; items: DrawPropPolyItem[] }>();
  for (const item of rest) {
    if (item.solid && item.shape === 'poly') {
      let entry = solids.get(item.solid);
      if (!entry) {
        entry = { solid: item.solid, items: [] };
        solids.set(item.solid, entry);
      }
      entry.items.push(item);
    }
  }

  return [...solids.values()]
    .map((solid): SolidPropItem => {
      solid.items.sort((x, y) => x.depth - y.depth);
      let depthSum = 0;
      for (const f of solid.items) {
        depthSum += f.depth;
      }
      const depth = depthSum / Math.max(1, solid.items.length);
      const planes: SolidPlane[] = solid.items.map((f): SolidPlane => {
        const pts = f.world.points ?? [];
        const p0 = pts[0] ?? [0, 0, 0];
        const p1 = pts[1] ?? [1, 0, 0];
        const p2 = pts[2] ?? [0, 1, 0];
        let n = f.world.normal ??
          Vec.normalize(Vec.cross(Vec.sub(p1, p0), Vec.sub(p2, p0))) ?? [0, 0, 1];
        if (n[0] * toCamera[0] + n[1] * toCamera[1] + n[2] * toCamera[2] < 0) {
          n = Vec.scale(n, -1);
        }
        return { n, at: p0 };
      });
      return { solid: solid.solid, items: solid.items, depth, planes };
    })
    .toSorted((x, y) => x.depth - y.depth);
}

function isInFrontOfSolid(unitItem: PaintOrderItem, solid: SolidPropItem): boolean {
  const q = FigureGeometry.anchorOf(unitItem);
  return (
    q !== null &&
    solid.planes.some(
      ({ n, at }) =>
        (q[0] - at[0]) * n[0] + (q[1] - at[1]) * n[1] + (q[2] - at[2]) * n[2] > -SOLID_FRONT_M,
    )
  );
}

function alignTorsoSlots(
  parts: ReadonlyArray<BodyPart>,
  slotOf: Map<PaintOrderItem, number>,
): void {
  const torso = parts.find((part): part is HullPart => part.kind === 'hull');
  if (!torso) {
    return;
  }
  const t = slotOf.get(torso) ?? -1;
  for (const part of parts) {
    if (part.tone === 'head') {
      slotOf.set(part, t);
    } else if (
      part.kind === 'capsule' &&
      (slotOf.get(part) ?? -1) > t &&
      part.depth < torso.depth &&
      part.joints.some((j) => torso.joints.includes(j))
    ) {
      slotOf.set(part, t);
    }
  }
}

export function paintOrder(
  parts: ReadonlyArray<BodyPart>,
  props: ReadonlyArray<DrawPropItem>,
  yaw: number,
  pitch = Skeleton.CAMERA_PITCH,
): PaintOrderItem[] {
  const yawR = Vec.rad(yaw);
  const pitchR = Vec.rad(pitch);
  const toCamera: Vec3 = [
    Math.sin(yawR) * Math.cos(pitchR),
    Math.sin(pitchR),
    Math.cos(yawR) * Math.cos(pitchR),
  ];
  const walls = props.filter(isWall);
  const rest = props.filter((item) => !isWall(item));
  const loose = tieLooseProps(rest, parts);
  const lines = loose.filter(
    (item): item is DrawPropLineItem => !item.group && item.shape === 'line',
  );
  const core = parts.filter((part) => CORE.has(part.tone));
  const sides = computeLineSides(lines, core, toCamera, yaw, pitch);

  const units: PaintOrderItem[] = [
    ...parts,
    ...FigureGeometry.groupProps(loose.filter((item) => Boolean(item.group))),
    ...loose.filter((item) => !item.group && item.shape !== 'line'),
  ].toSorted((x, y) => x.depth - y.depth);

  for (const line of lines) {
    const side = sides.get(line) ?? new Map<BodyPart, 1 | -1>();
    for (const piece of FigureGeometry.linePieces(line, yaw, pitch)) {
      insertLinePiece(units, { ...piece, source: line }, line, side);
    }
  }

  const ordered = buildOrderedSolids(rest, toCamera);
  const slotOf = new Map<PaintOrderItem, number>();
  for (const u of units) {
    let slot = -1;
    for (let i = 0; i < ordered.length; i += 1) {
      const solid = ordered[i];
      if (solid && isInFrontOfSolid(u, solid)) {
        slot = i;
      }
    }
    slotOf.set(u, slot);
  }
  alignTorsoSlots(parts, slotOf);

  const slots: PaintOrderItem[][] = ordered.map(() => []);
  const behindAll: PaintOrderItem[] = [];
  for (const u of units) {
    const s = slotOf.get(u) ?? -1;
    const bucket = slots[s];
    if (s === -1 || !bucket) {
      behindAll.push(u);
    } else {
      bucket.push(u);
    }
  }

  const result: PaintOrderItem[] = [...walls, ...behindAll];
  for (let i = 0; i < ordered.length; i += 1) {
    const solid = ordered[i];
    if (solid) {
      result.push(solid, ...(slots[i] ?? []));
    }
  }
  return result;
}
