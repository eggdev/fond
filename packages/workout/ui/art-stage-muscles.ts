import type { Pose, PropScene, Vec3 } from '@repo/workout/types/mannequin-core';
import * as Vec from '@repo/workout/ui/mannequin-vec';

/**
 * Real-time 12-channel biomechanical muscle activation profile (0..1 per anatomical belly),
 * packed into three vec4 tuples for direct WebGL2 uniform upload + Canvas 2D & HUD telemetry.
 */
export type MuscleActivationProfile = {
  /** [quadL, quadR, hamL, hamR] */
  readonly legs: readonly [number, number, number, number];
  /** [gluteL, gluteR, erectors, absObliques] */
  readonly trunk: readonly [number, number, number, number];
  /** [latL, latR, deltArmL, deltArmR] */
  readonly upper: readonly [number, number, number, number];
  /** Concise proprioceptive coaching cue naming the dominant active muscles (e.g. "Feel: Glutes & hamstrings"). */
  readonly feelLabel: string;
};

type TorsoBasis = {
  readonly up: Vec3;
  readonly right: Vec3;
  readonly fwd: Vec3;
};

type LegMetrics = {
  readonly kneeFlexDeg: number;
  readonly hipHinge01: number;
  readonly hipSnapRate01: number;
  readonly footGrounded01: number;
  readonly leadStance01: number;
  readonly seatedLead01: number;
};

type ArmMetrics = {
  readonly overhead01: number;
  readonly rowPull01: number;
  readonly elbowFlex01: number;
};

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (Math.abs(edge1 - edge0) < 1e-6) {
    return x >= edge1 ? 1 : 0;
  }
  const t = Vec.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function computeTorsoBasis(pose: Pose): TorsoBasis {
  const up = Vec.normalize(Vec.sub(pose.chest, pose.pelvis)) ?? [0, 1, 0];
  const shSpan = Vec.sub(pose.shoulder_r, pose.shoulder_l);
  const orthoRight = Vec.sub(shSpan, Vec.scale(up, Vec.dot(shSpan, up)));
  const right = Vec.normalize(orthoRight) ?? [0, 0, 1];
  const fwd = Vec.normalize(Vec.cross(up, right)) ?? [1, 0, 0];
  return { up, right, fwd };
}

function measureLeg(
  pose: Pose,
  prevPose: Pose,
  dtS: number,
  basis: TorsoBasis,
  side: 'l' | 'r',
): LegMetrics {
  const hip = side === 'l' ? pose.hip_l : pose.hip_r;
  const knee = side === 'l' ? pose.knee_l : pose.knee_r;
  const ankle = side === 'l' ? pose.ankle_l : pose.ankle_r;
  const toe = side === 'l' ? pose.toe_l : pose.toe_r;

  const prevHip = side === 'l' ? prevPose.hip_l : prevPose.hip_r;
  const prevKnee = side === 'l' ? prevPose.knee_l : prevPose.knee_r;
  const prevUp = Vec.normalize(Vec.sub(prevPose.chest, prevPose.pelvis)) ?? basis.up;

  const toHip = Vec.normalize(Vec.sub(hip, knee)) ?? [0, 1, 0];
  const toAnk = Vec.normalize(Vec.sub(ankle, knee)) ?? [0, -1, 0];
  const cosKnee = Vec.clamp(Vec.dot(toHip, toAnk), -1, 1);
  const kneeFlexDeg = Math.max(0, 180 - (Math.acos(cosKnee) * 180) / Math.PI);

  const femurDir = Vec.normalize(Vec.sub(knee, hip)) ?? [0, -1, 0];
  const prevFemurDir = Vec.normalize(Vec.sub(prevKnee, prevHip)) ?? femurDir;
  const hipFlexNow = Vec.dot(basis.up, femurDir);
  const hipFlexPrev = Vec.dot(prevUp, prevFemurDir);

  const hipHinge01 = smoothstep(-0.78, 0.24, hipFlexNow);
  const extensionVel = (hipFlexPrev - hipFlexNow) / Math.max(0.012, dtS);
  const hipSnapRate01 = smoothstep(0.35, 2.4, extensionVel);

  const lowestFootY = Math.min(ankle[1], toe[1]);
  const footGrounded01 = smoothstep(0.22, 0.045, lowestFootY);
  const ankleFwdM = Vec.dot(Vec.sub(ankle, pose.pelvis), basis.fwd);
  const leadStance01 = smoothstep(-0.26, 0.04, ankleFwdM);

  const kneeFwdM = Vec.dot(Vec.sub(knee, pose.pelvis), basis.fwd);
  const kneeSpeed = Vec.length(Vec.sub(knee, prevKnee)) / Math.max(0.012, dtS);
  const seatedLead01 =
    smoothstep(-0.05, 0.28, kneeFwdM) * 0.72 + smoothstep(0.05, 0.85, kneeSpeed) * 0.28;

  return {
    kneeFlexDeg,
    hipHinge01,
    hipSnapRate01,
    footGrounded01,
    leadStance01,
    seatedLead01: Vec.clamp(seatedLead01, 0, 1),
  };
}

function measureArm(
  pose: Pose,
  prevPose: Pose,
  dtS: number,
  basis: TorsoBasis,
  trunkTilt01: number,
  side: 'l' | 'r',
): ArmMetrics {
  const sh = side === 'l' ? pose.shoulder_l : pose.shoulder_r;
  const el = side === 'l' ? pose.elbow_l : pose.elbow_r;
  const ha = side === 'l' ? pose.hand_l : pose.hand_r;
  const prevHa = side === 'l' ? prevPose.hand_l : prevPose.hand_r;
  const prevSh = side === 'l' ? prevPose.shoulder_l : prevPose.shoulder_r;

  const armVec = Vec.normalize(Vec.sub(ha, sh)) ?? [0, -1, 0];
  const upperVec = Vec.normalize(Vec.sub(el, sh)) ?? [0, -1, 0];
  const foreVec = Vec.normalize(Vec.sub(ha, el)) ?? [0, -1, 0];

  const cosElbow = Vec.clamp(Vec.dot(Vec.scale(upperVec, -1), foreVec), -1, 1);
  const elbowFlexDeg = Math.max(0, 180 - (Math.acos(cosElbow) * 180) / Math.PI);
  const elbowFlex01 = smoothstep(22, 96, elbowFlexDeg);

  const elevAlongSpine = Vec.dot(armVec, basis.up);
  const reachForward = Vec.dot(armVec, basis.fwd);
  const overhead01 = smoothstep(
    -0.18,
    0.58,
    elevAlongSpine + Math.max(0, reachForward) * (1 - trunkTilt01) * 0.38,
  );

  // Posterior elbow drive relative to ribcage + upward concentric pull speed during hinged rows
  const elbowBehindTorso = Vec.dot(Vec.sub(el, sh), Vec.scale(basis.fwd, -1));
  const relHandNow = Vec.dot(Vec.sub(ha, sh), Vec.scale(basis.fwd, -1));
  const relHandPrev = Vec.dot(Vec.sub(prevHa, prevSh), Vec.scale(basis.fwd, -1));
  const pullSpeed = Math.max(0, (relHandNow - relHandPrev) / Math.max(0.012, dtS));

  const retract01 = smoothstep(-0.08, 0.16, elbowBehindTorso);
  const rowPull01 =
    trunkTilt01 *
    Vec.clamp(
      retract01 * 0.58 + elbowFlex01 * 0.28 + smoothstep(0.08, 0.9, pullSpeed) * 0.32,
      0,
      1,
    );

  return { overhead01, rowPull01, elbowFlex01 };
}

type RankedMuscleGroup = {
  readonly label: string;
  readonly score: number;
};

function addPairedOrSideCandidate(
  out: RankedMuscleGroup[],
  leftScore: number,
  rightScore: number,
  pluralName: string,
  singularName: string,
): void {
  const peak = Math.max(leftScore, rightScore);
  if (peak < 0.2) {
    return;
  }
  if (Math.abs(leftScore - rightScore) >= 0.22) {
    const sidePrefix = leftScore > rightScore ? 'left' : 'right';
    out.push({ label: `${sidePrefix} ${singularName}`, score: peak });
    return;
  }
  out.push({ label: pluralName, score: (leftScore + rightScore) * 0.5 });
}

function capitalizeFirst(text: string): string {
  if (text.length === 0) {
    return text;
  }
  return text.slice(0, 1).toUpperCase() + text.slice(1);
}

function formatFeelCue(
  legs: readonly [number, number, number, number],
  trunk: readonly [number, number, number, number],
  upper: readonly [number, number, number, number],
  seated01: number,
): string {
  const candidates: RankedMuscleGroup[] = [];
  addPairedOrSideCandidate(candidates, legs[0], legs[1], 'quads', 'quad');
  addPairedOrSideCandidate(candidates, legs[2], legs[3], 'hamstrings', 'hamstring');
  if (seated01 > 0.5) {
    addPairedOrSideCandidate(candidates, trunk[0], trunk[1], 'hip rotators', 'hip');
  } else {
    addPairedOrSideCandidate(candidates, trunk[0], trunk[1], 'glutes', 'glute');
  }
  addPairedOrSideCandidate(candidates, upper[0], upper[1], 'lats', 'lat');
  addPairedOrSideCandidate(candidates, upper[2], upper[3], 'shoulders', 'shoulder');

  if (trunk[2] >= 0.26) {
    candidates.push({ label: 'lower back', score: trunk[2] * 0.92 });
  }
  if (trunk[3] >= 0.26) {
    candidates.push({
      label: seated01 > 0.5 ? 'obliques' : 'core',
      score: trunk[3] * 0.94,
    });
  }

  candidates.sort((a, b) => b.score - a.score);
  const primary = candidates[0];
  const secondary = candidates[1];
  if (!primary) {
    return 'Feel: Postural brace';
  }
  if (!secondary || secondary.score < primary.score * 0.52) {
    return `Feel: ${capitalizeFirst(primary.label)}`;
  }
  let secLabel = secondary.label;
  if (primary.label.startsWith('left ') && secLabel.startsWith('left ')) {
    secLabel = secLabel.slice(5);
  } else if (primary.label.startsWith('right ') && secLabel.startsWith('right ')) {
    secLabel = secLabel.slice(6);
  }
  return `Feel: ${capitalizeFirst(primary.label)} & ${secLabel}`;
}

function evaluateCyclingActivation(pose: Pose, crank: number): MuscleActivationProfile {
  const downR = Vec.clamp(0.28 + 0.72 * Math.max(0, Math.sin(crank)), 0, 1);
  const downL = Vec.clamp(0.28 + 0.72 * Math.max(0, Math.sin(crank + Math.PI)), 0, 1);
  const sweepR = Vec.clamp(0.18 + 0.52 * Math.max(0, -Math.cos(crank)), 0, 1);
  const sweepL = Vec.clamp(0.18 + 0.52 * Math.max(0, -Math.cos(crank + Math.PI)), 0, 1);
  const standingClimb01 = smoothstep(0.92, 1.04, pose.pelvis[1]);
  const gluteR = Vec.clamp(downR * (0.76 + 0.24 * standingClimb01), 0, 1);
  const gluteL = Vec.clamp(downL * (0.76 + 0.24 * standingClimb01), 0, 1);
  const core = Vec.clamp(0.2 + 0.34 * standingClimb01, 0, 1);
  const legs: readonly [number, number, number, number] = [downL, downR, sweepL, sweepR];
  const trunk: readonly [number, number, number, number] = [
    gluteL,
    gluteR,
    0.18 + 0.2 * standingClimb01,
    core,
  ];
  const upper: readonly [number, number, number, number] = [0.1, 0.1, 0.08, 0.08];
  return {
    legs,
    trunk,
    upper,
    feelLabel: 'Feel: Quads & glutes',
  };
}

export function evaluateMuscleActivation(
  pose: Pose,
  prevPose: Pose,
  scene: PropScene | null,
  dtS = 0.035,
): MuscleActivationProfile {
  const bikeProp = scene?.props.find((item) => item.type === 'stationary_bike');
  if (bikeProp !== undefined) {
    return evaluateCyclingActivation(pose, bikeProp.crank);
  }
  const basis = computeTorsoBasis(pose);
  const seated01 = smoothstep(0.34, 0.16, pose.pelvis[1]);
  const standing01 = 1 - seated01;
  const trunkTilt01 = smoothstep(0.95, 0.34, basis.up[1]);
  const hasProps = Boolean(scene && scene.props.length > 0);
  const propLoad01 = hasProps ? 1 : 0;

  const legL = measureLeg(pose, prevPose, dtS, basis, 'l');
  const legR = measureLeg(pose, prevPose, dtS, basis, 'r');
  const armL = measureArm(pose, prevPose, dtS, basis, trunkTilt01, 'l');
  const armR = measureArm(pose, prevPose, dtS, basis, trunkTilt01, 'r');

  // Quads: knee flexion under standing planted lead-leg load (squats & front lunge leg)
  const quadL = Vec.clamp(
    standing01 *
      legL.footGrounded01 *
      smoothstep(18, 84, legL.kneeFlexDeg) *
      (0.22 + 0.78 * legL.leadStance01),
    0,
    1,
  );
  const quadR = Vec.clamp(
    standing01 *
      legR.footGrounded01 *
      smoothstep(18, 84, legR.kneeFlexDeg) *
      (0.22 + 0.78 * legR.leadStance01),
    0,
    1,
  );

  // Hamstrings: hip hinge with relatively vertical shins (kettlebell swing pocket & gorilla row)
  const hamKneeDampL = 1 - 0.64 * smoothstep(56, 96, legL.kneeFlexDeg);
  const hamKneeDampR = 1 - 0.64 * smoothstep(56, 96, legR.kneeFlexDeg);
  const hamL = Vec.clamp(
    standing01 *
      legL.footGrounded01 *
      legL.hipHinge01 *
      hamKneeDampL *
      (0.5 + 0.5 * trunkTilt01) *
      (0.75 + 0.25 * propLoad01),
    0,
    1,
  );
  const hamR = Vec.clamp(
    standing01 *
      legR.footGrounded01 *
      legR.hipHinge01 *
      hamKneeDampR *
      (0.5 + 0.5 * trunkTilt01) *
      (0.75 + 0.25 * propLoad01),
    0,
    1,
  );

  // Glutes: hip-snap extension power (swings) + deep knee/hip drive (squats/lunges) + 90/90 hip rotators
  const standLockoutSqueeze =
    standing01 * propLoad01 * (1 - trunkTilt01) * Math.max(armL.overhead01, armR.overhead01) * 0.58;
  const gluteStandL =
    standing01 *
    legL.footGrounded01 *
    Math.max(
      legL.hipSnapRate01 * (0.68 + 0.32 * propLoad01),
      smoothstep(26, 86, legL.kneeFlexDeg) * legL.leadStance01 * 0.84,
      legL.hipHinge01 * (0.58 + 0.28 * propLoad01),
      standLockoutSqueeze,
    );
  const gluteStandR =
    standing01 *
    legR.footGrounded01 *
    Math.max(
      legR.hipSnapRate01 * (0.68 + 0.32 * propLoad01),
      smoothstep(26, 86, legR.kneeFlexDeg) * legR.leadStance01 * 0.84,
      legR.hipHinge01 * (0.58 + 0.28 * propLoad01),
      standLockoutSqueeze,
    );
  const gluteL = Vec.clamp(gluteStandL + seated01 * (0.28 + 0.68 * legL.seatedLead01), 0, 1);
  const gluteR = Vec.clamp(gluteStandR + seated01 * (0.28 + 0.68 * legR.seatedLead01), 0, 1);

  // Spinal erectors: cantilevered trunk hinge + hip snap surge
  const hipSnapPeak = Math.max(legL.hipSnapRate01, legR.hipSnapRate01);
  const erectors = Vec.clamp(
    standing01 * (trunkTilt01 * (0.56 + 0.36 * propLoad01) + hipSnapPeak * 0.48),
    0,
    1,
  );

  // Anterior & oblique core: overhead anti-extension brace + rotational pelvis-shoulder twist
  const hipSpan = Vec.normalize(Vec.sub(pose.hip_r, pose.hip_l)) ?? basis.right;
  const trunkTwist01 = smoothstep(0.06, 0.42, Math.abs(Vec.dot(hipSpan, basis.fwd)));
  const rowAsym01 = Math.abs(armL.rowPull01 - armR.rowPull01);
  const peakOverhead = Math.max(armL.overhead01, armR.overhead01);
  const absObliques = Vec.clamp(
    peakOverhead * (0.58 + 0.34 * propLoad01) +
      trunkTwist01 * 0.78 +
      rowAsym01 * 0.42 +
      seated01 * 0.46,
    0,
    1,
  );

  // Lats: unilateral/bilateral row pull + loaded swing shoulder-packing
  const swingLatPack = standing01 * propLoad01 * (0.28 + 0.36 * peakOverhead + 0.24 * trunkTilt01);
  const latL = Vec.clamp(
    Math.max(armL.rowPull01 * 1.05, swingLatPack * (1 - armR.rowPull01 * 0.5)),
    0,
    1,
  );
  const latR = Vec.clamp(
    Math.max(armR.rowPull01 * 1.05, swingLatPack * (1 - armL.rowPull01 * 0.5)),
    0,
    1,
  );

  // Deltoids & arms: overhead elevation/lockout + row biceps/posterior-delt pull
  const deltArmL = Vec.clamp(
    Math.max(armL.overhead01 * (0.76 + 0.22 * propLoad01), armL.rowPull01 * 0.92),
    0,
    1,
  );
  const deltArmR = Vec.clamp(
    Math.max(armR.overhead01 * (0.76 + 0.22 * propLoad01), armR.rowPull01 * 0.92),
    0,
    1,
  );

  const legs: readonly [number, number, number, number] = [quadL, quadR, hamL, hamR];
  const trunk: readonly [number, number, number, number] = [gluteL, gluteR, erectors, absObliques];
  const upper: readonly [number, number, number, number] = [latL, latR, deltArmL, deltArmR];

  return {
    legs,
    trunk,
    upper,
    feelLabel: formatFeelCue(legs, trunk, upper, seated01),
  };
}
