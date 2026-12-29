import type { MotionClip, Pose, PropScene, Vec3 } from '@repo/workout/types/mannequin-core';
import type { ClipFraming } from '@repo/workout/types/mannequin-render';
import * as StageMotion from '@repo/workout/ui/art-stage-motion';
import * as PropsShapes from '@repo/workout/ui/mannequin-props-shapes';
import * as Vec from '@repo/workout/ui/mannequin-vec';

export type PerspectiveCamera3D = {
  readonly camPos: Vec3;
  readonly camFwd: Vec3;
  readonly camRight: Vec3;
  readonly camUp: Vec3;
  readonly tanHalfFov: number;
  readonly aspect: number;
  readonly anchorX: number;
  readonly anchorZ: number;
  readonly viewProj: Float32Array;
};

export function buildPerspectiveCamera(
  pose: Pose,
  framing: ClipFraming | null,
  hasProps: boolean,
  yawDeg: number,
  pitchDeg: number,
  aspect: number,
  isGhost: boolean,
  zoomScale = 1,
): PerspectiveCamera3D {
  const safeAspect = Math.max(0.4, aspect);
  const yaw = Vec.rad(yawDeg);
  const pitch = Vec.rad(Vec.clamp(pitchDeg, -32, 58));
  const toCam: Vec3 = [
    Math.sin(yaw) * Math.cos(pitch),
    Math.sin(pitch),
    Math.cos(yaw) * Math.cos(pitch),
  ];
  const camFwd: Vec3 = [-toCam[0], -toCam[1], -toCam[2]];
  const camRight: Vec3 = [Math.cos(yaw), 0, -Math.sin(yaw)];
  const camUp: Vec3 = Vec.normalize(Vec.cross(camRight, camFwd)) ?? [0, 1, 0];

  const tanHalfFov = Math.tan(Vec.rad(16.5));
  const anchorX = framing?.anchorX ?? pose.pelvis[0];
  const anchorZ = framing?.anchorZ ?? pose.pelvis[2];
  const rawHigh = framing?.hi ?? 1.74;
  let propHeadroom = 0.05;
  if (hasProps) {
    propHeadroom = rawHigh > 1.86 ? 0.06 : 0.1;
  }
  const worldHigh = isGhost ? Math.max(1.76, rawHigh) + 0.08 : rawHigh + propHeadroom;
  const worldLow = Math.min(-0.05, (framing?.lo ?? -0.04) - 0.02);
  const spanY = Math.max(isGhost ? 1.84 : 0.92, worldHigh - worldLow);
  const spanX = Math.max(isGhost ? 1.2 : 0.92, (framing?.maxSpanX ?? 0.98) + 0.22);

  const topReserve = isGhost ? 0.08 : 0.085;
  const bottomReserve = 0.055;
  const usableV = Math.max(0.52, 1 - topReserve - bottomReserve);
  const distV = (spanY * 0.5) / (tanHalfFov * usableV * 1.02);
  const distH = (spanX * 0.5) / (tanHalfFov * Math.max(0.55, safeAspect) * 0.92);
  const baseDist = Math.max(distV, distH, isGhost ? 2.85 : 1.92);
  const camDist = baseDist / Vec.clamp(zoomScale, 0.55, 2.45);

  const shiftUpM = (topReserve - bottomReserve) * 0.5 * (2 * baseDist * tanHalfFov);
  const target: Vec3 = [anchorX, (worldHigh + worldLow) * 0.5 + shiftUpM, anchorZ];
  const camPos = Vec.add(target, Vec.scale(toCam, camDist));

  // Column-major 4x4 perspective view-projection matrix aligned exact-pixel with CUT3D_BG_FRAG_GLSL
  const near = 0.25;
  const far = 18;
  const sx = 1 / (safeAspect * tanHalfFov);
  const sy = 1 / tanHalfFov;
  const a = (far + near) / (far - near);
  const b = (-2 * far * near) / (far - near);

  const viewProj = new Float32Array(16);
  viewProj[0] = sx * camRight[0];
  viewProj[1] = sy * camUp[0];
  viewProj[2] = a * camFwd[0];
  viewProj[3] = camFwd[0];

  viewProj[4] = sx * camRight[1];
  viewProj[5] = sy * camUp[1];
  viewProj[6] = a * camFwd[1];
  viewProj[7] = camFwd[1];

  viewProj[8] = sx * camRight[2];
  viewProj[9] = sy * camUp[2];
  viewProj[10] = a * camFwd[2];
  viewProj[11] = camFwd[2];

  const dotRC = Vec.dot(camRight, camPos);
  const dotUC = Vec.dot(camUp, camPos);
  const dotFC = Vec.dot(camFwd, camPos);
  viewProj[12] = -sx * dotRC;
  viewProj[13] = -sy * dotUC;
  viewProj[14] = -a * dotFC + b;
  viewProj[15] = -dotFC;

  return {
    camPos,
    camFwd,
    camRight,
    camUp,
    tanHalfFov,
    aspect: safeAspect,
    anchorX,
    anchorZ,
    viewProj,
  };
}

/** Up to 6 floor contact & cast shadow emitters: vec4(x, z, falloff, weight). */
export function buildFloorShadowPoints(pose: Pose, scene: PropScene | null): Float32Array {
  const buf = new Float32Array(24);
  const setSlot = (idx: number, x: number, z: number, falloff: number, weight: number) => {
    const off = idx * 4;
    buf[off] = x;
    buf[off + 1] = z;
    buf[off + 2] = falloff;
    buf[off + 3] = Vec.clamp(weight, 0, 1);
  };

  const footL = Vec.lerpVec(pose.ankle_l, pose.toe_l, 0.5);
  const footR = Vec.lerpVec(pose.ankle_r, pose.toe_r, 0.5);
  setSlot(0, footL[0], footL[2], 7.4, 0.86 * Math.exp(-Math.max(0, footL[1] - 0.03) * 4.6));
  setSlot(1, footR[0], footR[2], 7.4, 0.86 * Math.exp(-Math.max(0, footR[1] - 0.03) * 4.6));
  setSlot(
    2,
    pose.pelvis[0],
    pose.pelvis[2],
    2.9,
    0.46 * Math.exp(-Math.max(0, pose.pelvis[1] - 0.25) * 0.65),
  );

  const handNearL = Math.exp(-Math.max(0, pose.hand_l[1] - 0.04) * 3.8);
  const handNearR = Math.exp(-Math.max(0, pose.hand_r[1] - 0.04) * 3.8);
  setSlot(3, pose.hand_l[0], pose.hand_l[2], 6.8, 0.72 * handNearL);
  setSlot(4, pose.hand_r[0], pose.hand_r[2], 6.8, 0.72 * handNearR);

  if (scene && scene.props.length > 0) {
    for (const s of PropsShapes.propShapes(scene, pose)) {
      if (s.shape === 'ball') {
        setSlot(5, s.c[0], s.c[2], 6.2, 0.68 * Math.exp(-Math.max(0, s.c[1] - s.r) * 2.4));
        break;
      }
      if (s.shape === 'cylinder') {
        const mid = Vec.lerpVec(s.a, s.b, 0.5);
        setSlot(5, mid[0], mid[2], 3.4, 0.55);
        break;
      }
    }
  }
  return buf;
}

export function sampleTrailingEchoPoses(
  clip: MotionClip,
  seconds: number,
  count: number,
): ReadonlyArray<Pose> {
  const safeCount = Math.min(4, Math.max(0, Math.round(count)));
  if (safeCount === 0) {
    return [];
  }
  const poses: Pose[] = [];
  const stepS = 0.055;
  for (let i = 1; i <= safeCount; i += 1) {
    const sampleS = Math.max(0, seconds - i * stepS);
    const mapped = StageMotion.remapClipSeconds(clip, sampleS);
    poses.push(clip.poseAt(mapped.clipT));
  }
  return poses;
}
