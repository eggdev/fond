import type { Pose, Vec2 } from '@repo/workout/types/mannequin-core';
import type { StageDrawingContext } from '@repo/workout/ui/art-stage-context';
import type { StageProjection, StageThemeColors } from '@repo/workout/ui/art-stage-env';

type LimbTonePalette = {
  readonly hi: string;
  readonly core: string;
  readonly sh: string;
  readonly rim: string;
};

function toneForDepth(isNear: boolean, colors: StageThemeColors): LimbTonePalette {
  return isNear
    ? {
        hi: colors.nearHighlight,
        core: colors.nearCore,
        sh: colors.nearShadow,
        rim: colors.rimStroke,
      }
    : {
        hi: colors.farHighlight,
        core: colors.farCore,
        sh: colors.farShadow,
        rim: colors.rimStroke,
      };
}

export function makeCylinderGrad(
  ctx: StageDrawingContext,
  a: Vec2,
  b: Vec2,
  halfWidthPx: number,
  hi: string,
  core: string,
  sh: string,
): CanvasGradient {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const midX = (a[0] + b[0]) / 2;
  const midY = (a[1] + b[1]) / 2;
  const sign = nx * -0.56 + ny * -0.82 >= 0 ? 1 : -1;
  const r = Math.max(2, halfWidthPx);
  const grad = ctx.createLinearGradient(
    midX + nx * r * sign,
    midY + ny * r * sign,
    midX - nx * r * sign,
    midY - ny * r * sign,
  );
  grad.addColorStop(0, hi);
  grad.addColorStop(0.42, core);
  grad.addColorStop(0.86, sh);
  grad.addColorStop(1, core);
  return grad;
}

export function traceTaperedSegment(
  ctx: StageDrawingContext,
  a: Vec2,
  b: Vec2,
  rA: number,
  rMid: number,
  rB: number,
  midBias = 0.36,
): void {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy);
  if (len < 0.75) {
    ctx.beginPath();
    ctx.arc(a[0], a[1], Math.max(rA, rB), 0, Math.PI * 2);
    return;
  }
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  const angle = Math.atan2(dy, dx);

  const mx = a[0] + dx * midBias;
  const my = a[1] + dy * midBias;
  const ctrlScale = 1.06;

  const aL: Vec2 = [a[0] + nx * rA, a[1] + ny * rA];
  const mL: Vec2 = [mx + nx * rMid * ctrlScale, my + ny * rMid * ctrlScale];
  const bL: Vec2 = [b[0] + nx * rB, b[1] + ny * rB];

  const mR: Vec2 = [mx - nx * rMid * ctrlScale, my - ny * rMid * ctrlScale];
  const aR: Vec2 = [a[0] - nx * rA, a[1] - ny * rA];

  ctx.beginPath();
  ctx.moveTo(aL[0], aL[1]);
  ctx.quadraticCurveTo(mL[0], mL[1], bL[0], bL[1]);
  ctx.arc(b[0], b[1], rB, angle + Math.PI / 2, angle - Math.PI / 2, true);
  ctx.quadraticCurveTo(mR[0], mR[1], aR[0], aR[1]);
  ctx.arc(a[0], a[1], rA, angle - Math.PI / 2, angle + Math.PI / 2, true);
  ctx.closePath();
}

function traceAthleticFoot(
  ctx: StageDrawingContext,
  knee: Vec2,
  ankle: Vec2,
  toe: Vec2,
  scale: number,
  extraPx: number,
): void {
  const dx = toe[0] - ankle[0];
  const dy = toe[1] - ankle[1];
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const n1: Vec2 = [-uy, ux];
  const shinX = knee[0] - ankle[0];
  const shinY = knee[1] - ankle[1];
  const shinDot = shinX * n1[0] + shinY * n1[1];
  let up: Vec2 = n1[1] <= 0 ? n1 : [uy, -ux];
  if (Math.abs(shinDot) > 0.5) {
    up = shinDot >= 0 ? n1 : [uy, -ux];
  }

  const heelR = Math.max(2.5, scale * 0.032 + extraPx);
  const instepR = Math.max(2, scale * 0.034 + extraPx);
  const toeR = Math.max(1.8, scale * 0.019 + extraPx);
  const soleDrop = Math.max(1.5, scale * 0.018 + extraPx);

  const heelBack: Vec2 = [
    ankle[0] - ux * heelR * 0.85,
    ankle[1] - uy * heelR * 0.85 + soleDrop * 0.4,
  ];
  const soleHeel: Vec2 = [
    ankle[0] - ux * heelR * 0.45 - up[0] * soleDrop,
    ankle[1] - uy * heelR * 0.45 - up[1] * soleDrop,
  ];
  const soleToe: Vec2 = [
    toe[0] + ux * toeR * 0.55 - up[0] * (soleDrop * 0.7),
    toe[1] + uy * toeR * 0.55 - up[1] * (soleDrop * 0.7),
  ];
  const toeTip: Vec2 = [
    toe[0] + ux * toeR * 0.85 + up[0] * toeR * 0.35,
    toe[1] + uy * toeR * 0.85 + up[1] * toeR * 0.35,
  ];
  const instep: Vec2 = [
    ankle[0] * 0.58 + toe[0] * 0.42 + up[0] * instepR,
    ankle[1] * 0.58 + toe[1] * 0.42 + up[1] * instepR,
  ];
  const collar: Vec2 = [ankle[0] + up[0] * heelR * 0.85, ankle[1] + up[1] * heelR * 0.85];

  ctx.beginPath();
  ctx.moveTo(collar[0], collar[1]);
  ctx.quadraticCurveTo(heelBack[0], heelBack[1], soleHeel[0], soleHeel[1]);
  ctx.lineTo(soleToe[0], soleToe[1]);
  ctx.quadraticCurveTo(toeTip[0], toeTip[1], instep[0], instep[1]);
  ctx.quadraticCurveTo(collar[0], collar[1], collar[0], collar[1]);
  ctx.closePath();
}

/**
 * Paints an entire anatomical leg (thigh -> knee -> gastrocnemius calf -> planted foot)
 * in a two-pass silhouette-then-volume sequence so there are ZERO dark capsule rings
 * bisecting the knee or ankle.
 */
export function paintAnatomicalLeg(
  ctx: StageDrawingContext,
  pose: Pose,
  side: 'l' | 'r',
  isNear: boolean,
  proj: StageProjection,
  colors: StageThemeColors,
): void {
  const hip = proj.worldToPx(pose[side === 'l' ? 'hip_l' : 'hip_r']);
  const knee = proj.worldToPx(pose[side === 'l' ? 'knee_l' : 'knee_r']);
  const ankle = proj.worldToPx(pose[side === 'l' ? 'ankle_l' : 'ankle_r']);
  const toe = proj.worldToPx(pose[side === 'l' ? 'toe_l' : 'toe_r']);
  const s = proj.scale;
  const tone = toneForDepth(isNear, colors);

  const rHip = Math.max(3, s * 0.072);
  const rQuad = Math.max(2.8, s * 0.066);
  const rKnee = Math.max(2.4, s * 0.046);
  const rCalf = Math.max(2.5, s * 0.052);
  const rAnkle = Math.max(2, s * 0.03);
  const rimPad = 1.25;

  ctx.save();
  // Pass 1: Continuous outer silhouette rim (merges thigh, knee, calf, and foot seamlessly)
  ctx.fillStyle = tone.rim;
  traceTaperedSegment(ctx, hip, knee, rHip + rimPad, rQuad + rimPad, rKnee + rimPad, 0.42);
  ctx.fill();
  traceTaperedSegment(ctx, knee, ankle, rKnee + rimPad, rCalf + rimPad, rAnkle + rimPad, 0.3);
  ctx.fill();
  traceAthleticFoot(ctx, knee, ankle, toe, s, rimPad);
  ctx.fill();

  // Pass 2: Seamless cylindrical muscle shading without internal joint seam outlines
  ctx.fillStyle = makeCylinderGrad(ctx, hip, knee, rHip, tone.hi, tone.core, tone.sh);
  traceTaperedSegment(ctx, hip, knee, rHip, rQuad, rKnee, 0.42);
  ctx.fill();

  ctx.fillStyle = makeCylinderGrad(ctx, knee, ankle, rCalf, tone.hi, tone.core, tone.sh);
  traceTaperedSegment(ctx, knee, ankle, rKnee, rCalf, rAnkle, 0.3);
  ctx.fill();

  ctx.fillStyle = makeCylinderGrad(ctx, ankle, toe, rAnkle * 1.15, tone.hi, tone.core, tone.sh);
  traceAthleticFoot(ctx, knee, ankle, toe, s, 0);
  ctx.fill();

  if (colors.jointDot !== null) {
    ctx.fillStyle = colors.jointDot;
    for (const pt of [hip, knee, ankle]) {
      ctx.beginPath();
      ctx.arc(pt[0], pt[1], 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/**
 * Paints an entire anatomical arm (deltoid -> upper arm -> elbow -> forearm -> sculpted hand)
 * seamlessly without wooden-doll elbow seam rings.
 */
export function paintAnatomicalArm(
  ctx: StageDrawingContext,
  pose: Pose,
  side: 'l' | 'r',
  isNear: boolean,
  proj: StageProjection,
  colors: StageThemeColors,
): void {
  const shoulder = proj.worldToPx(pose[side === 'l' ? 'shoulder_l' : 'shoulder_r']);
  const elbow = proj.worldToPx(pose[side === 'l' ? 'elbow_l' : 'elbow_r']);
  const hand = proj.worldToPx(pose[side === 'l' ? 'hand_l' : 'hand_r']);
  const s = proj.scale;
  const tone = toneForDepth(isNear, colors);

  const rDeltoid = Math.max(2.6, s * 0.055);
  const rBicep = Math.max(2.3, s * 0.045);
  const rElbow = Math.max(2, s * 0.036);
  const rForearm = Math.max(2.1, s * 0.041);
  const rWrist = Math.max(1.7, s * 0.026);
  const rHand = Math.max(2.1, s * 0.033);
  const rimPad = 1.2;

  ctx.save();
  // Pass 1: Continuous outer silhouette rim
  ctx.fillStyle = tone.rim;
  traceTaperedSegment(
    ctx,
    shoulder,
    elbow,
    rDeltoid + rimPad,
    rBicep + rimPad,
    rElbow + rimPad,
    0.38,
  );
  ctx.fill();
  traceTaperedSegment(ctx, elbow, hand, rElbow + rimPad, rForearm + rimPad, rWrist + rimPad, 0.28);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(hand[0], hand[1], rHand + rimPad, 0, Math.PI * 2);
  ctx.fill();

  // Pass 2: Volumetric shading
  ctx.fillStyle = makeCylinderGrad(ctx, shoulder, elbow, rDeltoid, tone.hi, tone.core, tone.sh);
  traceTaperedSegment(ctx, shoulder, elbow, rDeltoid, rBicep, rElbow, 0.38);
  ctx.fill();

  ctx.fillStyle = makeCylinderGrad(ctx, elbow, hand, rForearm, tone.hi, tone.core, tone.sh);
  traceTaperedSegment(ctx, elbow, hand, rElbow, rForearm, rWrist, 0.28);
  ctx.fill();

  const handGrad = ctx.createRadialGradient(
    hand[0] - rHand * 0.32,
    hand[1] - rHand * 0.32,
    rHand * 0.1,
    hand[0],
    hand[1],
    rHand * 1.1,
  );
  handGrad.addColorStop(0, tone.hi);
  handGrad.addColorStop(0.55, tone.core);
  handGrad.addColorStop(1, tone.sh);
  ctx.fillStyle = handGrad;
  ctx.beginPath();
  ctx.arc(hand[0], hand[1], rHand, 0, Math.PI * 2);
  ctx.fill();

  if (colors.jointDot !== null) {
    ctx.fillStyle = colors.jointDot;
    for (const pt of [shoulder, elbow]) {
      ctx.beginPath();
      ctx.arc(pt[0], pt[1], 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}
