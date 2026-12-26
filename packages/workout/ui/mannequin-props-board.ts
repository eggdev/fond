import type {
  PilatesBoardPropSpec,
  Pose,
  PropScene,
  Vec3,
  WorldPropShape,
} from '@repo/workout/types/mannequin-core';
import * as Vec from '@repo/workout/ui/mannequin-vec';

export function appendPilatesBoardShapes(
  shapes: WorldPropShape[],
  pose: Pose,
  scene: PropScene,
  prop: PilatesBoardPropSpec,
  index: number,
): void {
  const [lx, h, lz] = prop.size;
  const [x, z] = prop.at;
  const turn = (q: Vec3): Vec3 => Vec.turnPoint(q, scene.heading);

  for (const f of Vec.blockFaces(x - lx / 2, x + lx / 2, 0, h, z - lz / 2, z + lz / 2)) {
    shapes.push({
      shape: 'face',
      points: f.points.map(turn),
      normal: turn(f.normal),
      layer: 'back',
      solid: `pilates_board_${index}`,
    });
  }

  const railHalf = lx / 2 - 0.08;
  const trackZ = lz * 0.28;
  for (const s of [-1, 1] as const) {
    shapes.push({
      shape: 'line',
      a: turn([x - railHalf, h + 0.008, z + s * trackZ]),
      b: turn([x + railHalf, h + 0.008, z + s * trackZ]),
      width: 0.018,
      layer: 'back',
    });
  }

  const padX = prop.trackJoint
    ? Vec.clamp(pose[prop.trackJoint][0], x - lx / 2 + 0.14, x + lx / 2 - 0.14)
    : x + lx * 0.18;

  for (const s of [-1, 1] as const) {
    const pz = z + s * trackZ;
    for (const f of Vec.blockFaces(padX - 0.09, padX + 0.09, h, h + 0.025, pz - 0.06, pz + 0.06)) {
      shapes.push({
        shape: 'face',
        points: f.points.map(turn),
        normal: turn(f.normal),
        layer: 'back',
        tone: 'held',
        solid: `board_pad_${index}_${s}`,
      });
    }
    if (prop.handles) {
      shapes.push(
        {
          shape: 'line',
          a: turn([padX - 0.06, h + 0.095, pz]),
          b: turn([padX + 0.06, h + 0.095, pz]),
          width: 0.024,
          layer: 'back',
        },
        {
          shape: 'line',
          a: turn([padX - 0.05, h + 0.02, pz]),
          b: turn([padX - 0.05, h + 0.095, pz]),
          width: 0.018,
          layer: 'back',
        },
        {
          shape: 'line',
          a: turn([padX + 0.05, h + 0.02, pz]),
          b: turn([padX + 0.05, h + 0.095, pz]),
          width: 0.018,
          layer: 'back',
        },
      );
    }
  }
}
