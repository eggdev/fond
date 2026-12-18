import type { Pose, Vec3 } from '@repo/workout/types/mannequin-core';
import * as CoachRig from '@repo/workout/ui/coach-3d-rig';
import type {
  BoneRest,
  CanonBone,
  FingerEntry,
  RideIKTargets,
} from '@repo/workout/ui/coach-3d-rig';
import type { HandGripMode } from '@repo/workout/ui/mannequin-breath';
import * as Skeleton from '@repo/workout/ui/mannequin-skeleton';
import * as THREE from 'three';

const toV3 = (v: Vec3) => new THREE.Vector3(v[0], v[1], v[2]);

/**
 * Retargets Fond's 16-joint stabilized poses onto any standard 65-bone humanoid
 * (Mixamo or Unreal/CC0) with lateral-back elbow poles, exact 2-bone analytical
 * IK for Peloton Ride handlebars/pedals, finger gripping, and flush floor contact.
 */
export class UniversalHumanoidRetargeter {
  readonly root: THREE.Object3D;
  readonly bones = new Map<CanonBone, THREE.Bone>();
  readonly rest = new Map<CanonBone, BoneRest>();
  readonly fingerBones: ReadonlyArray<FingerEntry>;
  readonly scaleRatio: number;
  readonly solePad: number;
  readonly totalHeight: number;
  readonly restHeadCenter: THREE.Vector3;
  readonly restHeadRadius: number;
  readonly restHeadOffset: THREE.Vector3;
  readonly restFwd: THREE.Vector3;

  private readonly _q = new THREE.Quaternion();
  private readonly _qParent = new THREE.Quaternion();
  private readonly _m = new THREE.Matrix4();
  private readonly _v1 = new THREE.Vector3();
  private readonly _v2 = new THREE.Vector3();
  private readonly _v3 = new THREE.Vector3();

  constructor(sceneRoot: THREE.Object3D) {
    this.root = sceneRoot;
    sceneRoot.updateMatrixWorld(true);

    const rawBox = new THREE.Box3().setFromObject(sceneRoot);
    const rawH = Math.max(0.2, rawBox.max.y - rawBox.min.y);
    const targetH = 1.66;
    sceneRoot.scale.multiplyScalar(targetH / rawH);
    sceneRoot.updateMatrixWorld(true);

    // Shift character so rest-pose sole starts cleanly at y = 0
    const normBox = new THREE.Box3().setFromObject(sceneRoot);
    sceneRoot.position.y -= normBox.min.y;
    sceneRoot.updateMatrixWorld(true);
    this.totalHeight = Math.max(0.5, normBox.max.y - normBox.min.y);

    const collected = CoachRig.collectRigBones(sceneRoot);
    for (const [k, v] of collected.bones) {
      this.bones.set(k, v);
    }

    const wpH = new THREE.Vector3();
    const wpLH = new THREE.Vector3();
    const wpRH = new THREE.Vector3();
    const wpLF = new THREE.Vector3();
    const wpRF = new THREE.Vector3();
    this.bones.get('hips')?.getWorldPosition(wpH);
    this.bones.get('upLegL')?.getWorldPosition(wpLH);
    this.bones.get('upLegR')?.getWorldPosition(wpRH);
    this.bones.get('footL')?.getWorldPosition(wpLF);
    this.bones.get('footR')?.getWorldPosition(wpRF);

    const UP = new THREE.Vector3(0, 1, 0);
    const restLeft = wpLH.clone().sub(wpRH);
    restLeft.y = 0;
    if (restLeft.lengthSq() < 1e-6) {
      restLeft.set(1, 0, 0);
    }
    restLeft.normalize();
    this.restFwd = new THREE.Vector3().crossVectors(restLeft, UP).normalize();
    const restBack = this.restFwd.clone().negate();

    const rigLegLen = Math.max(0.3, wpH.y - Math.min(wpLF.y, wpRF.y));
    const fondLegLen = Skeleton.BONE_LENGTH.knee_l + Skeleton.BONE_LENGTH.ankle_l;
    this.scaleRatio = rigLegLen / Math.max(0.4, fondLegLen);
    this.solePad = Math.max(0.03, Math.min(wpLF.y, wpRF.y));

    const headPos = new THREE.Vector3(0, this.totalHeight * 0.86, 0);
    this.bones.get('head')?.getWorldPosition(headPos);
    const headBounds = CoachRig.measureHeadBounds(sceneRoot, headPos, this.totalHeight);
    this.restHeadCenter = headBounds.center;
    this.restHeadRadius = headBounds.radius;
    this.restHeadOffset = headBounds.offsetFromHeadBone;

    const DOWN = new THREE.Vector3(0, -1, 0);
    const chains: ReadonlyArray<readonly [CanonBone, CanonBone | null, THREE.Vector3]> = [
      ['hips', 'spine', this.restFwd],
      ['spine', 'spine1', this.restFwd],
      ['spine1', 'spine2', this.restFwd],
      ['spine2', 'neck', this.restFwd],
      ['neck', 'head', this.restFwd],
      ['head', this.bones.has('headTop') ? 'headTop' : null, this.restFwd],
      ['shoulderL', 'armL', this.restFwd],
      ['armL', 'foreArmL', restBack],
      ['foreArmL', 'handL', restBack],
      ['handL', this.bones.has('midL') ? 'midL' : null, DOWN],
      ['shoulderR', 'armR', this.restFwd],
      ['armR', 'foreArmR', restBack],
      ['foreArmR', 'handR', restBack],
      ['handR', this.bones.has('midR') ? 'midR' : null, DOWN],
      ['upLegL', 'legL', this.restFwd],
      ['legL', 'footL', this.restFwd],
      ['footL', this.bones.has('toeL') ? 'toeL' : null, UP],
      ['upLegR', 'legR', this.restFwd],
      ['legR', 'footR', this.restFwd],
      ['footR', this.bones.has('toeR') ? 'toeR' : null, UP],
    ];
    for (const [name, child, pole] of chains) {
      CoachRig.recordRestBone(this.bones, this.rest, name, child, pole);
    }
    this.fingerBones = CoachRig.collectFingers(collected.allBones);
  }

  private orientBoneByFrame(
    name: CanonBone,
    targetDir: THREE.Vector3,
    targetPole: THREE.Vector3,
  ): void {
    const info = this.rest.get(name);
    if (!info || !info.bone.parent) {
      return;
    }
    info.bone.parent.updateWorldMatrix(true, false);
    info.bone.parent.getWorldQuaternion(this._qParent);

    const d = this._v1.copy(targetDir).normalize();
    const p = this._v2.copy(targetPole).addScaledVector(d, -targetPole.dot(d));
    if (p.lengthSq() < 1e-6) {
      p.set(0, 0, 1).addScaledVector(d, -d.z);
      if (p.lengthSq() < 1e-6) {
        p.set(1, 0, 0);
      }
    }
    p.normalize();
    const s = this._v3.crossVectors(d, p).normalize();

    const rSide = new THREE.Vector3().crossVectors(info.restDir, info.restPole).normalize();
    const mRest = new THREE.Matrix4().makeBasis(info.restDir, info.restPole, rSide);
    const mTarg = this._m.makeBasis(d, p, s);
    const deltaM = mTarg.clone().multiply(mRest.transpose());
    const deltaQ = this._q.setFromRotationMatrix(deltaM);

    const desiredWorldQ = deltaQ.multiply(info.restWorldQ);
    info.bone.quaternion.copy(this._qParent).invert().multiply(desiredWorldQ);
    info.bone.updateMatrixWorld(false);
  }

  private solveTwoBoneIK(
    upperName: CanonBone,
    lowerName: CanonBone,
    targetWorld: THREE.Vector3,
    bendPoleWorld: THREE.Vector3,
  ): void {
    const uInfo = this.rest.get(upperName);
    const lInfo = this.rest.get(lowerName);
    if (!uInfo || !lInfo) {
      return;
    }
    uInfo.bone.parent?.updateWorldMatrix(true, false);
    const rootPos = new THREE.Vector3();
    uInfo.bone.getWorldPosition(rootPos);

    const l1 = uInfo.childLen;
    const l2 = lInfo.childLen;
    const toTarget = targetWorld.clone().sub(rootPos);
    const rawDist = toTarget.length();
    if (rawDist < 1e-4) {
      return;
    }
    const u = toTarget.clone().divideScalar(rawDist);
    const dist = THREE.MathUtils.clamp(rawDist, Math.abs(l1 - l2) + 0.005, l1 + l2 - 0.005);

    const pole = bendPoleWorld.clone().addScaledVector(u, -bendPoleWorld.dot(u));
    if (pole.lengthSq() < 1e-5) {
      return;
    }
    pole.normalize();

    const along = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
    const out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
    const midPos = rootPos.clone().addScaledVector(u, along).addScaledVector(pole, out);

    this.orientBoneByFrame(upperName, midPos.clone().sub(rootPos).normalize(), pole);
    this.orientBoneByFrame(lowerName, targetWorld.clone().sub(midPos).normalize(), pole);
  }

  private orientHand(
    handBoneName: CanonBone,
    handPose: HandGripMode,
    handY: number,
    foreDir: THREE.Vector3,
    chestFwd: THREE.Vector3,
    sideOut: THREE.Vector3,
  ): void {
    if (handPose === 'open' && handY < 0.16) {
      const flatFwd = new THREE.Vector3(chestFwd.x, 0, chestFwd.z);
      if (flatFwd.lengthSq() < 1e-4) {
        flatFwd.set(0, 0, 1);
      }
      flatFwd.normalize();
      this.orientBoneByFrame(handBoneName, flatFwd, new THREE.Vector3(0, -1, 0));
      return;
    }
    if (handPose === 'grip') {
      const palmIn = sideOut
        .clone()
        .negate()
        .multiplyScalar(0.65)
        .addScaledVector(chestFwd, 0.5)
        .normalize();
      this.orientBoneByFrame(handBoneName, foreDir, palmIn);
      return;
    }
    const handRest = this.rest.get(handBoneName);
    if (handRest) {
      handRest.bone.quaternion.copy(handRest.restLocalQ);
      handRest.bone.updateMatrixWorld(false);
    }
  }

  applyPose(
    pose: Pose,
    breathFill: number,
    handPose: HandGripMode,
    rideTargets?: RideIKTargets,
  ): void {
    const hips = this.bones.get('hips');
    if (!hips || !hips.parent) {
      return;
    }

    const sc = this.scaleRatio;
    const pelvisW = new THREE.Vector3(
      pose.pelvis[0] * sc,
      rideTargets ? rideTargets.saddleTopY + 0.045 * sc : pose.pelvis[1] * sc,
      pose.pelvis[2] * sc,
    );
    const spineUp = toV3(pose.chest).sub(toV3(pose.pelvis)).normalize();
    const hipsLeft = toV3(pose.hip_l).sub(toV3(pose.hip_r));
    hipsLeft.addScaledVector(spineUp, -hipsLeft.dot(spineUp)).normalize();
    const hipsFwd = new THREE.Vector3().crossVectors(hipsLeft, spineUp).normalize();

    hips.parent.updateWorldMatrix(true, false);
    const invParentM = new THREE.Matrix4().copy(hips.parent.matrixWorld).invert();
    hips.position.copy(pelvisW).applyMatrix4(invParentM);
    this.orientBoneByFrame('hips', spineUp, hipsFwd);

    const shLeft = toV3(pose.shoulder_l).sub(toV3(pose.shoulder_r));
    shLeft.addScaledVector(spineUp, -shLeft.dot(spineUp)).normalize();
    const chestFwd = new THREE.Vector3().crossVectors(shLeft, spineUp).normalize();

    const breathTilt = (breathFill - 0.5) * 0.04;
    const midFwd = hipsFwd.clone().lerp(chestFwd, 0.5).normalize();
    const upperUp = spineUp.clone().addScaledVector(chestFwd, -breathTilt).normalize();
    this.orientBoneByFrame('spine', spineUp, midFwd);
    this.orientBoneByFrame('spine1', upperUp, chestFwd);
    this.orientBoneByFrame('spine2', upperUp, chestFwd);

    const spine2 = this.bones.get('spine2');
    if (spine2) {
      const bScale = 1 + breathFill * 0.032;
      spine2.scale.set(bScale, 1, bScale);
    }

    const headDir = toV3(pose.head).sub(toV3(pose.chest)).normalize();
    const headFwd = new THREE.Vector3().crossVectors(shLeft, headDir).normalize();
    const neckDir = upperUp.clone().lerp(headDir, 0.5).normalize();
    this.orientBoneByFrame('neck', neckDir, headFwd);
    this.orientBoneByFrame('head', headDir, headFwd);

    const solveArm = (isLeft: boolean) => {
      const sh = toV3(isLeft ? pose.shoulder_l : pose.shoulder_r);
      const el = toV3(isLeft ? pose.elbow_l : pose.elbow_r);
      const ha = toV3(isLeft ? pose.hand_l : pose.hand_r);
      const upperDir = el.clone().sub(sh).normalize();
      const foreDir = ha.clone().sub(el).normalize();

      const clav = this.bones.get(isLeft ? 'shoulderL' : 'shoulderR');
      const clavRest = this.rest.get(isLeft ? 'shoulderL' : 'shoulderR');
      if (clav && clavRest) {
        clav.quaternion.copy(clavRest.restLocalQ);
        clav.updateMatrixWorld(false);
      }

      const sideOut = isLeft ? shLeft.clone() : shLeft.clone().negate();
      const chord = ha.clone().sub(sh);
      const chordN = chord.lengthSq() > 1e-5 ? chord.clone().normalize() : upperDir;
      const elOff = el.clone().sub(sh);
      const rawBend = elOff.clone().addScaledVector(chordN, -elOff.dot(chordN));
      const fallbackPole = chestFwd
        .clone()
        .multiplyScalar(-0.82)
        .addScaledVector(sideOut, 0.45)
        .addScaledVector(spineUp, -0.3)
        .normalize();
      const elPole =
        rawBend.length() > 0.04
          ? rawBend.normalize().lerp(fallbackPole, 0.25).normalize()
          : fallbackPole;

      const handBoneName: CanonBone = isLeft ? 'handL' : 'handR';
      if (rideTargets) {
        const barTarget = (isLeft ? rideTargets.barL : rideTargets.barR)
          .clone()
          .addScaledVector(chestFwd, -0.036)
          .add(new THREE.Vector3(0, 0.022, 0));
        const rideElPole = chestFwd
          .clone()
          .multiplyScalar(-0.75)
          .addScaledVector(sideOut, 0.55)
          .addScaledVector(spineUp, -0.35)
          .normalize();
        this.solveTwoBoneIK(
          isLeft ? 'armL' : 'armR',
          isLeft ? 'foreArmL' : 'foreArmR',
          barTarget,
          rideElPole,
        );
        const gripDir = chestFwd
          .clone()
          .multiplyScalar(0.85)
          .add(new THREE.Vector3(0, -0.52, 0))
          .normalize();
        this.orientBoneByFrame(handBoneName, gripDir, new THREE.Vector3(0, -1, 0));
      } else {
        this.orientBoneByFrame(isLeft ? 'armL' : 'armR', upperDir, elPole);
        this.orientBoneByFrame(isLeft ? 'foreArmL' : 'foreArmR', foreDir, elPole);
        this.orientHand(handBoneName, handPose, ha.y, foreDir, chestFwd, sideOut);
      }
    };
    solveArm(true);
    solveArm(false);

    const solveLeg = (isLeft: boolean) => {
      const hip = toV3(isLeft ? pose.hip_l : pose.hip_r);
      const knee = toV3(isLeft ? pose.knee_l : pose.knee_r);
      const ankle = toV3(isLeft ? pose.ankle_l : pose.ankle_r);
      const toe = toV3(isLeft ? pose.toe_l : pose.toe_r);
      const thighDir = knee.clone().sub(hip).normalize();
      const shinDir = ankle.clone().sub(knee).normalize();
      const footDir = toe.clone().sub(ankle).normalize();

      const sideOut = isLeft ? hipsLeft.clone() : hipsLeft.clone().negate();
      const chord = ankle.clone().sub(hip);
      const chordN = chord.lengthSq() > 1e-5 ? chord.clone().normalize() : thighDir;
      const knOff = knee.clone().sub(hip);
      const rawKnee = knOff.clone().addScaledVector(chordN, -knOff.dot(chordN));
      const kneePole =
        rawKnee.length() > 0.03
          ? rawKnee.normalize()
          : hipsFwd.clone().addScaledVector(sideOut, 0.12).normalize();

      if (rideTargets) {
        const ped = isLeft ? rideTargets.pedL : rideTargets.pedR;
        const ankleTarget = ped.clone().add(new THREE.Vector3(-0.03 * sc, this.solePad + 0.008, 0));
        const rideKneePole = hipsFwd.clone().addScaledVector(sideOut, 0.12).normalize();
        this.solveTwoBoneIK(
          isLeft ? 'upLegL' : 'upLegR',
          isLeft ? 'legL' : 'legR',
          ankleTarget,
          rideKneePole,
        );
        this.orientBoneByFrame(
          isLeft ? 'footL' : 'footR',
          new THREE.Vector3(1, -0.08, 0).normalize(),
          new THREE.Vector3(0, 1, 0),
        );
      } else {
        this.orientBoneByFrame(isLeft ? 'upLegL' : 'upLegR', thighDir, kneePole);
        this.orientBoneByFrame(isLeft ? 'legL' : 'legR', shinDir, kneePole);
        this.orientBoneByFrame(isLeft ? 'footL' : 'footR', footDir, shinDir.clone().negate());
      }
    };
    solveLeg(true);
    solveLeg(false);

    const curl = CoachRig.handCurlAmount(handPose);
    for (const f of this.fingerBones) {
      f.bone.quaternion.copy(f.restQ);
      const segWeight = f.seg === 2 ? 1.15 : 0.85;
      f.bone.quaternion.multiply(this._q.setFromAxisAngle(f.axis, curl * f.curlSign * segWeight));
    }

    this.root.updateMatrixWorld(true);
    if (!rideTargets) {
      let minContactY = Infinity;
      const checks: ReadonlyArray<readonly [CanonBone, number]> = [
        ['footL', this.solePad],
        ['footR', this.solePad],
        ['toeL', this.solePad * 0.45],
        ['toeR', this.solePad * 0.45],
        ['handL', 0.032],
        ['handR', 0.032],
        ['midL', 0.022],
        ['midR', 0.022],
      ];
      const tmp = new THREE.Vector3();
      for (const [cn, pad] of checks) {
        const b = this.bones.get(cn);
        if (!b) {
          continue;
        }
        b.getWorldPosition(tmp);
        minContactY = Math.min(minContactY, tmp.y - pad);
      }
      if (Number.isFinite(minContactY)) {
        const lift = Math.max(0, Skeleton.floorClearance(pose, null) * sc);
        const dy = lift - minContactY;
        const shiftedW = pelvisW.clone();
        shiftedW.y += dy;
        hips.position.copy(shiftedW).applyMatrix4(invParentM);
        this.root.updateMatrixWorld(true);
      }
    }
  }

  getCanonPos(name: CanonBone, out = new THREE.Vector3()): THREE.Vector3 {
    const b = this.bones.get(name);
    if (b) {
      b.getWorldPosition(out);
    }
    return out;
  }

  /** Returns the world center inside the closed palm and the pinky-to-index handle axis. */
  getPalmFrame(isLeft: boolean): {
    readonly center: THREE.Vector3;
    readonly barAxis: THREE.Vector3;
  } {
    const wrist = this.getCanonPos(isLeft ? 'handL' : 'handR');
    const mid = this.bones.has(isLeft ? 'midL' : 'midR')
      ? this.getCanonPos(isLeft ? 'midL' : 'midR')
      : wrist.clone().add(new THREE.Vector3(0, 0.05, 0));
    const idx = this.bones.has(isLeft ? 'idxL' : 'idxR')
      ? this.getCanonPos(isLeft ? 'idxL' : 'idxR')
      : null;
    const pnk = this.bones.has(isLeft ? 'pnkL' : 'pnkR')
      ? this.getCanonPos(isLeft ? 'pnkL' : 'pnkR')
      : null;

    const handDir = mid.clone().sub(wrist);
    const handLen = Math.max(0.03, handDir.length());
    handDir.divideScalar(handLen);

    let barAxis = new THREE.Vector3(1, 0, 0);
    if (idx && pnk) {
      const diff = idx.clone().sub(pnk);
      if (diff.lengthSq() > 1e-5) {
        barAxis = diff.normalize();
      }
    }

    // Palm inward normal: cross(handDir, barAxis) points out of palm on one side and into palm on the other.
    const palmIn = new THREE.Vector3().crossVectors(handDir, barAxis);
    if (!isLeft) {
      palmIn.negate();
    }
    if (palmIn.lengthSq() > 1e-5) {
      palmIn.normalize();
    } else {
      palmIn.set(0, -1, 0);
    }

    const center = wrist
      .clone()
      .addScaledVector(handDir, handLen * 0.72)
      .addScaledVector(palmIn, 0.022);
    return { center, barAxis };
  }
}
