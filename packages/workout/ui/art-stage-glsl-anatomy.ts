/**
 * GLSL 300 es Signed Distance Field (SDF) anatomical athlete & prop sculpture.
 *
 * Joint index mapping in `uJoints[17]`:
 * 0: pelvis, 1: chest, 2: head,
 * 3: shoulder_l, 4: elbow_l, 5: hand_l,
 * 6: shoulder_r, 7: elbow_r, 8: hand_r,
 * 9: hip_l, 10: knee_l, 11: ankle_l, 12: toe_l,
 * 13: hip_r, 14: knee_r, 15: ankle_r, 16: toe_r
 */
export const GLSL_ANATOMY_SDF = `
const float MAT_NONE = 0.0;
const float MAT_BODY = 1.0;
const float MAT_SHOE = 2.0;
const float MAT_IRON = 3.0;
const float MAT_STEEL = 4.0;
const float MAT_BAND = 5.0;

uniform vec3 uJoints[17];
uniform vec3 uTorsoRight;
uniform vec3 uTorsoUp;
uniform vec3 uTorsoFwd;
uniform float uSpineLen;

uniform vec3 uHeadRight;
uniform vec3 uHeadUp;
uniform vec3 uHeadFwd;

uniform vec3 uFootUpL;
uniform vec3 uFootRightL;
uniform vec3 uFootUpR;
uniform vec3 uFootRightR;

// Up to 2 kettlebells/weights:
// uBellCenter[i].xyz = sphere center, .w = sphere radius (0 if inactive)
// uBellHandle[i].xyz = handle arch apex/grip center, .w = handle half-width
// uBellAxis[i].xyz   = handle lateral right axis, .w = 1.0 for kettlebell, 2.0 for dumbbell
uniform vec4 uBellCenter[2];
uniform vec4 uBellHandle[2];
uniform vec4 uBellAxis[2];

uniform vec3 uBodyCenter;
uniform float uBodyBoundR;

float smin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}

float smax(float a, float b, float k) {
  return -smin(-a, -b, k);
}

float sdCapsule(vec3 p, vec3 a, vec3 b, float r) {
  vec3 pa = p - a;
  vec3 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

float sdTaperedCapsule(vec3 p, vec3 a, vec3 b, float rA, float rB) {
  vec3 pa = p - a;
  vec3 ba = b - a;
  float l2 = max(dot(ba, ba), 1e-6);
  float h = clamp(dot(pa, ba) / l2, 0.0, 1.0);
  return length(pa - ba * h) - mix(rA, rB, h);
}

float sdMuscleSegment(vec3 p, vec3 a, vec3 b, float rA, float rMid, float rB, float peakT) {
  vec3 pa = p - a;
  vec3 ba = b - a;
  float l2 = max(dot(ba, ba), 1e-6);
  float h = clamp(dot(pa, ba) / l2, 0.0, 1.0);
  float baseR = mix(rA, rB, h);
  float bell = exp(-pow((h - peakT) / 0.29, 2.0));
  float swell = max(0.0, rMid - mix(rA, rB, peakT)) * bell;
  return length(pa - ba * h) - (baseR + swell);
}

float sdEllipsoid(vec3 p, vec3 r) {
  float k0 = length(p / r);
  float k1 = length(p / (r * r));
  return k0 * (k0 - 1.0) / max(k1, 1e-5);
}

float sdTorsoAndHead(vec3 p) {
  vec3 pelvis = uJoints[0];
  vec3 chest = uJoints[1];
  vec3 head = uJoints[2];
  vec3 shL = uJoints[3];
  vec3 elL = uJoints[4];
  vec3 shR = uJoints[6];
  vec3 elR = uJoints[7];
  vec3 hipL = uJoints[9];
  vec3 kneeL = uJoints[10];
  vec3 hipR = uJoints[13];
  vec3 kneeR = uJoints[14];

  vec3 rel = p - pelvis;
  vec3 q = vec3(dot(rel, uTorsoRight), dot(rel, uTorsoUp), dot(rel, uTorsoFwd));
  vec3 qs = vec3(sqrt(q.x * q.x + 0.00015), q.y, q.z);
  float L = max(uSpineLen, 0.36);

  // Full, balanced athletic core stack (pelvis, obliques, thoracic ribcage)
  float dPelvisCore = sdEllipsoid(q - vec3(0.0, 0.032, 0.002), vec3(0.134, 0.106, 0.094));
  float dAbCore = sdEllipsoid(q - vec3(0.0, L * 0.42, 0.008), vec3(0.120, L * 0.36, 0.088));
  float dRibCage = sdEllipsoid(q - vec3(0.0, L * 0.78, 0.012), vec3(0.148, L * 0.33, 0.100));
  float dTorso = smin(smin(dPelvisCore, dAbCore, 0.052), dRibCage, 0.052);

  // Sculpted pectoral plates in local chest space
  float dPec = sdEllipsoid(qs - vec3(0.072, L * 0.78, 0.058), vec3(0.080, 0.066, 0.046));
  dTorso = smin(dTorso, dPec, 0.030);

  // Live joint-driven shoulder girdle: eliminates ball-joint gaps when shoulders protract or retract
  vec3 sternumTop = chest - uTorsoUp * 0.042 + uTorsoFwd * 0.034;
  float dPecFanL = sdTaperedCapsule(p, sternumTop - uTorsoRight * 0.035, shL, 0.058, 0.050);
  float dPecFanR = sdTaperedCapsule(p, sternumTop + uTorsoRight * 0.035, shR, 0.058, 0.050);
  dTorso = smin(dTorso, min(dPecFanL, dPecFanR), 0.034);

  // Live upper-trapezius slope from mid-neck down to live acromion
  vec3 trapApex = mix(chest, head, 0.34) - uTorsoFwd * 0.016;
  float dTrapL = sdTaperedCapsule(p, trapApex, shL, 0.048, 0.046);
  float dTrapR = sdTaperedCapsule(p, trapApex, shR, 0.048, 0.046);
  dTorso = smin(dTorso, min(dTrapL, dTrapR), 0.032);

  // Live latissimus dorsi & teres major wings tracking upper humerus
  vec3 latOriginL = mix(pelvis, chest, 0.40) - uTorsoRight * 0.074 - uTorsoFwd * 0.020;
  vec3 latOriginR = mix(pelvis, chest, 0.40) + uTorsoRight * 0.074 - uTorsoFwd * 0.020;
  float dLatL = sdTaperedCapsule(p, latOriginL, mix(shL, elL, 0.14), 0.048, 0.052);
  float dLatR = sdTaperedCapsule(p, latOriginR, mix(shR, elR, 0.14), 0.048, 0.052);
  dTorso = smin(dTorso, min(dLatL, dLatR), 0.036);

  // Dynamic glute-to-proximal-femur tie-in (curves naturally in deep 90-degree hip hinges)
  vec3 sacrumL = pelvis - uTorsoRight * 0.058 + uTorsoUp * 0.028 - uTorsoFwd * 0.022;
  vec3 sacrumR = pelvis + uTorsoRight * 0.058 + uTorsoUp * 0.028 - uTorsoFwd * 0.022;
  vec3 femurTopL = mix(hipL, kneeL, 0.15) - uTorsoFwd * 0.010;
  vec3 femurTopR = mix(hipR, kneeR, 0.15) - uTorsoFwd * 0.010;
  float dGluteL = sdTaperedCapsule(p, sacrumL, femurTopL, 0.074, 0.078);
  float dGluteR = sdTaperedCapsule(p, sacrumR, femurTopR, 0.074, 0.078);
  dTorso = smin(dTorso, min(dGluteL, dGluteR), 0.032);

  // Paired erector spinae muscle columns create an organic spinal valley without subtracted slots
  float dErector = sdTaperedCapsule(
    qs,
    vec3(0.034, 0.06, -0.072),
    vec3(0.040, L * 0.86, -0.076),
    0.034,
    0.038
  );
  dTorso = smin(dTorso, dErector, 0.024);

  // Poised athletic neck column
  vec3 neckBase = chest - uTorsoUp * 0.032;
  vec3 skullBase = head - uHeadUp * 0.022;
  float dNeck = sdTaperedCapsule(p, neckBase, skullBase, 0.058, 0.048);
  dTorso = smin(dTorso, dNeck, 0.034);

  // Serene Brancusi / gallery head bust: pure streamlined cranium + sculpted jawline
  vec3 hRel = p - head;
  float hx = dot(hRel, uHeadRight);
  float hy = dot(hRel, uHeadUp);
  float hz = dot(hRel, uHeadFwd);
  vec3 hRaw = vec3(hx, hy, hz);
  vec3 hq = vec3(sqrt(hx * hx + 0.00012), hy, hz);
  float dCranium = sdEllipsoid(hRaw - vec3(0.0, 0.014, -0.010), vec3(0.076, 0.092, 0.094));
  float dJaw = sdTaperedCapsule(
    hRaw,
    vec3(0.0, -0.002, 0.018),
    vec3(0.0, -0.072, 0.050),
    0.060,
    0.036
  );
  float dHead = smin(dCranium, dJaw, 0.036);
  float dEar = sdEllipsoid(hq - vec3(0.075, -0.006, -0.008), vec3(0.008, 0.020, 0.012));
  dHead = smin(dHead, dEar, 0.010);

  return smin(dTorso, dHead, 0.022);
}

float sdArm(vec3 p, vec3 sh, vec3 el, vec3 ha) {
  vec3 deltoidEnd = mix(sh, el, 0.38);
  float dDeltoid = sdTaperedCapsule(p, sh, deltoidEnd, 0.060, 0.045);
  float dUpper = sdMuscleSegment(p, sh, el, 0.051, 0.050, 0.036, 0.44);
  float dArm = smin(dDeltoid, dUpper, 0.020);

  float dForearm = sdMuscleSegment(p, el, ha, 0.038, 0.043, 0.026, 0.26);
  dArm = smin(dArm, dForearm, 0.010);

  vec3 fDir = normalize(ha - el + vec3(1e-5));
  vec3 palmCenter = ha + fDir * 0.022;
  float dHand = sdCapsule(p, ha - fDir * 0.006, palmCenter + fDir * 0.016, 0.032);
  return smin(dArm, dHand, 0.011);
}

vec2 sdLegAndShoe(vec3 p, vec3 hip, vec3 kn, vec3 an, vec3 toe, vec3 fUp, vec3 fRight) {
  float dThigh = sdMuscleSegment(p, hip, kn, 0.086, 0.078, 0.049, 0.36);

  vec3 toHip = normalize(hip - kn + vec3(1e-5));
  vec3 toAnk = normalize(an - kn + vec3(1e-5));
  vec3 bisector = toHip + toAnk;
  float bLen = length(bisector);
  vec3 kneeFwd = bLen > 0.05 ? -bisector / bLen : uTorsoFwd;
  float dPatella = length(p - (kn + kneeFwd * 0.016)) - 0.038;
  float dLeg = smin(dThigh, dPatella, 0.016);

  vec3 shinDir = normalize(an - kn + vec3(1e-5));
  vec3 rawBack = mix(-uTorsoFwd, -kneeFwd, smoothstep(0.05, 0.25, bLen));
  vec3 calfPost = normalize(rawBack - shinDir * dot(rawBack, shinDir) + vec3(1e-5));
  vec3 calfBellyPt = mix(kn, an, 0.29) + calfPost * 0.012;
  float dShin = sdTaperedCapsule(p, kn, an, 0.047, 0.032);
  float dGastroc = sdTaperedCapsule(p, mix(kn, an, 0.10), calfBellyPt, 0.046, 0.053);
  float dLower = smin(dShin, dGastroc, 0.020);
  dLeg = smin(dLeg, dLower, 0.010);

  vec3 fFwd = normalize(toe - an + vec3(1e-5));
  vec3 heelPt = an - fFwd * 0.030 - fUp * 0.014;
  vec3 toePt = toe + fFwd * 0.020 - fUp * 0.004;
  float dShoeSole = sdTaperedCapsule(p, heelPt, toePt, 0.038, 0.027);
  float dCollar = sdTaperedCapsule(p, an + fUp * 0.014, mix(heelPt, toePt, 0.44), 0.035, 0.036);
  float dShoe = smin(dShoeSole, dCollar, 0.013);
  float solePlane = dot(an - fUp * 0.046 - p, fUp);
  dShoe = smax(dShoe, solePlane, 0.005);
  float latDist = abs(dot(p - mix(heelPt, toePt, 0.5), fRight)) - 0.046;
  dShoe = smax(dShoe, latDist, 0.008);

  float dCombined = smin(dLeg, dShoe, 0.007);
  float mat = dShoe < dLeg + 0.002 ? MAT_SHOE : MAT_BODY;
  return vec2(dCombined, mat);
}

vec2 sdSingleProp(vec3 p, vec4 bellC, vec4 bellH, vec4 axisInfo) {
  float r = bellC.w;
  if (r <= 0.001) {
    return vec2(1e5, MAT_NONE);
  }
  vec3 c = bellC.xyz;
  if (axisInfo.w > 1.5) {
    vec3 ax = axisInfo.xyz;
    float halfSpan = bellH.w;
    vec3 a = c - ax * halfSpan;
    vec3 b = c + ax * halfSpan;
    float dBar = sdCapsule(p, a, b, 0.015);
    float dHeadA = sdCapsule(p, a, a + ax * 0.055, r);
    float dHeadB = sdCapsule(p, b - ax * 0.055, b, r);
    float dHeads = min(dHeadA, dHeadB);
    return dHeads < dBar ? vec2(dHeads, MAT_IRON) : vec2(dBar, MAT_STEEL);
  }

  vec3 grip = bellH.xyz;
  vec3 upDir = normalize(grip - c + vec3(1e-5));
  vec3 rightDir = axisInfo.xyz;
  float halfW = max(bellH.w, 0.075);

  float dSphere = length(p - c) - r;
  float baseCut = dot(c - upDir * (r * 0.84) - p, upDir);
  dSphere = smax(dSphere, baseCut, 0.008);

  vec3 shoulderL = c + upDir * (r * 0.55) - rightDir * (halfW * 0.76);
  vec3 shoulderR = c + upDir * (r * 0.55) + rightDir * (halfW * 0.76);
  vec3 topL = grip - rightDir * (halfW * 0.82);
  vec3 topR = grip + rightDir * (halfW * 0.82);

  float hornR = 0.0155;
  float dHornL = sdCapsule(p, shoulderL, topL, hornR);
  float dHornR = sdCapsule(p, shoulderR, topR, hornR);
  float dGripBar = sdCapsule(p, topL, topR, hornR * 1.04);
  float dHandle = smin(smin(dHornL, dHornR, 0.016), dGripBar, 0.016);

  float dBell = smin(dSphere, dHandle, 0.012);
  float collarL = length(p - mix(shoulderL, topL, 0.22));
  float collarR = length(p - mix(shoulderR, topR, 0.22));
  if (dHandle < dSphere - 0.004) {
    if (min(collarL, collarR) < 0.026) {
      return vec2(dBell, MAT_BAND);
    }
    return vec2(dBell, MAT_STEEL);
  }
  return vec2(dBell, MAT_IRON);
}

vec2 mapScene(vec3 p) {
  float dBody = sdTorsoAndHead(p);
  float dArmL = sdArm(p, uJoints[3], uJoints[4], uJoints[5]);
  float dArmR = sdArm(p, uJoints[6], uJoints[7], uJoints[8]);
  dBody = smin(dBody, min(dArmL, dArmR), 0.026);

  vec2 legL = sdLegAndShoe(p, uJoints[9], uJoints[10], uJoints[11], uJoints[12], uFootUpL, uFootRightL);
  vec2 legR = sdLegAndShoe(p, uJoints[13], uJoints[14], uJoints[15], uJoints[16], uFootUpR, uFootRightR);
  vec2 bestLeg = legL.x < legR.x ? legL : legR;

  float dHuman = smin(dBody, bestLeg.x, 0.026);
  float matHuman = (bestLeg.y == MAT_SHOE && bestLeg.x < dBody - 0.002) ? MAT_SHOE : MAT_BODY;
  vec2 res = vec2(dHuman, matHuman);

  vec2 prop0 = sdSingleProp(p, uBellCenter[0], uBellHandle[0], uBellAxis[0]);
  if (prop0.x < res.x) {
    res = prop0;
  }
  vec2 prop1 = sdSingleProp(p, uBellCenter[1], uBellHandle[1], uBellAxis[1]);
  if (prop1.x < res.x) {
    res = prop1;
  }
  return res;
}

float sampleMuscleHeat(vec3 p, float power, float hingeLoad) {
  float dPostL = sdCapsule(p, uJoints[9], mix(uJoints[9], uJoints[10], 0.72), 0.088);
  float dPostR = sdCapsule(p, uJoints[13], mix(uJoints[13], uJoints[14], 0.72), 0.088);
  float dGluteSpine = sdCapsule(p, uJoints[0], mix(uJoints[0], uJoints[1], 0.75), 0.118);
  float dLatArm = min(
    sdCapsule(p, uJoints[3], uJoints[4], 0.068),
    sdCapsule(p, uJoints[6], uJoints[7], 0.068)
  );
  float postField = exp(-max(min(min(dPostL, dPostR), dGluteSpine), 0.0) * 18.0);
  float upperField = exp(-max(dLatArm, 0.0) * 20.0);
  return clamp(postField * (0.35 + 0.65 * hingeLoad) + upperField * power * 0.55, 0.0, 1.0);
}
`;
