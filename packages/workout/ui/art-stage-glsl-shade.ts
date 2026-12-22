export const GLSL_STUDIO_SHADING = `
vec3 shadeMaterialLinear(
  vec3 ro,
  vec3 pos,
  vec3 nor,
  vec3 rd,
  float matId,
  float enterT,
  vec2 screenUv,
  vec3 keyDir,
  vec3 fillDir,
  vec3 rimDir,
  bool fullShadow
) {
  vec3 V = -rd;
  float NdotV = clamp(dot(nor, V), 0.0, 1.0);
  float NdotL = dot(nor, keyDir);
  float wrapDiff = clamp((NdotL + 0.30) / 1.30, 0.0, 1.0);
  float strictDiff = max(NdotL, 0.0);
  float fillDiff = clamp(dot(nor, fillDir) * 0.5 + 0.5, 0.0, 1.0);
  float rim = clamp(dot(nor, rimDir), 0.0, 1.0) * pow(1.0 - NdotV, 2.2);
  float fresnel = pow(1.0 - NdotV, 4.0);
  float ao = calcAO(pos, nor);
  float selfShad = (fullShadow && strictDiff > 0.015)
    ? calcSoftShadow(pos + nor * 0.004, keyDir, 0.015, 1.45, 9.5)
    : 1.0;
  float litDiff = mix(wrapDiff * 0.28, strictDiff, 0.74) * mix(0.28, 1.0, selfShad);

  vec3 accent = accentLinear();
  vec3 H = normalize(keyDir + V);
  float NdotH = max(dot(nor, H), 0.0);

  if (matId >= MAT_IRON - 0.1) {
    vec3 baseCol = mix(vec3(0.036, 0.034, 0.033), vec3(0.026, 0.028, 0.033), uDarkMode);
    float shininess = 42.0;
    float specBoost = 0.48;
    if (abs(matId - MAT_STEEL) < 0.2) {
      baseCol = mix(vec3(0.24, 0.25, 0.27), vec3(0.46, 0.49, 0.54), uDarkMode);
      shininess = 112.0;
      specBoost = 1.45;
    } else if (abs(matId - MAT_BAND) < 0.2) {
      baseCol = accent * 1.2;
      shininess = 56.0;
      specBoost = 0.72;
    }
    float spec = pow(NdotH, shininess) * specBoost * (0.35 + 0.65 * selfShad);
    vec3 amb = mix(vec3(0.44, 0.46, 0.52), vec3(0.10, 0.12, 0.17), uDarkMode);
    vec3 col = baseCol * (amb * 0.55 + 1.55 * litDiff) * ao;
    col += vec3(1.15, 1.08, 0.98) * spec;
    col += mix(vec3(0.88, 0.85, 0.80), accent * 1.3, 0.48) * rim * 0.68;
    return col;
  }

  bool isShoe = abs(matId - MAT_SHOE) < 0.2;
  float heat = (isShoe || uGhostPass > 0.5) ? 0.0 : sampleMuscleHeat(pos);
  float heatMask = smoothstep(0.14, 0.88, heat);

  if (uSculptStyle == 0) {
    // Sunlit Parian bisque marble (Light) vs Patinated museum satin dark bronze (Dark)
    vec3 lightAlbedo = isShoe ? vec3(0.22, 0.18, 0.15) : vec3(0.95, 0.89, 0.82);
    vec3 darkAlbedo = isShoe ? vec3(0.032, 0.028, 0.025) : vec3(0.096, 0.075, 0.060);
    vec3 albedo = mix(lightAlbedo, darkAlbedo, uDarkMode);

    vec3 keyCol = mix(vec3(1.38, 1.24, 1.05), vec3(1.75, 1.36, 1.04), uDarkMode);
    vec3 coolFillCol = mix(vec3(0.19, 0.22, 0.28), vec3(0.038, 0.045, 0.062), uDarkMode);
    vec3 bounceCol = mix(vec3(0.22, 0.16, 0.10), vec3(0.065, 0.030, 0.014), uDarkMode);

    float skyW = 0.45 + 0.55 * nor.y;
    float bounceW = clamp(0.55 - 0.45 * nor.y, 0.0, 1.0) * exp(-max(pos.y, 0.0) * 1.3);

    vec3 lighting = (coolFillCol * (0.45 * skyW + 0.55 * fillDiff) + bounceCol * bounceW + keyCol * litDiff) * ao;
    vec3 col = albedo * lighting;

    // Sculptural active-muscle illumination:
    // Light Mode transitions ivory porcelain smoothly into warm kiln-fired terracotta-amber glaze;
    // Dark Mode illuminates patinated bronze from within with molten copper-amber subsurface warmth.
    if (heatMask > 0.005) {
      vec3 activeClayLight = vec3(0.76, 0.20, 0.045) * (0.38 + 0.92 * litDiff) * mix(0.55, 1.0, ao);
      vec3 activeSubsurfaceLight = vec3(0.96, 0.36, 0.075) * pow(heatMask, 1.35) * 0.28;
      vec3 activeTargetLight = activeClayLight + activeSubsurfaceLight;

      vec3 activeBronzeDark = col + vec3(0.98, 0.28, 0.055) * heatMask * (0.48 + 0.46 * wrapDiff);
      activeBronzeDark += vec3(1.25, 0.62, 0.16) * pow(heatMask, 1.6) * (0.28 + 0.45 * pow(1.0 - NdotV, 1.6));

      col = mix(
        mix(col, activeTargetLight, heatMask * 0.68),
        activeBronzeDark,
        uDarkMode
      );
    }

    // Dual-lobe satin sheen + crisp ceramic/bronze highlight
    float satinSheen = pow(NdotH, 18.0) * mix(0.08, 0.26, uDarkMode);
    float crispSpec = pow(NdotH, mix(52.0, 88.0, uDarkMode)) * mix(0.22, 0.58, uDarkMode);
    float specMask = (0.30 + 0.70 * selfShad) * ao;
    vec3 specCol = mix(vec3(1.05, 0.99, 0.92), vec3(1.18, 0.92, 0.70), uDarkMode);
    vec3 rimCol = mix(vec3(1.12, 1.02, 0.90), vec3(1.10, 0.58, 0.30), uDarkMode);

    col += specCol * (satinSheen + crispSpec) * specMask;
    col += rimCol * (rim * mix(0.36, 0.72, uDarkMode) + fresnel * mix(0.10, 0.22, uDarkMode));
    return col;
  }

  if (uSculptStyle == 1) {
    // Smoked-graphite optical crystal (Light) & obsidian-titanium glass (Dark) with live 12-muscle myofascial core
    vec2 internalCore = (isShoe || uGhostPass > 0.5)
      ? vec2(0.06, 0.0)
      : evaluateInternalMyofascialCore(ro, rd, enterT);
    float structFilament = internalCore.x;
    float muscleVol = clamp(max(internalCore.y * 0.78, heatMask * 0.52), 0.0, 0.96);

    vec3 shellTint = mix(vec3(0.25, 0.30, 0.38), vec3(0.032, 0.044, 0.068), uDarkMode);
    vec3 refrBg = shadeBackdropLinear(clamp(screenUv + nor.xy * 0.055, 0.0, 1.0));
    vec3 glassBase = mix(refrBg, shellTint, mix(0.74, 0.66, uDarkMode));

    vec3 alignCol = mix(vec3(0.55, 0.64, 0.78), vec3(0.28, 0.38, 0.56), uDarkMode);
    vec3 hotMuscle = mix(accent * 1.02, vec3(1.18, 0.60, 0.14), clamp(muscleVol * 0.72, 0.0, 1.0));
    float spec = pow(NdotH, 118.0) * 1.2;
    vec3 edgeCol = mix(vec3(0.95, 1.0, 1.08), vec3(0.55, 0.72, 1.05), uDarkMode);

    vec3 col = glassBase * (0.46 + 0.56 * wrapDiff) * mix(0.55, 1.0, ao);
    col += alignCol * structFilament * mix(0.32, 0.44, uDarkMode);
    col += hotMuscle * muscleVol * mix(0.96, 1.08, uDarkMode);
    col += edgeCol * (fresnel * 0.76 + rim * 0.70) + vec3(1.2) * spec;
    return col;
  }

  // Style 2: Smooth sculpted mineral stone whose 3D topographic contour isolines ignite over active muscles
  float flowCoord = dot(pos - uJoints[0], uTorsoUp) * 22.0 + dot(pos - uJoints[0], uTorsoFwd) * 6.0;
  float fw = max(fwidth(flowCoord), 0.008);
  float distToIsoline = abs(fract(flowCoord) - 0.5);
  float isoline = (1.0 - smoothstep(0.0, fw * 1.38, distToIsoline)) * (1.0 - smoothstep(0.32, 0.72, fw));

  vec3 stoneLight = isShoe ? vec3(0.22, 0.29, 0.27) : vec3(0.75, 0.83, 0.80);
  vec3 stoneDark = isShoe ? vec3(0.014, 0.026, 0.023) : vec3(0.032, 0.058, 0.052);
  if (uWarmAura > 0.5) {
    stoneLight = isShoe ? vec3(0.28, 0.23, 0.18) : vec3(0.86, 0.78, 0.67);
    stoneDark = isShoe ? vec3(0.028, 0.019, 0.011) : vec3(0.062, 0.040, 0.022);
  }
  vec3 stoneBase = mix(stoneLight, stoneDark, uDarkMode);
  float underAura = clamp(0.58 - 0.42 * nor.y, 0.0, 1.0) * exp(-max(pos.y, 0.0) * 1.1);
  float stoneSpec = pow(NdotH, 68.0) * (0.35 + 0.65 * selfShad);

  vec3 col = stoneBase * (0.28 + 0.24 * fillDiff + 1.00 * litDiff) * ao;
  if (!isShoe) {
    // Dormant zones keep calm subtle contour etchings; active muscle bellies ignite bright isolines + mineral glow
    vec3 dormantLine = mix(accent * 0.55, accent * 0.72, uDarkMode);
    vec3 activeLine = mix(accent * 1.25, mix(accent * 1.65, vec3(1.15, 1.05, 0.78), 0.28), uDarkMode);
    float lineWeight = mix(mix(0.26, 0.34, uDarkMode), 0.96, heatMask);
    col = mix(col, mix(dormantLine, activeLine, heatMask), isoline * lineWeight);
    col += accent * heatMask * (mix(0.28, 0.62, uDarkMode) + 0.26 * wrapDiff);
  }
  col += accent * underAura * mix(0.20, 0.58, uDarkMode);
  col += mix(vec3(1.0), accent * 1.35, 0.62) * (rim * mix(0.44, 0.88, uDarkMode) + fresnel * 0.26 + stoneSpec * 0.46);
  return col;
}

vec3 shadeStudioFloor(vec3 floorPos, vec3 rd, vec2 screenUv, vec3 keyDir, vec3 fillDir, vec3 rimDir) {
  vec3 bg = shadeBackdropLinear(screenUv);
  vec2 relXZ = floorPos.xz - uAnchorXZ;
  float radialM = length(relXZ);
  float coveFade = exp(-radialM * radialM * 0.15);
  if (coveFade < 0.008) {
    return bg;
  }

  vec3 floorBase;
  if (uSculptStyle == 0) {
    floorBase = mix(vec3(0.75, 0.66, 0.55), vec3(0.017, 0.013, 0.010), uDarkMode);
  } else if (uSculptStyle == 1) {
    floorBase = mix(vec3(0.72, 0.76, 0.83), vec3(0.011, 0.014, 0.021), uDarkMode);
  } else {
    floorBase = mix(vec3(0.69, 0.79, 0.76), vec3(0.007, 0.018, 0.016), uDarkMode);
    if (uWarmAura > 0.5) {
      floorBase = mix(vec3(0.78, 0.69, 0.57), vec3(0.018, 0.012, 0.007), uDarkMode);
    }
  }

  float shad = calcSoftShadow(floorPos + vec3(0.0, 0.004, 0.0), keyDir, 0.015, 2.8, 8.2);
  float contactShad = calcFloorContactShadow(floorPos);
  float shadowFactor = mix(mix(0.58, 0.24, uDarkMode), 1.0, shad) * contactShad;
  vec3 col = floorBase * shadowFactor;

  if (radialM < 1.8 && uGhostPass < 0.5) {
    vec3 reflRd = normalize(reflect(rd, vec3(0.0, 1.0, 0.0)));
    vec2 reflHit = raymarchAthlete(floorPos + vec3(0.0, 0.005, 0.0), reflRd, 1.65);
    if (reflHit.x > 0.0) {
      vec3 rPos = floorPos + vec3(0.0, 0.005, 0.0) + reflRd * reflHit.x;
      vec3 rNor = calcNormal(rPos);
      vec3 rCol = shadeMaterialLinear(
        floorPos,
        rPos,
        rNor,
        reflRd,
        reflHit.y,
        reflHit.x,
        screenUv,
        keyDir,
        fillDir,
        rimDir,
        false
      );
      float reflWeight = exp(-reflHit.x * 2.2) * (1.0 - smoothstep(1.1, 1.8, radialM)) * mix(0.08, 0.22, uDarkMode);
      col = mix(col, rCol, reflWeight);
    }
  }

  vec3 accent = accentLinear();

  if (uSculptStyle == 1 && radialM < 1.15) {
    float fwR = max(fwidth(radialM), 0.0025);
    float ringInner = 1.0 - smoothstep(0.0, fwR * 1.4, abs(radialM - 0.46));
    float ringOuter = 1.0 - smoothstep(0.0, fwR * 1.4, abs(radialM - 0.86));
    float angleDeg = degrees(atan(relXZ.y, relXZ.x)) + 180.0;
    float mod15 = abs(mod(angleDeg + 7.5, 15.0) - 7.5);
    float mod90 = abs(mod(angleDeg + 45.0, 90.0) - 45.0);
    float fwA = max(fwidth(angleDeg), 0.25);
    float isMajor = 1.0 - smoothstep(0.0, 1.5, mod90);
    float tickIn = mix(0.81, 0.75, isMajor);
    float inTickSpan = smoothstep(tickIn - fwR, tickIn, radialM) * (1.0 - smoothstep(0.91, 0.91 + fwR, radialM));
    float tickLine = (1.0 - smoothstep(0.0, fwA * 1.15, mod15)) * inTickSpan;

    vec3 lineMuted = mix(vec3(0.34, 0.38, 0.46), vec3(0.22, 0.26, 0.34), uDarkMode);
    col = mix(col, lineMuted, (ringInner * 0.38 + ringOuter * 0.58));
    col = mix(col, mix(lineMuted, accent * 1.3, isMajor), tickLine * mix(0.48, 0.92, isMajor));
  }

  if (uSculptStyle == 2 && radialM < 1.25) {
    float pulse = (0.5 + 0.5 * sin(uTime * 1.65)) * 0.5 + uGroundForce * 0.5;
    float fwR = max(fwidth(radialM), 0.003);
    float r1 = 1.0 - smoothstep(0.0, fwR * 1.5, abs(radialM - (0.38 + pulse * 0.035)));
    float r2 = 1.0 - smoothstep(0.0, fwR * 1.5, abs(radialM - (0.68 + pulse * 0.040)));
    float r3 = 1.0 - smoothstep(0.0, fwR * 1.5, abs(radialM - (0.98 + pulse * 0.045)));
    float pool = exp(-radialM * radialM * 2.1) * (0.14 + 0.14 * pulse);
    col += accent * (pool * mix(0.38, 1.0, uDarkMode) + (r1 * 0.55 + r2 * 0.34 + r3 * 0.20));
  }

  return mix(bg, col, coveFade);
}

vec3 acesFilm(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}
`;
