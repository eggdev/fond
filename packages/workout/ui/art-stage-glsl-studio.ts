import { GLSL_ANATOMY_SDF } from '@repo/workout/ui/art-stage-glsl-anatomy';
import { GLSL_STUDIO_SHADING } from '@repo/workout/ui/art-stage-glsl-shade';

export const ART_STAGE_VERT_GLSL = `#version 300 es
precision highp float;

const vec2 QUAD[3] = vec2[3](
  vec2(-1.0, -1.0),
  vec2(3.0, -1.0),
  vec2(-1.0, 3.0)
);

out vec2 vUv;

void main() {
  vec2 pos = QUAD[gl_VertexID];
  vUv = pos * 0.5 + 0.5;
  gl_Position = vec4(pos, 0.0, 1.0);
}
`;

export const ART_STAGE_FRAG_GLSL = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform vec2 uResolution;
uniform vec2 uMainResolution;
uniform vec3 uCamPos;
uniform vec3 uCamFwd;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform float uTanHalfFov;

uniform int uSculptStyle;
uniform float uDarkMode;
uniform float uWarmAura;
uniform float uPower;
uniform float uHingeLoad;
uniform float uGroundForce;
uniform float uTime;
uniform float uGhostPass;
uniform vec2 uAnchorXZ;

uniform vec4 uTrail[16];
uniform int uTrailCount;
uniform float uTrailAlpha;

${GLSL_ANATOMY_SDF}

vec3 calcNormal(vec3 p) {
  const float h = 0.0012;
  const vec2 k = vec2(1.0, -1.0);
  return normalize(
    k.xyy * mapScene(p + k.xyy * h).x +
    k.yyx * mapScene(p + k.yyx * h).x +
    k.yxy * mapScene(p + k.yxy * h).x +
    k.xxx * mapScene(p + k.xxx * h).x
  );
}

bool intersectSphere(vec3 ro, vec3 rd, vec3 center, float rad, out float tMin, out float tMax) {
  vec3 oc = ro - center;
  float b = dot(oc, rd);
  float c = dot(oc, oc) - rad * rad;
  float disc = b * b - c;
  if (disc < 0.0) {
    tMin = 0.0;
    tMax = -1.0;
    return false;
  }
  float s = sqrt(disc);
  tMin = max(0.015, -b - s);
  tMax = -b + s;
  return tMax > tMin;
}

float calcSoftShadow(vec3 ro, vec3 rd, float mint, float maxt, float k) {
  float t0;
  float t1;
  if (!intersectSphere(ro, rd, uBodyCenter, uBodyBoundR + 0.22, t0, t1)) {
    return 1.0;
  }
  float res = 1.0;
  float t = max(mint, t0);
  float limit = min(maxt, t1);
  for (int i = 0; i < 24; i++) {
    if (t > limit) {
      break;
    }
    float h = mapScene(ro + rd * t).x;
    if (h < 0.0007) {
      return 0.0;
    }
    res = min(res, k * h / max(t, 0.001));
    t += clamp(h, 0.015, 0.14);
  }
  return clamp(res, 0.0, 1.0);
}

float calcAO(vec3 pos, vec3 nor) {
  float occ = 0.0;
  float sca = 1.0;
  for (int i = 0; i < 5; i++) {
    float h = 0.012 + 0.032 * float(i);
    float d = mapScene(pos + h * nor).x;
    occ += max(h - d, 0.0) * sca;
    sca *= 0.72;
  }
  return clamp(1.0 - 2.5 * occ, 0.16, 1.0);
}

float calcFloorContactShadow(vec3 floorPos) {
  vec3 footMidL = mix(uJoints[11], uJoints[12], 0.45);
  vec3 footMidR = mix(uJoints[15], uJoints[16], 0.45);
  float occL = exp(-length(floorPos.xz - footMidL.xz) * 14.0) * exp(-max(footMidL.y, 0.0) * 12.0);
  float occR = exp(-length(floorPos.xz - footMidR.xz) * 14.0) * exp(-max(footMidR.y, 0.0) * 12.0);
  float occ = max(occL, occR);
  if (uBellCenter[0].w > 0.001) {
    float bClear0 = max(uBellCenter[0].y - uBellCenter[0].w, 0.0);
    occ = max(occ, exp(-length(floorPos.xz - uBellCenter[0].xz) * 12.0) * exp(-bClear0 * 8.0));
  }
  if (uBellCenter[1].w > 0.001) {
    float bClear1 = max(uBellCenter[1].y - uBellCenter[1].w, 0.0);
    occ = max(occ, exp(-length(floorPos.xz - uBellCenter[1].xz) * 12.0) * exp(-bClear1 * 8.0));
  }
  if (uBikeState.w > 0.5) {
    float dRail = length(vec2(max(abs(floorPos.x - 0.09) - 0.54, 0.0), floorPos.z));
    float dRearFoot = length(vec2(floorPos.x + 0.45, max(abs(floorPos.z) - 0.26, 0.0)));
    float dFrontFoot = length(vec2(floorPos.x - 0.63, max(abs(floorPos.z) - 0.26, 0.0)));
    float bikeGround = min(dRail, min(dRearFoot, dFrontFoot));
    occ = max(occ, exp(-bikeGround * 14.0) * 0.85);
  }
  return 1.0 - clamp(occ, 0.0, 1.0) * 0.58;
}

vec2 raymarchAthlete(vec3 ro, vec3 rd, float maxDist) {
  float t0;
  float t1;
  if (!intersectSphere(ro, rd, uBodyCenter, uBodyBoundR + 0.24, t0, t1)) {
    return vec2(-1.0, MAT_NONE);
  }
  float t = t0;
  float limit = min(maxDist, t1);
  for (int i = 0; i < 62; i++) {
    vec2 h = mapScene(ro + rd * t);
    if (h.x < 0.00095) {
      return vec2(t, h.y);
    }
    t += h.x * 0.90;
    if (t > limit) {
      break;
    }
  }
  return vec2(-1.0, MAT_NONE);
}

vec3 accentLinear() {
  if (uSculptStyle == 0) {
    return mix(vec3(0.58, 0.11, 0.034), vec3(0.88, 0.22, 0.070), uDarkMode);
  }
  if (uSculptStyle == 1) {
    return mix(vec3(0.68, 0.085, 0.020), vec3(1.0, 0.17, 0.038), uDarkMode);
  }
  vec3 jade = mix(vec3(0.018, 0.28, 0.18), vec3(0.055, 0.74, 0.45), uDarkMode);
  vec3 ember = mix(vec3(0.64, 0.19, 0.012), vec3(0.95, 0.39, 0.024), uDarkMode);
  return mix(jade, ember, uWarmAura);
}

vec2 raySegmentDistance(vec3 ro, vec3 rd, vec3 a, vec3 b, float maxRayT) {
  vec3 v = b - a;
  vec3 w = ro - a;
  float B = dot(rd, v);
  float C = dot(v, v);
  float D = dot(rd, w);
  float E = dot(v, w);
  float denom = C - B * B;
  float tc = denom < 1e-6 ? clamp(E / max(C, 1e-6), 0.0, 1.0) : clamp((E - B * D) / denom, 0.0, 1.0);
  float sc = max(0.05, dot(a + v * tc - ro, rd));
  if (sc > maxRayT) {
    return vec2(1e5, tc);
  }
  return vec2(length(ro + rd * sc - (a + v * tc)), tc);
}

vec4 evaluateVolumetricRibbon(vec3 ro, vec3 rd, float maxRayT) {
  if (uTrailCount < 2 || uTrailAlpha <= 0.02 || uGhostPass > 0.5) {
    return vec4(0.0);
  }
  vec3 col = accentLinear();
  float glowAcc = 0.0;
  float coreAcc = 0.0;
  float countF = float(uTrailCount - 1);

  for (int i = 0; i < 15; i++) {
    if (i >= uTrailCount - 1) {
      break;
    }
    vec4 sA = uTrail[i];
    vec4 sB = uTrail[i + 1];
    vec2 hit = raySegmentDistance(ro, rd, sA.xyz, sB.xyz, maxRayT);
    float age = (float(i) + hit.y) / max(countF, 1.0);
    float speed = mix(sA.w, sB.w, hit.y);
    float radius = (0.0038 + pow(age, 1.35) * 0.019) * (0.55 + 0.65 * speed);
    float core = smoothstep(radius, radius * 0.14, hit.x) * pow(age, 1.15);
    float halo = exp(-max(hit.x - radius * 0.25, 0.0) * 58.0) * pow(age, 1.35) * (0.35 + 0.65 * speed);
    coreAcc = max(coreAcc, core);
    glowAcc += halo * 0.22;
  }
  float alpha = clamp((coreAcc * 0.84 + glowAcc * 0.46) * uTrailAlpha, 0.0, 0.94);
  vec3 hotCore = mix(col * 1.35, vec3(1.12, 0.96, 0.86), coreAcc * (0.28 + 0.36 * uDarkMode));
  return vec4(hotCore, alpha);
}

// Returns vec2(structuralSkeletonFilament, activeMuscleVolumeGlow) inside refractive glass body
vec2 evaluateInternalMyofascialCore(vec3 ro, vec3 rd, float enterT) {
  float skeletonAcc = 0.0;
  float muscleAcc = 0.0;
  for (int stepIdx = 1; stepIdx <= 5; stepIdx++) {
    vec3 sp = ro + rd * (enterT + float(stepIdx) * 0.022);
    float dSpineAxis = sdCapsule(sp, uJoints[0], uJoints[2], 0.011);
    float dShinL = sdCapsule(sp, uJoints[10], uJoints[11], 0.009);
    float dShinR = sdCapsule(sp, uJoints[14], uJoints[15], 0.009);
    float coreRod = min(dSpineAxis, min(dShinL, dShinR));
    skeletonAcc += exp(-max(coreRod, 0.0) * 96.0) * 0.24;

    float mHeat = sampleMuscleHeat(sp);
    muscleAcc += pow(mHeat, 1.25) * 0.34;
  }
  return vec2(clamp(skeletonAcc, 0.0, 0.9), clamp(muscleAcc, 0.0, 1.45));
}

vec3 shadeBackdropLinear(vec2 uv) {
  vec3 accent = accentLinear();
  if (uSculptStyle == 0) {
    // Warm sunlit architectural travertine limestone (Light) vs deep gallery bronze-obsidian (Dark)
    vec3 top = mix(vec3(0.96, 0.88, 0.77), vec3(0.011, 0.0085, 0.0072), uDarkMode);
    vec3 mid = mix(vec3(0.76, 0.67, 0.56), vec3(0.025, 0.018, 0.014), uDarkMode);
    vec3 bg = mix(mid, top, smoothstep(0.16, 0.94, uv.y));
    // Architectural diagonal window gobo shaft from upper-right
    float shaftCoord = uv.x * 0.76 + uv.y * 0.56;
    float shaft = smoothstep(0.38, 0.70, shaftCoord) * (1.0 - smoothstep(0.88, 1.24, shaftCoord));
    bg += mix(vec3(0.24, 0.19, 0.12), vec3(0.046, 0.020, 0.009), uDarkMode) * shaft;
    // Gentle gallery vignette behind the sculpture so light porcelain edges read with rich 3D contrast
    float centerDepth = exp(-length((uv - vec2(0.54, 0.44)) * vec2(1.1, 1.3)) * 2.1);
    bg -= mix(vec3(0.08, 0.085, 0.08), vec3(0.0), uDarkMode) * centerDepth;
    return max(bg, vec3(0.004));
  }
  if (uSculptStyle == 1) {
    vec3 top = mix(vec3(0.88, 0.91, 0.95), vec3(0.006, 0.008, 0.013), uDarkMode);
    vec3 mid = mix(vec3(0.74, 0.78, 0.85), vec3(0.016, 0.021, 0.032), uDarkMode);
    vec3 bg = mix(mid, top, smoothstep(0.18, 0.95, uv.y));
    float spot = exp(-length((uv - vec2(0.52, 0.45)) * vec2(1.15, 1.0)) * 2.2);
    bg += mix(vec3(0.09, 0.10, 0.12), vec3(0.032, 0.044, 0.068), uDarkMode) * spot;
    return bg;
  }
  vec3 top = mix(vec3(0.86, 0.92, 0.90), vec3(0.004, 0.011, 0.010), uDarkMode);
  vec3 mid = mix(vec3(0.71, 0.81, 0.78), vec3(0.010, 0.026, 0.022), uDarkMode);
  if (uWarmAura > 0.5) {
    top = mix(vec3(0.94, 0.88, 0.78), vec3(0.011, 0.008, 0.004), uDarkMode);
    mid = mix(vec3(0.80, 0.71, 0.59), vec3(0.028, 0.017, 0.008), uDarkMode);
  }
  vec3 bg = mix(mid, top, smoothstep(0.18, 0.95, uv.y));
  float glow = exp(-length((uv - vec2(0.52, 0.34)) * vec2(1.1, 1.4)) * 2.1);
  bg += accent * glow * mix(0.10, 0.24, uDarkMode);
  return bg;
}

${GLSL_STUDIO_SHADING}

void main() {
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  vec2 ndc = vUv * 2.0 - 1.0;
  vec2 screenUv = gl_FragCoord.xy / max(uMainResolution, vec2(1.0));
  vec3 rd = normalize(
    uCamFwd +
    ndc.x * aspect * uTanHalfFov * uCamRight +
    ndc.y * uTanHalfFov * uCamUp
  );

  vec3 keyDir = normalize(-uCamFwd * 0.34 + uCamRight * 0.62 + vec3(0.0, 0.82, 0.0));
  vec3 fillDir = normalize(-uCamFwd * 0.28 - uCamRight * 0.78 + vec3(0.0, 0.46, 0.0));
  vec3 rimDir = normalize(uCamFwd * 0.56 - uCamRight * 0.64 + vec3(0.0, 0.48, 0.0));

  float floorT = 1e6;
  if (rd.y < -0.001) {
    float ft = -uCamPos.y / rd.y;
    if (ft > 0.05) {
      floorT = ft;
    }
  }

  vec2 hit = raymarchAthlete(uCamPos, rd, min(floorT, 12.0));

  if (uGhostPass > 0.5) {
    if (hit.x > 0.0) {
      vec3 pos = uCamPos + rd * hit.x;
      vec3 nor = calcNormal(pos);
      vec3 gCol = shadeMaterialLinear(
        uCamPos,
        pos,
        nor,
        rd,
        hit.y,
        hit.x,
        screenUv,
        keyDir,
        fillDir,
        rimDir,
        false
      );
      vec3 fogged = mix(gCol, shadeBackdropLinear(screenUv), 0.38);
      vec3 mapped = pow(acesFilm(fogged), vec3(1.0 / 2.2));
      fragColor = vec4(mapped, mix(0.28, 0.32, uDarkMode));
      return;
    }
    if (floorT < 12.0) {
      vec3 fp = uCamPos + rd * floorT;
      float cOcc = 1.0 - calcFloorContactShadow(fp);
      float sh = 1.0 - calcSoftShadow(fp + vec3(0.0, 0.004, 0.0), keyDir, 0.015, 1.8, 6.5);
      float alpha = clamp(sh * 0.55 + cOcc * 0.65, 0.0, 1.0) * mix(0.14, 0.26, uDarkMode);
      if (alpha > 0.005) {
        fragColor = vec4(vec3(0.0), alpha);
        return;
      }
    }
    fragColor = vec4(0.0);
    return;
  }

  float solidT = hit.x > 0.0 ? hit.x : min(floorT, 12.0);
  vec3 linearCol;
  if (hit.x > 0.0) {
    vec3 pos = uCamPos + rd * hit.x;
    vec3 nor = calcNormal(pos);
    linearCol = shadeMaterialLinear(
      uCamPos,
      pos,
      nor,
      rd,
      hit.y,
      hit.x,
      screenUv,
      keyDir,
      fillDir,
      rimDir,
      true
    );
  } else if (floorT < 18.0) {
    vec3 floorPos = uCamPos + rd * floorT;
    linearCol = shadeStudioFloor(floorPos, rd, screenUv, keyDir, fillDir, rimDir);
  } else {
    linearCol = shadeBackdropLinear(screenUv);
  }

  vec4 ribbon = evaluateVolumetricRibbon(uCamPos, rd, solidT);
  linearCol = mix(linearCol, ribbon.rgb, ribbon.a);

  vec3 srgb = pow(acesFilm(linearCol), vec3(1.0 / 2.2));
  fragColor = vec4(srgb, 1.0);
}
`;
