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
  // True overhead elevation requires hands above shoulder level (chest-height swings stay < 0.55)
  const overhead01 = smoothstep(
    0.04,
    0.72,
    elevAlongSpine + Math.max(0, reachForward) * (1 - trunkTilt01) * 0.22,
  );

  // Dorsal + caudal elbow drive past ribcage during hinged rows (Gorilla Row pulls -fwd AND -up toward hip)
  const rowPullAxis =
    Vec.normalize(Vec.add(Vec.scale(basis.fwd, -0.72), Vec.scale(basis.up, -0.69))) ??
    Vec.scale(basis.fwd, -1);
  const elbowBehindTorso = Vec.dot(Vec.sub(el, sh), rowPullAxis);
  const relHandNow = Vec.dot(Vec.sub(ha, sh), rowPullAxis);
  const relHandPrev = Vec.dot(Vec.sub(prevHa, prevSh), rowPullAxis);
  const pullSpeed = Math.max(0, (relHandNow - relHandPrev) / Math.max(0.012, dtS));

  const retract01 = smoothstep(-0.02, 0.2, elbowBehindTorso);
  const rowPull01 =
    trunkTilt01 *
    Vec.clamp(
      retract01 * 0.62 + elbowFlex01 * 0.34 + smoothstep(0.06, 0.85, pullSpeed) * 0.28,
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
  coreFlexMode: 'none' | 'flex' | 'brace',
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

  if (trunk[2] >= 0.28) {
    candidates.push({ label: 'lower back', score: trunk[2] * 0.9 });
  }
  if (trunk[3] >= 0.26) {
    let coreLabel = 'core';
    if (seated01 > 0.5) {
      coreLabel = 'obliques';
    } else if (coreFlexMode === 'flex') {
      coreLabel = 'flexed core';
    } else if (coreFlexMode === 'brace') {
      coreLabel = 'braced core';
    }
    candidates.push({
      label: coreLabel,
      score: trunk[3] * 0.98,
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
  // Sustained high-tension Peloton quad burn across full revolution, surging to 1.0 on downstroke
  const waveR = 0.5 + 0.5 * Math.sin(crank);
  const waveL = 0.5 + 0.5 * Math.sin(crank + Math.PI);
  const quadR = Vec.clamp(0.64 + 0.36 * waveR ** 0.75, 0, 1);
  const quadL = Vec.clamp(0.64 + 0.36 * waveL ** 0.75, 0, 1);
  // Seated pelvis is over the saddle (x ≈ -0.20); standing climb shifts pelvis forward over crank (x ≈ +0.02)
  const standingClimb01 = smoothstep(-0.14, -0.02, pose.pelvis[0]);
  const sweepR = Vec.clamp(0.12 + 0.14 * Math.max(0, -Math.cos(crank)), 0, 1);
  const sweepL = Vec.clamp(0.12 + 0.14 * Math.max(0, -Math.cos(crank + Math.PI)), 0, 1);
  // Keep seated glutes/hams below vermilion threshold so the quads get crisp isolated burn
  const gluteR = Vec.clamp(0.18 + 0.1 * waveR + 0.28 * standingClimb01 * waveR, 0, 1);
  const gluteL = Vec.clamp(0.18 + 0.1 * waveL + 0.28 * standingClimb01 * waveL, 0, 1);
  const core = Vec.clamp(0.24 + 0.28 * standingClimb01, 0, 1);
  const legs: readonly [number, number, number, number] = [quadL, quadR, sweepL, sweepR];
  const trunk: readonly [number, number, number, number] = [
    gluteL,
    gluteR,
    0.16 + 0.18 * standingClimb01,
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
  const handsPlanted01 = smoothstep(0.13, 0.055, Math.max(pose.hand_l[1], pose.hand_r[1]));
  const seated01 = (1 - handsPlanted01) * smoothstep(0.34, 0.16, pose.pelvis[1]);
  const standing01 = (1 - seated01) * (1 - handsPlanted01 * 0.88);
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

  // Glutes: hip-snap extension power (swings) + deep knee/hip drive (squats/lunges) + top swing lockout
  const armForwardFloat01 = Math.max(
    smoothstep(
      0.25,
      0.78,
      Vec.dot(Vec.normalize(Vec.sub(pose.hand_l, pose.shoulder_l)) ?? [0, -1, 0], basis.fwd),
    ),
    smoothstep(
      0.25,
      0.78,
      Vec.dot(Vec.normalize(Vec.sub(pose.hand_r, pose.shoulder_r)) ?? [0, -1, 0], basis.fwd),
    ),
  );
  const standLockoutSqueeze =
    standing01 *
    propLoad01 *
    (1 - trunkTilt01) *
    Math.max(armL.overhead01, armR.overhead01, armForwardFloat01) *
    0.82;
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

  // Spinal erectors: cantilevered standing trunk hinge + hip snap surge (damped when unilateral row lat dominates)
  const hipSnapPeak = Math.max(legL.hipSnapRate01, legR.hipSnapRate01);
  const peakRowPull = Math.max(armL.rowPull01, armR.rowPull01);
  const erectors = Vec.clamp(
    standing01 *
      (1 - peakRowPull * 0.36) *
      (trunkTilt01 * (0.52 + 0.32 * propLoad01) + hipSnapPeak * 0.48),
    0,
    1,
  );

  // Core flexing & bracing: floor plank/pike hip-flexion, front-loaded goblet brace, swing top plank & anti-rotation rows
  const hipSpan = Vec.normalize(Vec.sub(pose.hip_r, pose.hip_l)) ?? basis.right;
  const trunkTwist01 = smoothstep(0.06, 0.42, Math.abs(Vec.dot(hipSpan, basis.fwd)));
  const rowAsym01 = Math.abs(armL.rowPull01 - armR.rowPull01);
  const peakOverhead = Math.max(armL.overhead01, armR.overhead01);
  const pikeFold01 = handsPlanted01 * smoothstep(0.46, 0.72, pose.pelvis[1]);
  const plankPikeCore01 = handsPlanted01 * (0.84 + 0.16 * pikeFold01);

  const handMid = Vec.lerpVec(pose.hand_l, pose.hand_r, 0.5);
  const handGap = Vec.length(Vec.sub(pose.hand_r, pose.hand_l));
  const frontRack01 =
    propLoad01 *
    (1 - handsPlanted01) *
    smoothstep(0.36, 0.16, handGap) *
    smoothstep(-0.02, 0.12, Vec.dot(Vec.sub(handMid, pose.chest), basis.fwd)) *
    smoothstep(-0.18, 0.05, handMid[1] - pose.pelvis[1]);
  const hasBarbell = Boolean(scene?.props.some((item) => item.type === 'barbell'));
  const squatDepth01 = smoothstep(20, 78, Math.max(legL.kneeFlexDeg, legR.kneeFlexDeg));
  const gobletCoreBrace01 = Math.max(
    frontRack01 * (0.44 + 0.5 * squatDepth01),
    hasBarbell ? standing01 * (0.24 + 0.22 * squatDepth01) : 0,
  );

  const swingTopPlank01 =
    standing01 *
    propLoad01 *
    (1 - trunkTilt01) *
    (1 - frontRack01) *
    Math.max(smoothstep(0.2, 0.65, peakOverhead), smoothstep(0.42, 0.85, armForwardFloat01)) *
    0.9;
  const hingeAntiRotCore01 =
    standing01 * trunkTilt01 * (0.42 + 0.46 * rowAsym01 + 0.12 * propLoad01);

  const absObliques = Vec.clamp(
    Math.max(
      plankPikeCore01,
      gobletCoreBrace01,
      swingTopPlank01,
      hingeAntiRotCore01,
      peakOverhead * (0.58 + 0.34 * propLoad01) +
        trunkTwist01 * 0.78 +
        rowAsym01 * 0.42 +
        seated01 * 0.46,
    ),
    0,
    1,
  );

  // Lats & serratus: unilateral/bilateral row pull + loaded swing packing + plank protraction
  const swingLatPack = standing01 * propLoad01 * (0.28 + 0.36 * peakOverhead + 0.24 * trunkTilt01);
  const plankSerratus = handsPlanted01 * (0.38 + 0.26 * pikeFold01);
  const latL = Vec.clamp(
    Math.max(armL.rowPull01 * 1.05, swingLatPack * (1 - armR.rowPull01 * 0.5), plankSerratus),
    0,
    1,
  );
  const latR = Vec.clamp(
    Math.max(armR.rowPull01 * 1.05, swingLatPack * (1 - armL.rowPull01 * 0.5), plankSerratus),
    0,
    1,
  );

  // Deltoids & arms: overhead elevation/lockout + supporting row pull + plank/pike shoulder support
  const plankDelt = handsPlanted01 * (0.48 + 0.28 * pikeFold01);
  const deltArmL = Vec.clamp(
    Math.max(
      (1 - handsPlanted01 * 0.36) * armL.overhead01 * (0.76 + 0.22 * propLoad01),
      armL.rowPull01 * 0.74,
      plankDelt,
    ),
    0,
    1,
  );
  const deltArmR = Vec.clamp(
    Math.max(
      (1 - handsPlanted01 * 0.36) * armR.overhead01 * (0.76 + 0.22 * propLoad01),
      armR.rowPull01 * 0.74,
      plankDelt,
    ),
    0,
    1,
  );

  const legs: readonly [number, number, number, number] = [quadL, quadR, hamL, hamR];
  const trunk: readonly [number, number, number, number] = [gluteL, gluteR, erectors, absObliques];
  const upper: readonly [number, number, number, number] = [latL, latR, deltArmL, deltArmR];
  let coreFlexMode: 'none' | 'flex' | 'brace' = 'none';
  if (plankPikeCore01 >= 0.65) {
    coreFlexMode = pikeFold01 > 0.25 ? 'flex' : 'brace';
  } else if (absObliques >= 0.52) {
    coreFlexMode = 'brace';
  }

  return {
    legs,
    trunk,
    upper,
    feelLabel: formatFeelCue(legs, trunk, upper, seated01, coreFlexMode),
  };
}
