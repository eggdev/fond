const GLSL_STRANDS_AND_TONE = `
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float strandLayer(vec2 p, float w, float l, float fw) {
  float keep = 1.0 - smoothstep(0.36, 0.86, fw / w);
  if (keep <= 0.0) {
    return 0.0;
  }
  return (valueNoise(vec2(p.x / w, p.y / l)) * 2.0 - 1.0) * keep;
}

float muscleStrands(vec2 p, float fw) {
  p.x += (valueNoise(vec2(p.x / 0.032, p.y / 0.09)) - 0.5) * 0.0045;
  float s =
    strandLayer(p, 0.0082, 0.22, fw) * 0.44 +
    strandLayer(p + 7.0, 0.0040, 0.16, fw) * 0.82 +
    strandLayer(p + 3.0, 0.0020, 0.11, fw) * 0.52;
  return clamp(s, -1.0, 1.0);
}
`;

export const CUT3D_SKIN_VERT_GLSL = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aRestPos;
layout(location = 1) in vec3 aRestNrm;
layout(location = 2) in vec3 aFiberSeam;
layout(location = 3) in vec2 aAoArmor;
layout(location = 4) in vec4 aBoneIdx;
layout(location = 5) in vec4 aBoneWgt;
layout(location = 6) in vec3 aMusIdx;
layout(location = 7) in vec3 aMusWgt;

uniform mat4 uViewProj;
uniform vec4 uBoneRows[66];
uniform float uChannelHeat[16];

out vec3 vWorldPos;
out vec3 vSmoothNormal;
out vec3 vFiberSeam;
out vec2 vAoArmor;
out float vHeat;

void accumBone(int b, float w, vec3 pos, vec3 nrm, inout vec3 outP, inout vec3 outN) {
  if (w <= 1e-4) {
    return;
  }
  int o = b * 3;
  vec4 r0 = uBoneRows[o];
  vec4 r1 = uBoneRows[o + 1];
  vec4 r2 = uBoneRows[o + 2];
  vec4 hp = vec4(pos, 1.0);
  outP += w * vec3(dot(r0, hp), dot(r1, hp), dot(r2, hp));
  outN += w * vec3(dot(r0.xyz, nrm), dot(r1.xyz, nrm), dot(r2.xyz, nrm));
}

void main() {
  vec3 skPos = vec3(0.0);
  vec3 skNrm = vec3(0.0);
  accumBone(int(aBoneIdx.x + 0.5), aBoneWgt.x, aRestPos, aRestNrm, skPos, skNrm);
  accumBone(int(aBoneIdx.y + 0.5), aBoneWgt.y, aRestPos, aRestNrm, skPos, skNrm);
  accumBone(int(aBoneIdx.z + 0.5), aBoneWgt.z, aRestPos, aRestNrm, skPos, skNrm);
  accumBone(int(aBoneIdx.w + 0.5), aBoneWgt.w, aRestPos, aRestNrm, skPos, skNrm);

  int m0 = clamp(int(aMusIdx.x + 0.5), 0, 15);
  int m1 = clamp(int(aMusIdx.y + 0.5), 0, 15);
  int m2 = clamp(int(aMusIdx.z + 0.5), 0, 15);
  vHeat = clamp(
    uChannelHeat[m0] * aMusWgt.x +
    uChannelHeat[m1] * aMusWgt.y +
    uChannelHeat[m2] * aMusWgt.z,
    0.0,
    1.0
  );

  vWorldPos = skPos;
  vSmoothNormal = normalize(skNrm + vec3(1e-7));
  vFiberSeam = aFiberSeam;
  vAoArmor = aAoArmor;
  gl_Position = uViewProj * vec4(skPos, 1.0);
}
`;

export const CUT3D_SKIN_FRAG_GLSL = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vSmoothNormal;
in vec3 vFiberSeam;
in vec2 vAoArmor;
in float vHeat;

uniform vec3 uCamPos;
uniform float uDarkMode;
uniform float uFiberStriation;
uniform float uFacetChisel;
uniform float uRimContrast;
uniform float uReserveGap;
uniform float uSliceFreq;
uniform float uCutPhase;
uniform int uCutMode;
uniform float uGhostPass;

out vec4 fragColor;
${GLSL_STRANDS_AND_TONE}

void main() {
  float armor = smoothstep(0.35, 0.65, vAoArmor.y);
  float fire = smoothstep(0.30, 0.72, vHeat);
  float cutBevel = 0.0;

  // Mode 1 (laminae-3d) or Studio Clay with high cut-slice knob: live 3D architectural laser-cut slots!
  bool sliceActive = (uCutMode == 1) || (uCutMode == 4 && uReserveGap > 1.05);
  if (sliceActive && fire > 0.25 && armor < 0.35 && uGhostPass < 0.5) {
    float ph = fract(vFiberSeam.y * 13.0 * uSliceFreq - uCutPhase);
    float effGap = uCutMode == 4 ? (uReserveGap - 0.95) * 0.85 : uReserveGap;
    float slotW = clamp(0.25 * effGap * fire, 0.05, 0.46);
    if (ph < slotW) {
      discard;
    }
    if (ph < slotW + 0.10 || ph > 0.92) {
      cutBevel = 1.0;
    }
  }

  vec3 flatN = normalize(cross(dFdx(vWorldPos), dFdy(vWorldPos)) + vec3(1e-7));
  vec3 smoothN = normalize(vSmoothNormal + vec3(1e-7));
  if (dot(flatN, smoothN) < 0.0) {
    flatN = -flatN;
  }
  vec3 N = normalize(mix(smoothN, flatN, uFacetChisel));
  vec3 V = normalize(uCamPos - vWorldPos);
  if (dot(N, V) < -0.15) {
    N = -N;
  }

  vec3 keyDir = normalize(vec3(0.55, 0.65, 0.48));
  vec3 fillDir = normalize(vec3(-0.58, 0.20, -0.55));
  vec3 H = normalize(keyDir + V);

  float dif = max(dot(N, keyDir), 0.0);
  float fil = max(dot(N, fillDir), 0.0);
  float spec = pow(max(dot(N, H), 0.0), 24.0);
  float rim = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0) * uRimContrast;
  float ao = clamp(vAoArmor.x, 0.22, 1.0);
  float c = (0.085 + dif * 0.54 + fil * 0.16 + spec * 0.20) * ao;

  // Smooth matte-satin titanium structural fascia (head, hands, patella knees, lower shins/feet, brief)
  vec3 armDark = vec3(0.76, 0.79, 0.84) * c + vec3(0.20, 0.22, 0.25) * rim;
  vec3 armLight = vec3(0.52, 0.50, 0.48) * (0.18 + c * 1.1) + vec3(0.18, 0.17, 0.16) * rim;
  vec3 armorCol = mix(armLight, armDark, uDarkMode);

  // Band-limited 3-octave directional myofibril strands
  float fw = max(fwidth(vFiberSeam.x), 1e-5);
  float seam = clamp(vFiberSeam.z, 0.0, 1.0);
  float st = muscleStrands(vFiberSeam.xy, fw) * seam * uFiberStriation;

  if (uCutMode == 4) {
    // Mode 4 (studio-clay): Cohesive velvety architectural clay maquette + deep sulcus AO + selective crimson bloom
    float wrapDif = clamp((dot(N, keyDir) + 0.52) / 1.52, 0.0, 1.0);
    float skyFill = 0.5 + 0.5 * N.y;
    float floorBounce = max(0.0, -N.y) * mix(0.24, 0.09, uDarkMode);
    float deepAo = pow(ao, 1.48);
    float gi = (0.24 + 0.56 * wrapDif + 0.18 * skyFill + floorBounce) * mix(0.38, 1.0, deepAo);
    float giStranded = gi * (1.0 + st * 0.14);

    vec3 clayShadow = mix(vec3(0.44, 0.46, 0.49), vec3(0.18, 0.21, 0.25), uDarkMode);
    vec3 clayMid = mix(vec3(0.67, 0.70, 0.73), vec3(0.35, 0.39, 0.44), uDarkMode);
    vec3 clayLight = mix(vec3(0.85, 0.87, 0.89), vec3(0.54, 0.58, 0.64), uDarkMode);
    vec3 clayBase = mix(
      mix(clayShadow, clayMid, smoothstep(0.14, 0.56, giStranded)),
      clayLight,
      smoothstep(0.56, 0.98, giStranded)
    );
    // Subtle smooth fascia lift without polygonal marching-cubes stair-stepping
    float fasciaLift = max(1.0 - smoothstep(0.0, 0.85, seam), vAoArmor.y * 0.55) * 0.13;
    vec3 studioClay =
      mix(clayBase, clayLight * 1.03, fasciaLift) +
      vec3(0.075, 0.08, 0.088) * rim +
      vec3(0.048) * spec * deepAo;

    // Smooth 3-primitive SDF-feathered vHeat drives Main (crimson) & Helps (soft rose) without sawtooth edges
    float activeMask = 1.0 - clamp(vAoArmor.y, 0.0, 1.0);
    float helps = smoothstep(0.22, 0.54, vHeat) * 0.28 * activeMask;
    float mainBurn = smoothstep(0.50, 0.86, vHeat) * 0.94 * activeMask;

    vec3 crimsonShadow = vec3(0.46, 0.085, 0.085);
    vec3 crimsonMid = vec3(0.85, 0.21, 0.185);
    vec3 crimsonHi = vec3(0.97, 0.56, 0.50);
    float hotShade = clamp(gi * (1.0 + st * 0.20), 0.0, 1.12);
    vec3 crimsonBelly =
      mix(crimsonShadow, crimsonMid, smoothstep(0.14, 0.62, hotShade)) +
      (crimsonHi - crimsonMid) * smoothstep(0.64, 1.04, hotShade) * 0.68 +
      vec3(0.18, 0.07, 0.06) * rim +
      vec3(0.28, 0.14, 0.11) * cutBevel;

    vec3 afterHelps = mix(studioClay, crimsonBelly, helps);
    vec3 finalClay = pow(clamp(mix(afterHelps, crimsonBelly, mainBurn), 0.0, 1.0), vec3(1.0 / 1.05));
    fragColor = vec4(finalClay, uGhostPass > 0.5 ? 0.28 : 1.0);
    return;
  }

  float c2 = c * (1.0 + st * 0.44);
  float s1 = smoothstep(0.02, 0.36, c2);
  float s2 = min(1.0, smoothstep(0.38, 0.96, c2) + max(0.0, st) * 0.14);

  vec3 drmMuscle;
  if (uCutMode == 2) {
    // Mode 2 (stabile-3d): Cool obsidian-graphite sculpted plates with deep etched reserve seam grooves
    vec3 grGroove = mix(vec3(0.16, 0.15, 0.14), vec3(0.045, 0.05, 0.056), uDarkMode);
    vec3 grBulk = mix(vec3(0.38, 0.35, 0.32), vec3(0.19, 0.21, 0.23), uDarkMode);
    vec3 grSheen = mix(vec3(0.68, 0.63, 0.58), vec3(0.46, 0.50, 0.54), uDarkMode);
    drmMuscle = mix(mix(grGroove, grBulk, s1), grSheen, s2);
    float grooveCut = smoothstep(0.0, clamp(0.38 * uReserveGap, 0.08, 0.68), seam);
    drmMuscle *= mix(0.28, 1.0, grooveCut);
    drmMuscle += vec3(0.20, 0.22, 0.24) * rim * 0.7;
  } else {
    // Rich anatomical écorché crimson (Nocturne) or warm sculpted terracotta-crimson (Sunlit)
    vec3 mGroove = mix(vec3(0.18, 0.055, 0.045), vec3(0.11, 0.022, 0.020), uDarkMode);
    vec3 mBulk = mix(vec3(0.62, 0.21, 0.16), vec3(0.58, 0.145, 0.115), uDarkMode);
    vec3 mTendon = mix(vec3(0.94, 0.68, 0.60), vec3(0.92, 0.58, 0.50), uDarkMode);
    vec3 meat = mix(mix(mGroove, mBulk, s1), mTendon, s2);
    drmMuscle = meat * 0.84 + vec3(0.22, 0.08, 0.07) * rim;
  }

  // Luminous coral-vermilion prime-mover muscle ignition!
  vec3 hotMeat = mix(
    mix(vec3(0.16, 0.03, 0.02), vec3(0.72, 0.19, 0.14), s1),
    vec3(0.98, 0.66, 0.56),
    s2
  );
  float hi = max(0.0, c - 0.28) * 0.16;
  vec3 activeCol =
    mix(hotMeat * 1.48, vec3(1.0, 0.38, 0.28), 0.36) +
    vec3(1.0, 0.6, 0.4) * hi +
    vec3(0.36, 0.12, 0.08) * rim +
    vec3(0.38, 0.20, 0.14) * cutBevel;

  vec3 muscleCol = mix(drmMuscle, activeCol, fire);
  vec3 col = pow(clamp(mix(muscleCol, armorCol, armor), 0.0, 1.0), vec3(1.0 / 1.15));
  fragColor = vec4(col, uGhostPass > 0.5 ? 0.28 : 1.0);
}
`;

export const CUT3D_MESH_VERT_GLSL = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aFiber;
layout(location = 3) in vec4 aMeta;
uniform mat4 uViewProj;
out vec3 vWorldPos;
out vec3 vSmoothNormal;
out vec4 vMeta;
void main() {
  vWorldPos = aPos;
  vSmoothNormal = aNormal;
  vMeta = aMeta;
  gl_Position = uViewProj * vec4(aPos, 1.0);
}
`;

export const CUT3D_MESH_FRAG_GLSL = `#version 300 es
precision highp float;
in vec3 vWorldPos;
in vec3 vSmoothNormal;
in vec4 vMeta;
uniform vec3 uCamPos;
uniform float uDarkMode;
uniform float uStudioClay;
out vec4 fragColor;

void main() {
  vec3 N = normalize(vSmoothNormal + vec3(1e-7));
  vec3 V = normalize(uCamPos - vWorldPos);
  if (dot(N, V) < 0.0) {
    N = -N;
  }
  vec3 keyDir = normalize(vec3(0.55, 0.65, 0.48));
  vec3 H = normalize(keyDir + V);
  float dif = max(dot(N, keyDir), 0.0);
  float rim = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.6);
  float matRole = vMeta.x;
  float alpha = vMeta.w;

  vec3 col;
  if (uStudioClay > 0.5 && matRole > 1.5) {
    // Monochromatic satin architectural clay-silver & brushed aluminum equipment (MoveKit studio style)
    float wrapDif = clamp((dot(N, keyDir) + 0.42) / 1.42, 0.0, 1.0);
    float bounce = max(0.0, -N.y) * mix(0.22, 0.08, uDarkMode);
    float lit = 0.34 + 0.64 * wrapDif + bounce;
    if (matRole > 4.5) {
      vec3 scr = mix(vec3(0.22, 0.24, 0.27), vec3(0.10, 0.12, 0.15), uDarkMode);
      float sp = pow(max(dot(N, H), 0.0), 72.0) * 0.55;
      col = scr * lit + vec3(0.85, 0.88, 0.92) * sp + scr * rim * 0.35;
    } else if (matRole > 3.5) {
      vec3 redAcc = mix(vec3(0.84, 0.20, 0.20), vec3(0.88, 0.22, 0.22), uDarkMode);
      float sp = pow(max(dot(N, H), 0.0), 44.0) * 0.38;
      col = redAcc * lit + vec3(1.0, 0.92, 0.90) * sp;
    } else {
      bool isSteel = matRole > 2.5;
      vec3 pewter = mix(vec3(0.54, 0.57, 0.61), vec3(0.29, 0.32, 0.36), uDarkMode);
      vec3 brushed = mix(vec3(0.70, 0.73, 0.77), vec3(0.48, 0.52, 0.57), uDarkMode);
      vec3 base = isSteel ? brushed : pewter;
      float sp = pow(max(dot(N, H), 0.0), isSteel ? 48.0 : 22.0) * (isSteel ? 0.38 : 0.16);
      col = base * lit + vec3(0.96, 0.97, 0.99) * sp + base * rim * 0.22;
    }
    fragColor = vec4(clamp(col, 0.0, 1.0), alpha);
    return;
  }

  if (matRole > 4.5) {
    // Glossy obsidian Gorilla-Glass Peloton touchscreen display
    vec3 glassBase = mix(vec3(0.065, 0.072, 0.086), vec3(0.045, 0.052, 0.065), uDarkMode);
    float sp = pow(max(dot(N, H), 0.0), 96.0) * 0.92;
    float sheen = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.1);
    col = glassBase * (0.55 + 0.65 * dif) + vec3(0.92, 0.95, 1.0) * sp + vec3(0.16, 0.20, 0.26) * sheen;
  } else if (matRole > 3.5) {
    // Signature Peloton anodized crimson-red accent (resistance knob, brake caliper, badge)
    vec3 redBase = mix(vec3(0.84, 0.13, 0.15), vec3(0.90, 0.16, 0.18), uDarkMode);
    float sp = pow(max(dot(N, H), 0.0), 52.0) * 0.62;
    col = redBase * (0.30 + 0.88 * dif) + vec3(1.0, 0.92, 0.90) * sp + redBase * rim * 0.42;
  } else if (matRole > 1.5) {
    bool isSteel = matRole > 2.5;
    vec3 ironCol = mix(vec3(0.14, 0.135, 0.13), vec3(0.09, 0.095, 0.105), uDarkMode);
    vec3 steelCol = mix(vec3(0.42, 0.44, 0.47), vec3(0.52, 0.56, 0.60), uDarkMode);
    vec3 base = isSteel ? steelCol : ironCol;
    float sp = pow(max(dot(N, H), 0.0), isSteel ? 64.0 : 28.0) * (isSteel ? 0.75 : 0.28);
    col = base * (0.28 + 0.92 * dif) + vec3(0.95, 0.93, 0.90) * sp + base * rim * 0.45;
  } else {
    // 3D translucent motion cut-wake ribbon
    col = mix(vec3(0.88, 0.26, 0.16), vec3(1.0, 0.44, 0.30), 0.35 + 0.65 * dif) + vec3(0.3, 0.12, 0.08) * rim;
  }
  fragColor = vec4(clamp(col, 0.0, 1.0), alpha);
}
`;

export const CUT3D_BG_VERT_GLSL = `#version 300 es
precision highp float;
const vec2 QUAD[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
out vec2 vUv;
void main() {
  vec2 p = QUAD[gl_VertexID];
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}
`;

export const CUT3D_BG_FRAG_GLSL = `#version 300 es
precision highp float;
in vec2 vUv;
uniform float uDarkMode;
uniform float uStudioClay;
uniform vec3 uCamPos;
uniform vec3 uCamFwd;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform float uTanHalfFov;
uniform float uAspect;
uniform vec2 uAnchorXZ;
uniform vec4 uShadowPts[6];
out vec4 fragColor;

void main() {
  vec2 centered = vUv - vec2(0.5, 0.52);
  float glow = exp(-dot(centered, centered) * 2.2);
  vec3 darkBg = uStudioClay > 0.5
    ? mix(vec3(0.082, 0.092, 0.108), vec3(0.148, 0.164, 0.188), glow)
    : mix(vec3(0.068, 0.075, 0.078), vec3(0.142, 0.156, 0.160), glow);
  vec3 lightBg = uStudioClay > 0.5
    ? mix(vec3(0.892, 0.902, 0.916), vec3(0.965, 0.970, 0.978), glow)
    : mix(vec3(0.918, 0.892, 0.848), vec3(0.974, 0.956, 0.926), glow);
  vec3 col = mix(lightBg, darkBg, uDarkMode);

  vec2 ndc = vUv * 2.0 - 1.0;
  vec3 rd = normalize(uCamFwd + ndc.x * uAspect * uTanHalfFov * uCamRight + ndc.y * uTanHalfFov * uCamUp);
  if (rd.y < -0.004 && uCamPos.y > 0.0) {
    float tFloor = -uCamPos.y / rd.y;
    if (tFloor > 0.0 && tFloor < 14.0) {
      vec3 fp = uCamPos + rd * tFloor;
      float radM = length(fp.xz - uAnchorXZ);
      float cove = exp(-radM * radM * 0.24);
      vec3 floorTint = uStudioClay > 0.5
        ? mix(vec3(0.865, 0.878, 0.894), vec3(0.062, 0.070, 0.082), uDarkMode)
        : mix(vec3(0.84, 0.79, 0.72), vec3(0.046, 0.052, 0.054), uDarkMode);
      col = mix(col, floorTint, cove * (uStudioClay > 0.5 ? 0.42 : 0.58));

      float occ = 0.0;
      for (int i = 0; i < 6; i += 1) {
        vec4 sp = uShadowPts[i];
        if (sp.w > 0.001) {
          float d = length(fp.xz - sp.xy);
          occ = max(occ, sp.w * exp(-d * sp.z));
        }
      }
      col *= 1.0 - occ * mix(uStudioClay > 0.5 ? 0.24 : 0.32, 0.60, uDarkMode) * cove;

      if (uStudioClay < 0.5) {
        float fw = max(fwidth(radM), 0.003);
        float ring = (1.0 - smoothstep(0.0, fw * 1.5, abs(radM - 0.78))) * cove;
        vec3 ringCol = mix(vec3(0.58, 0.53, 0.46), vec3(0.21, 0.24, 0.25), uDarkMode);
        col = mix(col, ringCol, ring * 0.3);
      }
    }
  }
  fragColor = vec4(col, 1.0);
}
`;
