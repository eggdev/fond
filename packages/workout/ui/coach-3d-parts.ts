import type { CoachCharacterConfig } from '@repo/workout/types/coach-character';
import type { Vec3 } from '@repo/workout/types/mannequin-core';
import type { UniversalHumanoidRetargeter } from '@repo/workout/ui/coach-3d-retarget';
import type { RideIKTargets } from '@repo/workout/ui/coach-3d-rig';
import * as CoachShaders from '@repo/workout/ui/coach-3d-shaders';
import * as Skeleton from '@repo/workout/ui/mannequin-skeleton';
import * as THREE from 'three';

const toV3 = (v: Vec3) => new THREE.Vector3(v[0], v[1], v[2]);
const UP_Y = new THREE.Vector3(0, 1, 0);

function placeCrankArm(arm: THREE.Mesh, bb: Vec3, zOff: number, ped: Vec3): void {
  const a = new THREE.Vector3(bb[0], bb[1], zOff);
  const b = new THREE.Vector3(ped[0], ped[1], zOff);
  const dir = b.clone().sub(a);
  arm.scale.set(0.012, dir.length(), 0.012);
  arm.position.copy(a).add(b).multiplyScalar(0.5);
  arm.quaternion.setFromUnitVectors(UP_Y, dir.normalize());
}

function addOutlinedMesh(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  outlineMat: THREE.Material,
  configure?: (mesh: THREE.Mesh) => void,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  if (configure) {
    configure(mesh);
  }
  const hull = new THREE.Mesh(geometry, outlineMat);
  hull.position.copy(mesh.position);
  hull.rotation.copy(mesh.rotation);
  hull.scale.copy(mesh.scale);
  parent.add(mesh, hull);
  return mesh;
}

export type ModularAttachmentsHandle = {
  readonly headAnchor: THREE.Group;
  readonly wristLAnchor: THREE.Group;
  readonly wristRAnchor: THREE.Group;
  readonly sync: (config: CoachCharacterConfig, inkHex: number) => void;
  readonly updateWorld: (retargeter: UniversalHumanoidRetargeter) => void;
  readonly dispose: () => void;
};

/**
 * Modular rigid attachments (hairstyles, headgear, eyewear, wristgear) rendered
 * with matching Option B Wind Waker cel shading & ink outlines, synced cleanly
 * onto the character's head and wrist bones in world space.
 */
export function createModularAttachments(scene: THREE.Scene): ModularAttachmentsHandle {
  const headAnchor = new THREE.Group();
  const wristLAnchor = new THREE.Group();
  const wristRAnchor = new THREE.Group();
  scene.add(headAnchor, wristLAnchor, wristRAnchor);

  let lastSignature = '';
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const clearAnchors = () => {
    headAnchor.clear();
    wristLAnchor.clear();
    wristRAnchor.clear();
    for (const g of geometries) {
      g.dispose();
    }
    for (const m of materials) {
      m.dispose();
    }
    geometries.length = 0;
    materials.length = 0;
  };

  const sync = (config: CoachCharacterConfig, inkHex: number) => {
    const sig = [
      config.hairStyle,
      config.hairColor,
      config.headgear,
      config.eyewear,
      config.wristgear,
      config.accentColor,
      inkHex,
    ].join('|');
    if (sig === lastSignature) {
      return;
    }
    lastSignature = sig;
    clearAnchors();

    const outlineMat = trackMat(CoachShaders.createInkOutlineMaterial(0.0046, inkHex));
    const hairMat = trackMat(
      CoachShaders.createCelMaterial({ color: new THREE.Color(config.hairColor).getHex() }),
    );
    const accentMat = trackMat(
      CoachShaders.createCelMaterial({ color: new THREE.Color(config.accentColor).getHex() }),
    );
    const darkMat = trackMat(CoachShaders.createCelMaterial({ color: 0x2a_2d_38 }));
    const frameMat = trackMat(CoachShaders.createCelMaterial({ color: 0x3b_35_3c }));
    const lensMat = trackMat(CoachShaders.createCelMaterial({ color: 0x26_35_47 }));

    // --- Hairstyles (local head coords: +Y up, +Z forward, origin = head center, radius ~0.105m) ---
    if (config.hairStyle === 'short') {
      const cap = trackGeo(
        new THREE.SphereGeometry(0.112, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
      );
      addOutlinedMesh(headAnchor, cap, hairMat, outlineMat, (m) => {
        m.position.set(0, 0.014, -0.012);
        m.rotation.x = -0.35;
      });
    } else if (config.hairStyle === 'puffs') {
      const cap = trackGeo(
        new THREE.SphereGeometry(0.111, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
      );
      addOutlinedMesh(headAnchor, cap, hairMat, outlineMat, (m) => {
        m.position.set(0, 0.014, -0.012);
        m.rotation.x = -0.32;
      });
      const puffGeo = trackGeo(new THREE.SphereGeometry(0.068, 16, 12));
      for (const side of [-1, 1]) {
        addOutlinedMesh(headAnchor, puffGeo, hairMat, outlineMat, (m) => {
          m.position.set(side * 0.112, 0.092, -0.032);
        });
      }
    } else if (config.hairStyle === 'ponytail') {
      const cap = trackGeo(
        new THREE.SphereGeometry(0.112, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
      );
      addOutlinedMesh(headAnchor, cap, hairMat, outlineMat, (m) => {
        m.position.set(0, 0.014, -0.012);
        m.rotation.x = -0.35;
      });
      const tieGeo = trackGeo(new THREE.TorusGeometry(0.03, 0.01, 10, 18));
      addOutlinedMesh(headAnchor, tieGeo, accentMat, outlineMat, (m) => {
        m.position.set(0, 0.035, -0.112);
      });
      const tailGeo = trackGeo(new THREE.CapsuleGeometry(0.034, 0.11, 8, 14));
      addOutlinedMesh(headAnchor, tailGeo, hairMat, outlineMat, (m) => {
        m.position.set(0, -0.025, -0.155);
        m.rotation.x = 0.55;
      });
    } else if (config.hairStyle === 'spiky') {
      const cap = trackGeo(
        new THREE.SphereGeometry(0.109, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      );
      addOutlinedMesh(headAnchor, cap, hairMat, outlineMat, (m) => {
        m.position.set(0, 0.016, -0.01);
        m.rotation.x = -0.25;
      });
      const coneGeo = trackGeo(new THREE.ConeGeometry(0.036, 0.095, 10));
      const spikes: ReadonlyArray<readonly [number, number, number, number, number]> = [
        [0, 0.125, 0.02, 0.35, 0],
        [-0.048, 0.115, 0, 0.15, 0.45],
        [0.048, 0.115, 0, 0.15, -0.45],
        [0, 0.118, -0.048, -0.35, 0],
      ];
      for (const [x, y, z, rx, rz] of spikes) {
        addOutlinedMesh(headAnchor, coneGeo, hairMat, outlineMat, (m) => {
          m.position.set(x, y, z);
          m.rotation.set(rx, 0, rz);
        });
      }
    } else if (config.hairStyle === 'bob') {
      const dome = trackGeo(
        new THREE.SphereGeometry(0.122, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.72),
      );
      addOutlinedMesh(headAnchor, dome, hairMat, outlineMat, (m) => {
        m.position.set(0, 0.008, -0.018);
        m.rotation.x = -0.26;
      });
    }

    // --- Headgear ---
    if (config.headgear === 'sweatband') {
      const bandGeo = trackGeo(new THREE.TorusGeometry(0.107, 0.014, 10, 26));
      addOutlinedMesh(headAnchor, bandGeo, accentMat, outlineMat, (m) => {
        m.position.set(0, 0.042, 0);
        m.rotation.x = Math.PI / 2 - 0.18;
      });
    } else if (config.headgear === 'headphones') {
      const archGeo = trackGeo(new THREE.TorusGeometry(0.128, 0.013, 10, 28, Math.PI));
      addOutlinedMesh(headAnchor, archGeo, darkMat, outlineMat, (m) => {
        m.position.set(0, 0.018, 0);
      });
      const cupGeo = trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.026, 18));
      const ringGeo = trackGeo(new THREE.TorusGeometry(0.036, 0.006, 8, 20));
      for (const side of [-1, 1]) {
        addOutlinedMesh(headAnchor, cupGeo, accentMat, outlineMat, (m) => {
          m.position.set(side * 0.122, 0.005, 0);
          m.rotation.z = Math.PI / 2;
        });
        addOutlinedMesh(headAnchor, ringGeo, darkMat, outlineMat, (m) => {
          m.position.set(side * 0.135, 0.005, 0);
          m.rotation.y = Math.PI / 2;
        });
      }
    } else if (config.headgear === 'cap') {
      const crownGeo = trackGeo(
        new THREE.SphereGeometry(0.116, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.54),
      );
      addOutlinedMesh(headAnchor, crownGeo, accentMat, outlineMat, (m) => {
        m.position.set(0, 0.022, -0.004);
      });
      const brimGeo = trackGeo(new THREE.BoxGeometry(0.155, 0.012, 0.11));
      addOutlinedMesh(headAnchor, brimGeo, accentMat, outlineMat, (m) => {
        m.position.set(0, 0.044, 0.095);
        m.rotation.x = 0.08;
      });
    }

    // --- Eyewear ---
    if (config.eyewear === 'shades') {
      const visorGeo = trackGeo(new THREE.BoxGeometry(0.145, 0.038, 0.018));
      addOutlinedMesh(headAnchor, visorGeo, lensMat, outlineMat, (m) => {
        m.position.set(0, 0.014, 0.104);
      });
      const barGeo = trackGeo(new THREE.BoxGeometry(0.154, 0.01, 0.022));
      addOutlinedMesh(headAnchor, barGeo, accentMat, outlineMat, (m) => {
        m.position.set(0, 0.033, 0.105);
      });
    } else if (config.eyewear === 'round') {
      const rimGeo = trackGeo(new THREE.TorusGeometry(0.028, 0.005, 8, 20));
      for (const side of [-1, 1]) {
        addOutlinedMesh(headAnchor, rimGeo, frameMat, outlineMat, (m) => {
          m.position.set(side * 0.036, 0.012, 0.105);
        });
      }
      const bridgeGeo = trackGeo(new THREE.BoxGeometry(0.024, 0.005, 0.006));
      addOutlinedMesh(headAnchor, bridgeGeo, frameMat, outlineMat, (m) => {
        m.position.set(0, 0.014, 0.106);
      });
    }

    // --- Wristgear ---
    if (config.wristgear === 'wristbands') {
      const bandGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.034, 0.044, 14));
      addOutlinedMesh(wristLAnchor, bandGeo, accentMat, outlineMat);
      addOutlinedMesh(wristRAnchor, bandGeo, accentMat, outlineMat);
    } else if (config.wristgear === 'watch') {
      const strapGeo = trackGeo(new THREE.CylinderGeometry(0.034, 0.034, 0.022, 14));
      const faceGeo = trackGeo(new THREE.BoxGeometry(0.024, 0.028, 0.014));
      addOutlinedMesh(wristLAnchor, strapGeo, darkMat, outlineMat);
      addOutlinedMesh(wristLAnchor, faceGeo, accentMat, outlineMat, (m) => {
        m.position.set(0, 0, 0.034);
      });
    }
  };

  const _headPos = new THREE.Vector3();
  const _headQ = new THREE.Quaternion();
  const _handPos = new THREE.Vector3();
  const _forePos = new THREE.Vector3();
  const _upY = new THREE.Vector3(0, 1, 0);

  const updateWorld = (retargeter: UniversalHumanoidRetargeter) => {
    const headBone = retargeter.bones.get('head');
    if (headBone) {
      headBone.getWorldPosition(_headPos);
      headBone.getWorldQuaternion(_headQ);
      const headRest = retargeter.rest.get('head');
      if (headRest) {
        // Delta world rotation from rest pose so local +Y stays up & +Z stays forward!
        const deltaQ = _headQ.clone().multiply(headRest.restWorldQ.clone().invert());
        // Offset from head bone origin to rest head center
        const restHeadBonePos = new THREE.Vector3();
        // Estimate vertical offset from neck-to-head-center (~0.095m along up)
        const offset = new THREE.Vector3(0, retargeter.restHeadRadius * 0.92, 0).applyQuaternion(
          deltaQ,
        );
        headAnchor.position.copy(_headPos).add(offset);
        headAnchor.quaternion.copy(deltaQ);
        void restHeadBonePos;
      }
    }

    const syncWrist = (anchor: THREE.Group, isLeft: boolean) => {
      retargeter.getCanonPos(isLeft ? 'handL' : 'handR', _handPos);
      retargeter.getCanonPos(isLeft ? 'foreArmL' : 'foreArmR', _forePos);
      const dir = _handPos.clone().sub(_forePos);
      if (dir.lengthSq() < 1e-5) {
        return;
      }
      anchor.position.copy(_handPos).addScaledVector(dir.normalize(), -0.035);
      anchor.quaternion.setFromUnitVectors(_upY, dir);
    };
    syncWrist(wristLAnchor, true);
    syncWrist(wristRAnchor, false);
  };

  return {
    headAnchor,
    wristLAnchor,
    wristRAnchor,
    sync,
    updateWorld,
    dispose: () => {
      clearAnchors();
      scene.remove(headAnchor, wristLAnchor, wristRAnchor);
    },
  };
}

export type CelPelotonBikeHandle = {
  readonly group: THREE.Group;
  readonly getTargets: (crankRad: number, scaleRatio: number) => RideIKTargets;
  readonly updateCrank: (crankRad: number, scaleRatio: number) => void;
};

export function buildCelPelotonBike(): CelPelotonBikeHandle {
  const group = new THREE.Group();
  const frameMat = CoachShaders.createCelMaterial({ color: 0x52_58_66 });
  const accentMat = CoachShaders.createCelMaterial({ color: 0xe0_6b_60 });
  const metalMat = CoachShaders.createCelMaterial({ color: 0xa5_ac_b8 });
  const saddleMat = CoachShaders.createCelMaterial({ color: 0x36_39_44 });
  const screenMat = new THREE.MeshBasicMaterial({
    color: 0x2c_33_42,
    transparent: true,
    opacity: 0.82,
  });

  const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 14);
  const up = new THREE.Vector3(0, 1, 0);
  const addTube = (a: Vec3, b: Vec3, r: number, mat: THREE.Material) => {
    const va = toV3(a);
    const vb = toV3(b);
    const dir = vb.clone().sub(va);
    const len = dir.length();
    if (len < 1e-4) {
      return;
    }
    const mesh = new THREE.Mesh(cylGeo, mat);
    mesh.scale.set(r, len, r);
    mesh.position.copy(va).add(vb).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(up, dir.normalize());
    mesh.castShadow = true;
    group.add(mesh);
  };

  const geom = Skeleton.RIDER.geometry;
  const bb: Vec3 = [geom.crank[0], geom.crank[1], 0];
  const seatTop: Vec3 = [geom.saddleX, geom.saddleTop, 0];
  const seatClamp: Vec3 = [geom.saddleX + 0.04, geom.saddleTop - 0.08, 0];
  const rearFoot: Vec3 = [geom.crank[0] - 0.48, 0.03, 0];
  const flywheelCenter: Vec3 = [geom.crank[0] + 0.36, 0.42, 0];
  const frontFoot: Vec3 = [flywheelCenter[0] + 0.2, 0.03, 0];
  const barL = Skeleton.RIDER.barPoint(0, -1);
  const barR = Skeleton.RIDER.barPoint(0, 1);
  const barFL = Skeleton.RIDER.barPoint(1, -1);
  const barFR = Skeleton.RIDER.barPoint(1, 1);
  const barCenter: Vec3 = [(barL[0] + barR[0]) * 0.5, barL[1], 0];
  const headTubeTop: Vec3 = [barCenter[0] + 0.04, barCenter[1] - 0.1, 0];

  addTube([rearFoot[0], 0.025, -0.24], [rearFoot[0], 0.025, 0.24], 0.019, frameMat);
  addTube([frontFoot[0], 0.025, -0.24], [frontFoot[0], 0.025, 0.24], 0.019, frameMat);
  addTube(rearFoot, bb, 0.022, frameMat);
  addTube(bb, frontFoot, 0.022, frameMat);
  addTube(bb, seatClamp, 0.02, frameMat);
  addTube(seatClamp, seatTop, 0.015, metalMat);
  addTube(bb, headTubeTop, 0.024, frameMat);
  addTube(seatClamp, [headTubeTop[0] - 0.08, headTubeTop[1] - 0.18, 0], 0.018, frameMat);
  addTube(headTubeTop, flywheelCenter, 0.016, frameMat);
  addTube(headTubeTop, barCenter, 0.015, metalMat);
  addTube(barL, barR, 0.016, saddleMat);
  addTube(barL, barFL, 0.015, saddleMat);
  addTube(barR, barFR, 0.015, saddleMat);
  addTube(barFL, barFR, 0.014, saddleMat);

  const saddle = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), saddleMat);
  saddle.scale.set(0.12, 0.028, 0.065);
  saddle.position.set(seatTop[0] - 0.015, seatTop[1] + 0.012, 0);
  saddle.castShadow = true;
  group.add(saddle);

  const scrBase: Vec3 = [(barFL[0] + barFR[0]) * 0.5, barFL[1], 0];
  addTube(scrBase, [scrBase[0] + 0.05, scrBase[1] + 0.17, 0], 0.011, frameMat);
  const tablet = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.23, 0.35), screenMat);
  tablet.position.set(scrBase[0] + 0.06, scrBase[1] + 0.24, 0);
  group.add(tablet);

  const fwOuter = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.028, 14, 32), frameMat);
  fwOuter.position.copy(toV3(flywheelCenter));
  fwOuter.castShadow = true;
  group.add(fwOuter);
  const fwInner = new THREE.Mesh(new THREE.TorusGeometry(0.176, 0.015, 12, 28), accentMat);
  fwInner.position.copy(toV3(flywheelCenter));
  group.add(fwInner);
  addTube(
    [flywheelCenter[0], flywheelCenter[1], -0.04],
    [flywheelCenter[0], flywheelCenter[1], 0.04],
    0.032,
    metalMat,
  );

  const crankL = new THREE.Mesh(cylGeo, metalMat);
  const crankR = new THREE.Mesh(cylGeo, metalMat);
  const pedGeo = new THREE.BoxGeometry(0.1, 0.02, 0.075);
  const pedMeshL = new THREE.Mesh(pedGeo, saddleMat);
  const pedMeshR = new THREE.Mesh(pedGeo, saddleMat);
  group.add(crankL, crankR, pedMeshL, pedMeshR);

  const gripL = toV3(Skeleton.RIDER.barPoint(0.25, -1));
  const gripR = toV3(Skeleton.RIDER.barPoint(0.25, 1));
  const saddleTopUnit = seatTop[1] + 0.02;

  const getTargets = (crankRad: number, sc: number): RideIKTargets => {
    const { l: pedL, r: pedR } = Skeleton.RIDER.pedals(crankRad);
    return {
      pedL: toV3(pedL).multiplyScalar(sc),
      pedR: toV3(pedR).multiplyScalar(sc),
      barL: gripL.clone().multiplyScalar(sc),
      barR: gripR.clone().multiplyScalar(sc),
      saddleTopY: saddleTopUnit * sc,
    };
  };

  const updateCrank = (crankRad: number, sc: number) => {
    group.scale.setScalar(sc);
    const { l: pedL, r: pedR } = Skeleton.RIDER.pedals(crankRad);
    placeCrankArm(crankL, bb, -0.075, pedL);
    placeCrankArm(crankR, bb, 0.075, pedR);
    pedMeshL.position.copy(toV3(pedL));
    pedMeshR.position.copy(toV3(pedR));
  };
  updateCrank(0, 1);
  return { group, getTargets, updateCrank };
}

export function buildCelDumbbell(): THREE.Group {
  const g = new THREE.Group();
  const barMat = CoachShaders.createCelMaterial({ color: 0xb6_bc_c8 });
  const bellMat = CoachShaders.createCelMaterial({ color: 0xe2_72_62 });
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.24, 12), barMat);
  bar.castShadow = true;
  const bellGeo = new THREE.CylinderGeometry(0.056, 0.056, 0.064, 16);
  const b1 = new THREE.Mesh(bellGeo, bellMat);
  b1.position.y = -0.11;
  b1.castShadow = true;
  const b2 = new THREE.Mesh(bellGeo, bellMat);
  b2.position.y = 0.11;
  b2.castShadow = true;
  g.add(bar, b1, b2);
  return g;
}
