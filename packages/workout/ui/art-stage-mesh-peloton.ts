import type { PropScene, StationaryBikePropSpec, Vec3 } from '@repo/workout/types/mannequin-core';
import * as MeshGeo from '@repo/workout/ui/art-stage-mesh-geo';
import type { Cut3dMeshBuilder } from '@repo/workout/ui/art-stage-mesh-geo';
import * as Skeleton from '@repo/workout/ui/mannequin-skeleton';
import * as Vec from '@repo/workout/ui/mannequin-vec';

type TurnFn = (p: Vec3) => Vec3;
type BoxTuple = readonly [Vec3, Vec3, Vec3, number, number, number];
type CylTuple = readonly [
  Vec3,
  Vec3,
  readonly [number, number, number],
  number,
  number,
  number?,
  Vec3?,
];

const IRON = MeshGeo.MAT_IRON;
const STEEL = MeshGeo.MAT_STEEL;
const RED = MeshGeo.MAT_CRIMSON;
const SCREEN = MeshGeo.MAT_SCREEN;

function emitFlatQuad(
  mb: Cut3dMeshBuilder,
  a: Vec3,
  b: Vec3,
  c: Vec3,
  d: Vec3,
  matRole: number,
): void {
  const n = Vec.normalize(Vec.cross(Vec.sub(b, a), Vec.sub(d, a))) ?? [0, 1, 0];
  const zf: Vec3 = [0, 0, 0];
  mb.pushTri(a, b, c, n, n, n, zf, zf, zf, matRole, 0, 0.35, 1);
  mb.pushTri(a, c, d, n, n, n, zf, zf, zf, matRole, 0, 0.35, 1);
}

function emitBoxBeam(mb: Cut3dMeshBuilder, turn: TurnFn, spec: BoxTuple): void {
  const [aLocal, bLocal, upLocal, halfUp, halfLat, matRole] = spec;
  const a = turn(aLocal);
  const b = turn(bLocal);
  const upHint = Vec.normalize(Vec.sub(turn(Vec.add(aLocal, upLocal)), a)) ?? [0, 1, 0];
  const u = Vec.normalize(Vec.sub(b, a)) ?? [1, 0, 0];
  const v = Vec.normalize(Vec.sub(upHint, Vec.scale(u, Vec.dot(upHint, u)))) ?? [0, 1, 0];
  const w = Vec.normalize(Vec.cross(u, v)) ?? [0, 0, 1];
  const pt = (base: Vec3, sv: number, sw: number): Vec3 =>
    Vec.add(base, Vec.add(Vec.scale(v, sv * halfUp), Vec.scale(w, sw * halfLat)));

  const [a00, a01, a11, a10] = [pt(a, -1, -1), pt(a, -1, 1), pt(a, 1, 1), pt(a, 1, -1)];
  const [b00, b01, b11, b10] = [pt(b, -1, -1), pt(b, -1, 1), pt(b, 1, 1), pt(b, 1, -1)];
  emitFlatQuad(mb, a10, a11, b11, b10, matRole);
  emitFlatQuad(mb, a01, a00, b00, b01, matRole);
  emitFlatQuad(mb, a01, b01, b11, a11, matRole);
  emitFlatQuad(mb, a10, b10, b00, a00, matRole);
  emitFlatQuad(mb, a00, a01, a11, a10, matRole);
  emitFlatQuad(mb, b10, b11, b01, b00, matRole);
}

function emitRoundCyl(mb: Cut3dMeshBuilder, turn: TurnFn, spec: CylTuple): void {
  const [aLocal, bLocal, [rA, rMid, rB], sides, matRole, aspectVW = 1, refLocal = [0, 1, 0]] = spec;
  const a = turn(aLocal);
  const b = turn(bLocal);
  const refV = Vec.normalize(Vec.sub(turn(Vec.add(aLocal, refLocal)), a)) ?? [0, 1, 0];
  MeshGeo.emitSculptedPlate3D(mb, {
    a,
    b,
    refV,
    sides,
    rings: 2,
    rA,
    rMid,
    rB,
    peakT: 0.5,
    aspectVW,
    offsetV: 0,
    offsetW: 0,
    reserveM: 0,
    twist: 0,
    fanFiber: false,
    matRole,
    heat: 0,
    alpha: 1,
  });
}

function emitChassisAndDrivetrain(mb: Cut3dMeshBuilder, turn: TurnFn): void {
  const g = Skeleton.RIDER.geometry;
  const [cx, cy] = g.crank;
  const rearX = cx - 0.5;
  const frontX = cx + 0.59;
  const flyX = cx + 0.36;
  const flyY = 0.42;
  const seatTop: Vec3 = [g.saddleX + 0.025, g.saddleTop - 0.145, 0];
  const headBot: Vec3 = [cx + 0.255, 0.76, 0];
  const headTop: Vec3 = [cx + 0.285, 0.87, 0];
  const rackX = g.saddleX - 0.155;
  const rackY = g.saddleTop - 0.048;

  // Authentic Peloton welded rectangular carbon-steel Z/V monorail chassis with cantilevered front flywheel fork
  const boxes: BoxTuple[] = [
    [[rearX, 0.026, -0.275], [rearX, 0.026, 0.275], [0, 1, 0], 0.017, 0.032, IRON],
    [[frontX, 0.026, -0.275], [frontX, 0.026, 0.275], [0, 1, 0], 0.017, 0.032, IRON],
    [[rearX + 0.02, 0.036, 0], [frontX - 0.02, 0.036, 0], [0, 1, 0], 0.022, 0.03, IRON],
    [[cx - 0.08, 0.045, 0], [cx + 0.01, cy - 0.02, 0], [1, 0, 0], 0.036, 0.026, IRON],
    [[rearX + 0.12, 0.042, 0], [cx - 0.04, cy - 0.03, 0], [0, 1, 0], 0.024, 0.022, IRON],
    [[cx - 0.01, cy - 0.04, 0], seatTop, [1, 0, 0], 0.034, 0.023, IRON],
    [[cx + 0.01, cy - 0.03, 0], headBot, [-0.6, 0.8, 0], 0.038, 0.025, IRON],
    [headBot, headTop, [1, 0, 0], 0.036, 0.027, IRON],
    [[cx + 0.11, 0.24, 0], [frontX - 0.12, 0.042, 0], [0, 1, 0], 0.022, 0.022, IRON],
    [
      [seatTop[0] - 0.072, seatTop[1] - 0.03, 0],
      [seatTop[0] - 0.082, seatTop[1] - 0.085, 0],
      [1, 0, 0],
      0.008,
      0.01,
      RED,
    ],
    [
      [headTop[0] + 0.032, headTop[1] - 0.04, 0],
      [headTop[0] + 0.075, headTop[1] - 0.075, 0],
      [1, 0, 0],
      0.009,
      0.011,
      RED,
    ],
    [
      [g.saddleX - 0.085, g.saddleTop - 0.045, 0],
      [g.saddleX + 0.055, g.saddleTop - 0.045, 0],
      [0, 1, 0],
      0.012,
      0.02,
      STEEL,
    ],
    [[g.saddleX - 0.08, rackY, 0], [rackX, rackY, 0], [0, 1, 0], 0.008, 0.014, IRON],
    [[rackX, rackY, -0.085], [rackX, rackY, 0.085], [0, 1, 0], 0.008, 0.012, IRON],
  ];
  // Cantilevered horizontal twin fork blades projecting forward from main down-tube to flywheel axle
  for (const sz of [-1, 1] as const) {
    boxes.push(
      [[cx + 0.13, 0.49, sz * 0.032], [flyX, flyY, sz * 0.046], [0, 1, 0], 0.024, 0.01, IRON],
      [[cx + 0.1, 0.39, sz * 0.032], [flyX, flyY, sz * 0.046], [0, 1, 0], 0.018, 0.009, IRON],
    );
  }
  for (const box of boxes) {
    emitBoxBeam(mb, turn, box);
  }

  // Resistance knob positioned cleanly behind the head-tube on top of the down-tube spine
  const knobBase: Vec3 = [cx + 0.195, 0.765, 0];
  const knobTop: Vec3 = [cx + 0.172, 0.822, 0];
  const cyls: CylTuple[] = [
    [[flyX, flyY, -0.017], [flyX, flyY, 0.017], [0.21, 0.212, 0.21], 28, STEEL],
    [[flyX, flyY, -0.02], [flyX, flyY, 0.02], [0.172, 0.172, 0.172], 24, IRON],
    [[flyX, flyY, -0.054], [flyX, flyY, 0.054], [0.04, 0.043, 0.04], 14, STEEL],
    // Slim 3.6cm flat-sided polycarbonate belt-drive shroud (aspectVW = 2.65 keeps Z slim!)
    [[cx, cy, 0.02], [cx, cy, 0.052], [0.118, 0.12, 0.116], 20, IRON],
    [
      [cx + 0.01, cy, 0.036],
      [flyX - 0.025, flyY - 0.005, 0.035],
      [0.044, 0.036, 0.024],
      14,
      IRON,
      2.65,
    ],
    [[cx, cy, 0.051], [cx, cy, 0.057], [0.032, 0.032, 0.03], 12, RED],
    [[cx, cy, -0.068], [cx, cy, 0.068], [0.025, 0.025, 0.025], 12, STEEL],
    [[flyX - 0.075, flyY + 0.21, 0], knobBase, [0.008, 0.008, 0.009], 8, STEEL],
    [knobBase, knobTop, [0.022, 0.033, 0.031], 16, RED],
    [knobTop, Vec.add(knobTop, [-0.003, 0.007, 0]), [0.017, 0.017, 0.015], 12, STEEL],
    [
      [seatTop[0] - 0.03, seatTop[1] - 0.02, 0],
      [seatTop[0] - 0.075, seatTop[1] - 0.03, 0],
      [0.012, 0.012, 0.01],
      10,
      RED,
    ],
    [seatTop, [g.saddleX + 0.005, g.saddleTop - 0.05, 0], [0.018, 0.018, 0.018], 10, STEEL],
    [
      [g.saddleX - 0.125, g.saddleTop - 0.018, 0],
      [g.saddleNoseX + 0.02, g.saddleTop - 0.015, 0],
      [0.058, 0.042, 0.019],
      12,
      IRON,
      0.34,
    ],
  ];
  for (const sz of [-1, 1] as const) {
    const dbBot: Vec3 = [rackX - 0.012, rackY - 0.055, sz * 0.078];
    const dbTop: Vec3 = [rackX + 0.018, rackY + 0.075, sz * 0.078];
    cyls.push(
      [[rearX, 0.024, sz * 0.26], [rearX, 0.024, sz * 0.295], [0.026, 0.027, 0.024], 10, IRON],
      [[frontX, 0.024, sz * 0.26], [frontX, 0.024, sz * 0.295], [0.026, 0.027, 0.024], 10, IRON],
      [
        [frontX + 0.044, 0.028, sz * 0.175],
        [frontX + 0.044, 0.028, sz * 0.205],
        [0.026, 0.028, 0.026],
        14,
        IRON,
      ],
      [
        [frontX + 0.02, 0.028, sz * 0.19],
        [frontX + 0.046, 0.028, sz * 0.19],
        [0.008, 0.008, 0.008],
        8,
        STEEL,
      ],
      [
        [cx + 0.315, 0.77, sz * 0.052],
        [cx + 0.34, 0.88, sz * 0.052],
        [0.029, 0.032, 0.03],
        10,
        IRON,
      ],
      [dbBot, dbTop, [0.013, 0.013, 0.013], 8, IRON],
      [dbBot, Vec.lerpVec(dbBot, dbTop, 0.24), [0.026, 0.028, 0.026], 8, IRON],
      [Vec.lerpVec(dbBot, dbTop, 0.76), dbTop, [0.026, 0.028, 0.026], 8, IRON],
    );
  }
  for (const cyl of cyls) {
    emitRoundCyl(mb, turn, cyl);
  }

  // Crimson magnetic brake caliper arching over upper-rear flywheel rim
  MeshGeo.emitCurvedTube3D(
    mb,
    [
      [turn([flyX - 0.145, flyY + 0.165, 0]), 0.021],
      [turn([flyX - 0.075, flyY + 0.212, 0]), 0.024],
      [turn([flyX + 0.015, flyY + 0.224, 0]), 0.023],
      [turn([flyX + 0.085, flyY + 0.206, 0]), 0.019],
    ],
    10,
    Vec.normalize(Vec.sub(turn([0, 0, 1]), turn([0, 0, 0]))) ?? [0, 0, 1],
    RED,
  );
}

function emitCockpitAndPedals(mb: Cut3dMeshBuilder, turn: TurnFn, crankTheta: number): void {
  const [cx, cy] = Skeleton.RIDER.geometry.crank;
  const bL0 = Skeleton.RIDER.barPoint(0, -1);
  const bR0 = Skeleton.RIDER.barPoint(0, 1);
  const bL1 = Skeleton.RIDER.barPoint(1, -1);
  const bR1 = Skeleton.RIDER.barPoint(1, 1);
  const extL = Vec.lerpVec(bL0, bL1, 1.14);
  const extR = Vec.lerpVec(bR0, bR1, 1.14);

  // Continuous Peloton multi-position neoprene-dipped bullhorn loop
  MeshGeo.emitCurvedTube3D(
    mb,
    [
      [turn([bL0[0], bL0[1], 0]), 0.0185],
      [turn([bL0[0], bL0[1], bL0[2] * 0.82]), 0.018],
      [turn(bL0), 0.0178],
      [turn(Vec.lerpVec(bL0, bL1, 0.5)), 0.0175],
      [turn(bL1), 0.0175],
      [turn(extL), 0.0172],
      [turn([extL[0] + 0.032, extL[1] + 0.026, -0.185]), 0.0168],
      [turn([extL[0] + 0.042, extL[1] + 0.038, -0.095]), 0.0168],
      [turn([extL[0] + 0.044, extL[1] + 0.04, 0]), 0.0168],
      [turn([extR[0] + 0.042, extR[1] + 0.038, 0.095]), 0.0168],
      [turn([extR[0] + 0.032, extR[1] + 0.026, 0.185]), 0.0168],
      [turn(extR), 0.0172],
      [turn(bR1), 0.0175],
      [turn(Vec.lerpVec(bR0, bR1, 0.5)), 0.0175],
      [turn(bR0), 0.0178],
      [turn([bR0[0], bR0[1], bR0[2] * 0.82]), 0.018],
      [turn([bR0[0], bR0[1], 0]), 0.0185],
    ],
    10,
    Vec.normalize(Vec.sub(turn([0, 1, 0]), turn([0, 0, 0]))) ?? [0, 1, 0],
    IRON,
  );

  const stemRoot: Vec3 = [bR0[0] + 0.2, bR0[1] + 0.058, 0];
  const botCenter: Vec3 = [0.692, 1.128, 0];
  const topCenter: Vec3 = [0.794, 1.352, 0];
  const scrNrm: Vec3 = [-0.906, 0.423, 0];
  const glassBot = Vec.add(botCenter, [
    0.005 * 0.423 - 0.0092 * 0.906,
    0.005 * 0.906 + 0.0092 * 0.423,
    0,
  ]);
  const glassTop = Vec.add(topCenter, [
    -0.005 * 0.423 - 0.0092 * 0.906,
    -0.005 * 0.906 + 0.0092 * 0.423,
    0,
  ]);
  const barTop = Vec.lerpVec(glassBot, glassTop, 0.08);
  const hudMidA = Vec.lerpVec(glassBot, glassTop, 0.14);
  const hudMidB = Vec.lerpVec(glassBot, glassTop, 0.21);

  const cyls: CylTuple[] = [
    [[cx + 0.292, 0.86, 0], [bR0[0] - 0.005, bR0[1] - 0.015, 0], [0.02, 0.02, 0.02], 12, STEEL],
    [
      [bR0[0] + 0.005, bR0[1] + 0.002, -0.056],
      [bR0[0] + 0.21, bR0[1] + 0.06, -0.056],
      [0.014, 0.014, 0.014],
      8,
      IRON,
    ],
    [
      [bR0[0] + 0.005, bR0[1] + 0.002, 0.056],
      [bR0[0] + 0.21, bR0[1] + 0.06, 0.056],
      [0.014, 0.014, 0.014],
      8,
      IRON,
    ],
    [
      [stemRoot[0], stemRoot[1], -0.06],
      [stemRoot[0], stemRoot[1], 0.06],
      [0.015, 0.015, 0.015],
      8,
      IRON,
    ],
  ];
  const boxes: BoxTuple[] = [
    [stemRoot, [0.745, 1.135, 0], [0, 1, 0], 0.016, 0.02, IRON],
    [[0.745, 1.135, 0], [0.755, 1.24, 0], [1, 0, 0], 0.018, 0.02, IRON],
    [botCenter, topCenter, scrNrm, 0.0085, 0.212, IRON],
    [[0.739, 1.222, 0], [0.757, 1.262, 0], scrNrm, 0.0105, 0.016, RED],
    [glassBot, glassTop, scrNrm, 0.0015, 0.198, SCREEN],
    [
      Vec.add(glassBot, Vec.scale(scrNrm, 0.0014)),
      Vec.add(barTop, Vec.scale(scrNrm, 0.0014)),
      scrNrm,
      0.001,
      0.186,
      RED,
    ],
    [
      Vec.add(hudMidA, Vec.scale(scrNrm, 0.0014)),
      Vec.add(hudMidB, Vec.scale(scrNrm, 0.0014)),
      scrNrm,
      0.001,
      0.072,
      STEEL,
    ],
  ];

  const p = Skeleton.RIDER.pedals(crankTheta);
  for (const [sz, ped] of [
    [-1, p.l],
    [1, p.r],
  ] as const) {
    cyls.push([
      [ped[0], ped[1], sz * 0.068],
      [ped[0], ped[1], sz * 0.12],
      [0.0085, 0.0085, 0.0085],
      8,
      STEEL,
    ]);
    boxes.push(
      [[cx, cy, sz * 0.075], [ped[0], ped[1], sz * 0.075], [0, 0, 1], 0.008, 0.017, IRON],
      [
        [ped[0] - 0.048, ped[1] - 0.008, ped[2]],
        [ped[0] + 0.048, ped[1] - 0.008, ped[2]],
        [0, 1, 0],
        0.008,
        0.032,
        IRON,
      ],
      [
        [ped[0] - 0.048, ped[1] + 0.001, ped[2]],
        [ped[0] - 0.026, ped[1] + 0.001, ped[2]],
        [0, 1, 0],
        0.005,
        0.022,
        RED,
      ],
    );
  }
  for (const cyl of cyls) {
    emitRoundCyl(mb, turn, cyl);
  }
  for (const box of boxes) {
    emitBoxBeam(mb, turn, box);
  }
}

export function emitPelotonBike3D(
  mb: Cut3dMeshBuilder,
  prop: StationaryBikePropSpec,
  scene: PropScene,
): void {
  const turn: TurnFn = (q) => Vec.turnPoint(q, prop.heading ?? scene.heading);
  emitChassisAndDrivetrain(mb, turn);
  emitCockpitAndPedals(mb, turn, prop.crank);
}

/** Sculpted stepped 45 lb + 25 lb Olympic plate stack with machined inner & outer steel sleeve collars. */
export function emitOlympicPlateStack3D(
  mb: Cut3dMeshBuilder,
  a: Vec3,
  b: Vec3,
  radius: number,
): void {
  const span = Vec.sub(b, a);
  const thick = Math.max(0.036, Vec.length(span));
  const u = Vec.normalize(span) ?? [0, 0, 1];
  const refV: Vec3 = Math.abs(u[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const at = (offsetM: number): Vec3 => Vec.add(a, Vec.scale(u, offsetM));
  const disc = (p0: number, p1: number, rEnd: number, rMid: number, sides: number, mat: number) => {
    MeshGeo.emitSculptedPlate3D(mb, {
      a: at(p0),
      b: at(p1),
      refV,
      sides,
      rings: 3,
      rA: rEnd,
      rMid,
      rB: rEnd,
      peakT: 0.5,
      aspectVW: 1,
      offsetV: 0,
      offsetW: 0,
      reserveM: 0,
      twist: 0,
      fanFiber: false,
      matRole: mat,
      heat: 0,
      alpha: 1,
    });
  };

  // Inner machined Olympic sleeve flange stop
  disc(-0.028, -0.002, 0.037, 0.04, 16, STEEL);
  // Primary 45 lb Olympic deep-dish bumper plate + protruding steel hub ring
  disc(0, thick * 0.62, radius * 0.95, radius * 1.01, 24, IRON);
  disc(-0.004, thick * 0.66, radius * 0.31, radius * 0.33, 16, STEEL);
  // Secondary 25 lb Olympic plate + outer locking competition collar
  disc(thick * 0.7, thick * 1.18, radius * 0.76, radius * 0.81, 22, IRON);
  disc(thick * 1.2, thick * 1.62, 0.035, 0.038, 16, STEEL);
}
