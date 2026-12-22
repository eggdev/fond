import type {
  JointName,
  MotionClip,
  Pose,
  PropScene,
  Vec3,
} from '@repo/workout/types/mannequin-core';
import type { ClipFraming } from '@repo/workout/types/mannequin-render';
import * as StageMotion from '@repo/workout/ui/art-stage-motion';
import * as PropsShapes from '@repo/workout/ui/mannequin-props-shapes';
import * as Vec from '@repo/workout/ui/mannequin-vec';

export const JOINT_ORDER: ReadonlyArray<JointName> = [
  'pelvis',
  'chest',
  'head',
  'shoulder_l',
  'elbow_l',
  'hand_l',
  'shoulder_r',
  'elbow_r',
  'hand_r',
  'hip_l',
  'knee_l',
  'ankle_l',
  'toe_l',
  'hip_r',
  'knee_r',
  'ankle_r',
  'toe_r',
];

export function orthogonalUnit(v: Vec3, axis: Vec3, fallback: Vec3): Vec3 {
  const ortho = Vec.sub(v, Vec.scale(axis, Vec.dot(v, axis)));
  return Vec.normalize(ortho) ?? fallback;
}

export function computeFootBasis(
  pose: Pose,
  side: 'l' | 'r',
): { readonly up: Vec3; readonly right: Vec3 } {
  const ankle = pose[side === 'l' ? 'ankle_l' : 'ankle_r'];
  const toe = pose[side === 'l' ? 'toe_l' : 'toe_r'];
  const knee = pose[side === 'l' ? 'knee_l' : 'knee_r'];
  const fwd = Vec.normalize(Vec.sub(toe, ankle)) ?? [1, 0, 0];
  const shin = Vec.sub(knee, ankle);
  const up = orthogonalUnit(shin, fwd, [0, 1, 0]);
  const right = Vec.normalize(Vec.cross(up, fwd)) ?? [0, 0, 1];
  return { up, right };
}

export function extractPropArrays(
  pose: Pose,
  scene: PropScene | null,
  torsoRight: Vec3,
): {
  readonly centers: Float32Array;
  readonly handles: Float32Array;
  readonly axes: Float32Array;
} {
  const centers = new Float32Array(8);
  const handles = new Float32Array(8);
  const axes = new Float32Array(8);
  if (!scene || scene.props.length === 0) {
    return { centers, handles, axes };
  }

  const shapes = PropsShapes.propShapes(scene, pose);
  const handSpan = Vec.sub(pose.hand_r, pose.hand_l);
  let slot = 0;

  for (let i = 0; i < shapes.length && slot < 2; i += 1) {
    const s = shapes[i];
    if (!s) {
      continue;
    }
    if (s.shape === 'arch') {
      const upDir = Vec.normalize(Vec.sub(s.hand, s.bell)) ?? [0, 1, 0];
      const gripRef = Vec.length(handSpan) > 0.08 ? handSpan : torsoRight;
      const rightAxis = orthogonalUnit(gripRef, upDir, torsoRight);
      const base = slot * 4;
      centers.set([s.bell[0], s.bell[1], s.bell[2], s.r], base);
      handles.set([s.hand[0], s.hand[1], s.hand[2], s.half], base);
      axes.set([rightAxis[0], rightAxis[1], rightAxis[2], 1], base);
      slot += 1;
    } else if (s.shape === 'line' && s.group?.startsWith('dumbbell_')) {
      const mid = Vec.lerpVec(s.a, s.b, 0.5);
      const diff = Vec.sub(s.b, s.a);
      const halfLen = Math.max(0.1, Vec.length(diff) * 0.5);
      const axis = Vec.normalize(diff) ?? torsoRight;
      const base = slot * 4;
      centers.set([mid[0], mid[1], mid[2], 0.058], base);
      handles.set([mid[0], mid[1], mid[2], halfLen], base);
      axes.set([axis[0], axis[1], axis[2], 2], base);
      slot += 1;
    }
  }
  return { centers, handles, axes };
}

export function buildPerspectiveCamera(
  pose: Pose,
  framing: ClipFraming | null,
  hasProps: boolean,
  yawDeg: number,
  pitchDeg: number,
  aspect: number,
  isGhost: boolean,
) {
  const yaw = Vec.rad(yawDeg);
  const pitch = Vec.rad(pitchDeg);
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
  let propHeadroom = 0.07;
  if (hasProps) {
    propHeadroom = rawHigh > 1.86 ? 0.08 : 0.15;
  }
  const worldHigh = isGhost ? Math.max(1.76, rawHigh) + 0.08 : rawHigh + propHeadroom;
  const worldLow = Math.min(-0.07, (framing?.lo ?? -0.05) - 0.03);
  const spanY = Math.max(isGhost ? 1.84 : 0.92, worldHigh - worldLow);
  const spanX = Math.max(isGhost ? 1.2 : 0.96, (framing?.maxSpanX ?? 1.02) + 0.26);

  const topReserve = isGhost ? 0.08 : 0.165;
  const bottomReserve = 0.055;
  const usableV = Math.max(0.48, 1 - topReserve - bottomReserve);
  const distV = (spanY * 0.5) / (tanHalfFov * usableV * 0.98);
  const distH = (spanX * 0.5) / (tanHalfFov * Math.max(0.55, aspect) * 0.88);
  const camDist = Math.max(distV, distH, isGhost ? 2.85 : 2.05);

  const shiftUpM = (topReserve - bottomReserve) * 0.5 * (2 * camDist * tanHalfFov);
  const target: Vec3 = [anchorX, (worldHigh + worldLow) * 0.5 + shiftUpM, anchorZ];
  const camPos = Vec.add(target, Vec.scale(toCam, camDist));

  return { camPos, camFwd, camRight, camUp, tanHalfFov, anchorX, anchorZ };
}

export function sampleWorldTrailBuffer(
  clip: MotionClip,
  seconds: number,
): {
  readonly buf: Float32Array;
  readonly count: number;
} {
  const count = 16;
  const dt = 0.044;
  const buf = new Float32Array(count * 4);
  let prevWorld: Vec3 | null = null;
  let prevPose: Pose | undefined;

  for (let i = 0; i < count; i += 1) {
    const backIdx = count - 1 - i;
    const sampleS = Math.max(0, seconds - backIdx * dt);
    const mapped = StageMotion.remapClipSeconds(clip, sampleS);
    const pose = clip.poseAt(mapped.clipT);
    const scene = clip.sceneAt(mapped.clipT);
    const focal = StageMotion.resolveKineticFocalPoint(pose, scene, prevPose);
    const speedMps = prevWorld ? Vec.length(Vec.sub(focal, prevWorld)) / dt : 0.45;
    const speed01 = Vec.clamp(speedMps / 3.2, 0.14, 1);
    prevWorld = focal;
    prevPose = pose;
    buf[i * 4] = focal[0];
    buf[i * 4 + 1] = focal[1];
    buf[i * 4 + 2] = focal[2];
    buf[i * 4 + 3] = speed01;
  }
  return { buf, count };
}
