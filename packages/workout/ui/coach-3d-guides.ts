import type { CoachCharacterConfig } from '@repo/workout/types/coach-character';
import type { JointName, MotionClip, Pose, Vec3 } from '@repo/workout/types/mannequin-core';
import type { UniversalHumanoidRetargeter } from '@repo/workout/ui/coach-3d-retarget';
import type { CanonBone } from '@repo/workout/ui/coach-3d-rig';
import type {
  BreathPhase,
  BreathSnapshot,
  ClipCoachingMeta,
} from '@repo/workout/ui/mannequin-breath';
import * as THREE from 'three';

const toV3 = (v: Vec3) => new THREE.Vector3(v[0], v[1], v[2]);
const UP_Y = new THREE.Vector3(0, 1, 0);

function anchorJointToCanon(joint: JointName): CanonBone {
  if (joint === 'ankle_l') {
    return 'footL';
  }
  if (joint === 'ankle_r') {
    return 'footR';
  }
  if (joint === 'hand_l') {
    return 'handL';
  }
  return 'handR';
}

function breathPhaseHex(phase: BreathPhase): number {
  if (phase === 'brace') {
    return 0xe0_a2_4b;
  }
  if (phase === 'inhale') {
    return 0x38_af_c4;
  }
  return 0x4b_b8_8e;
}

export function attachRestPositionAttribute(mesh: THREE.SkinnedMesh): void {
  const geom = mesh.geometry;
  const posAttr = geom.getAttribute('position');
  if (!posAttr || geom.getAttribute('aRestPos')) {
    return;
  }
  mesh.updateMatrixWorld(true);
  mesh.skeleton?.update();
  const restData = new Float32Array(posAttr.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < posAttr.count; i += 1) {
    v.fromBufferAttribute(posAttr, i);
    mesh.applyBoneTransform(i, v);
    v.applyMatrix4(mesh.matrixWorld);
    restData[i * 3] = v.x;
    restData[i * 3 + 1] = v.y;
    restData[i * 3 + 2] = v.z;
  }
  geom.setAttribute('aRestPos', new THREE.BufferAttribute(restData, 3));
}

export function disposeObjectSubtree(root: THREE.Object3D): void {
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.geometry?.dispose();
      if (globalThis.Array.isArray(o.material)) {
        for (const mat of o.material) {
          mat.dispose();
        }
      } else {
        o.material?.dispose();
      }
    }
  });
}

export type StageGuidesHandle = {
  readonly update: (params: {
    readonly config: CoachCharacterConfig;
    readonly retargeter: UniversalHumanoidRetargeter;
    readonly clip: MotionClip;
    readonly pose: Pose;
    readonly meta: ClipCoachingMeta;
    readonly breath: BreathSnapshot;
    readonly sampleT: number;
    readonly sc: number;
  }) => void;
};

export function createStageGuides(scene: THREE.Scene): StageGuidesHandle {
  const anchorGeo = new THREE.RingGeometry(0.11, 0.145, 32);
  anchorGeo.rotateX(-Math.PI / 2);
  const anchorMat = new THREE.MeshBasicMaterial({
    color: 0x4c_a8_92,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const anchorRings = [new THREE.Mesh(anchorGeo, anchorMat), new THREE.Mesh(anchorGeo, anchorMat)];
  for (const r of anchorRings) {
    r.position.y = 0.004;
    r.visible = false;
    scene.add(r);
  }

  const breathGeo = new THREE.RingGeometry(0.5, 0.535, 64);
  breathGeo.rotateX(-Math.PI / 2);
  const breathRingMat = new THREE.MeshBasicMaterial({
    color: 0x3e_b0_c2,
    transparent: true,
    opacity: 0.4,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const breathRing = new THREE.Mesh(breathGeo, breathRingMat);
  breathRing.position.y = 0.003;
  breathRing.visible = false;
  scene.add(breathRing);

  const trailCyl = new THREE.CylinderGeometry(0.7, 1, 1, 8);
  const trailMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < 16; i += 1) {
    const frac = i / 16;
    const m = new THREE.Mesh(
      trailCyl,
      new THREE.MeshBasicMaterial({
        color: 0x35_a7_c8,
        transparent: true,
        opacity: 0.72 * (1 - frac) * (1 - frac),
        depthWrite: false,
      }),
    );
    m.visible = false;
    scene.add(m);
    trailMeshes.push(m);
  }

  const trailTip = new THREE.Mesh(
    new THREE.SphereGeometry(0.026, 12, 10),
    new THREE.MeshBasicMaterial({
      color: 0x45_c4_df,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    }),
  );
  trailTip.visible = false;
  scene.add(trailTip);

  const update: StageGuidesHandle['update'] = ({
    config,
    retargeter,
    clip,
    pose,
    meta,
    breath,
    sampleT,
    sc,
  }) => {
    breathRing.visible = config.showBreathGuide;
    if (breathRing.visible) {
      const bScale = 0.86 + breath.fill * 0.28;
      breathRing.scale.set(bScale, bScale, 1);
      breathRing.position.x = pose.pelvis[0] * sc;
      breathRing.position.z = pose.pelvis[2] * sc;
      breathRingMat.color.setHex(breathPhaseHex(breath.phase));
      breathRingMat.opacity = 0.26 + breath.fill * 0.36;
    }

    for (let i = 0; i < anchorRings.length; i += 1) {
      const j = meta.plantedAnchors[i];
      const ring = anchorRings[i];
      if (!ring) {
        continue;
      }
      ring.visible = config.showAnchors && !meta.isRide && Boolean(j);
      if (ring.visible && j) {
        const bp = retargeter.getCanonPos(anchorJointToCanon(j));
        ring.position.set(bp.x, 0.005, bp.z);
      }
    }

    const showTrail = config.showMotionArc && Boolean(meta.trailJoint);
    trailTip.visible = showTrail;
    if (!showTrail || !meta.trailJoint) {
      for (const m of trailMeshes) {
        m.visible = false;
      }
      return;
    }
    let prevPt: THREE.Vector3 | null = null;
    for (let i = 0; i < trailMeshes.length; i += 1) {
      const m = trailMeshes[i];
      if (!m) {
        continue;
      }
      const frac = i / trailMeshes.length;
      const p = toV3(
        clip.poseAt(Math.max(0, sampleT - frac * 0.3))[meta.trailJoint],
      ).multiplyScalar(sc);
      if (prevPt) {
        const dir = p.clone().sub(prevPt);
        const len = dir.length();
        m.visible = len > 1e-4;
        if (m.visible) {
          const r = 0.02 * (1 - frac * 0.65);
          m.scale.set(r, len, r);
          m.position.copy(prevPt).add(p).multiplyScalar(0.5);
          m.quaternion.setFromUnitVectors(UP_Y, dir.normalize());
        }
      } else {
        m.visible = false;
        trailTip.position.copy(p);
      }
      prevPt = p;
    }
  };

  return { update };
}
