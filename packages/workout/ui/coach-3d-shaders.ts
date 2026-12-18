import type { CoachCharacterConfig } from '@repo/workout/types/coach-character';
import * as THREE from 'three';

export type ModularBodyUniforms = {
  uSkinColor: { value: THREE.Color };
  uTopColor: { value: THREE.Color };
  uTopAccent: { value: THREE.Color };
  uBottomColor: { value: THREE.Color };
  uShoeColor: { value: THREE.Color };
  uAccentColor: { value: THREE.Color };
  /** 0=ringer, 1=tank, 2=hoodie, 3=solid */
  uTopStyle: { value: number };
  /** 0=shorts, 1=joggers, 2=leggings */
  uBottomStyle: { value: number };
  uBlink: { value: number };
  uHeadCenter: { value: THREE.Vector3 };
  uHeadRadius: { value: number };
  uTotalHeight: { value: number };
};

export type ModularBodyMaterialBundle = {
  readonly material: THREE.MeshStandardMaterial;
  readonly uniforms: ModularBodyUniforms;
};

function topStyleIndex(style: CoachCharacterConfig['topStyle']): number {
  if (style === 'tank') {
    return 1;
  }
  if (style === 'hoodie') {
    return 2;
  }
  if (style === 'solid') {
    return 3;
  }
  return 0;
}

function bottomStyleIndex(style: CoachCharacterConfig['bottomStyle']): number {
  if (style === 'joggers') {
    return 1;
  }
  if (style === 'leggings') {
    return 2;
  }
  return 0;
}

const CEL_SPIDERVERSE_SNIPPET = `
  vec3 litBase = outgoingLight / max(diffuseColor.rgb, vec3(0.05));
  float lum = dot(litBase, vec3(0.299, 0.587, 0.114));
  float band1 = smoothstep(0.30, 0.37, lum);
  float band2 = smoothstep(0.76, 0.83, lum);
  vec2 hc = gl_FragCoord.xy * 0.28;
  vec2 rot = vec2(hc.x * 0.707 - hc.y * 0.707, hc.x * 0.707 + hc.y * 0.707);
  float dotDist = length(fract(rot) - 0.5);
  float halftone = smoothstep(0.25, 0.36, dotDist);
  vec3 shadowTint = diffuseColor.rgb * vec3(0.68, 0.66, 0.80) * mix(0.86, 1.0, halftone);
  vec3 midTone = diffuseColor.rgb * 1.04;
  vec3 hiTone = min(vec3(1.0), diffuseColor.rgb * 1.20 + vec3(0.045, 0.04, 0.025));
  vec3 cel = mix(shadowTint, midTone, band1);
  cel = mix(cel, hiTone, band2);
  float rimF = pow(1.0 - max(dot(normalize(vNormal), normalize(vViewPosition)), 0.0), 2.5);
  float celRim = smoothstep(0.46, 0.64, rimF * band1);
  cel = mix(cel, min(vec3(1.0), diffuseColor.rgb * 1.22 + vec3(0.13, 0.12, 0.09)), celRim * 0.52);
  outgoingLight = cel;
  #include <opaque_fragment>
`;

/** Option B (Wind Waker / Spider-Verse) cel shader for textured presets & rigid attachments. */
export function createCelMaterial(
  orig: THREE.Material | { color: number },
): THREE.MeshStandardMaterial {
  const src = orig instanceof THREE.MeshStandardMaterial ? orig : null;
  const fallbackColor = orig instanceof THREE.Material ? 0xff_ff_ff : orig.color;
  const mat = new THREE.MeshStandardMaterial({
    color: src ? src.color.clone() : new THREE.Color(fallbackColor),
    map: src?.map ?? null,
    normalMap: src?.normalMap ?? null,
    roughness: 0.92,
    metalness: 0,
    envMapIntensity: 0.35,
    vertexColors: Boolean(src?.vertexColors),
  });
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      CEL_SPIDERVERSE_SNIPPET,
    );
  };
  mat.customProgramCacheKey = () => 'fond-cel-spiderverse-v1';
  return mat;
}

/**
 * Option B modular cel material for clean CC0 humanoid bases.
 * Maps normalized rest-pose vertex coordinates (`aRestPos`) to customizable skin,
 * ringer/tank/hoodie top, shorts/joggers/leggings, socks, sneakers, and an expressive
 * blinking face with zero texture memory and zero extra draw calls.
 */
export function createModularBodyMaterial(
  config: CoachCharacterConfig,
  headCenter: THREE.Vector3,
  headRadius: number,
  totalHeight: number,
): ModularBodyMaterialBundle {
  const uniforms: ModularBodyUniforms = {
    uSkinColor: { value: new THREE.Color(config.skinTone) },
    uTopColor: { value: new THREE.Color(config.topColor) },
    uTopAccent: { value: new THREE.Color(config.topAccent) },
    uBottomColor: { value: new THREE.Color(config.bottomColor) },
    uShoeColor: { value: new THREE.Color(config.shoeColor) },
    uAccentColor: { value: new THREE.Color(config.accentColor) },
    uTopStyle: { value: topStyleIndex(config.topStyle) },
    uBottomStyle: { value: bottomStyleIndex(config.bottomStyle) },
    uBlink: { value: 0 },
    uHeadCenter: { value: headCenter.clone() },
    uHeadRadius: { value: headRadius },
    uTotalHeight: { value: totalHeight },
  };

  const mat = new THREE.MeshStandardMaterial({
    color: 0xff_ff_ff,
    roughness: 0.92,
    metalness: 0,
    envMapIntensity: 0.35,
  });

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         attribute vec3 aRestPos;
         varying vec3 vRestPos;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vRestPos = aRestPos;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vRestPos;
         uniform vec3 uSkinColor;
         uniform vec3 uTopColor;
         uniform vec3 uTopAccent;
         uniform vec3 uBottomColor;
         uniform vec3 uShoeColor;
         uniform vec3 uAccentColor;
         uniform float uTopStyle;
         uniform float uBottomStyle;
         uniform float uBlink;
         uniform vec3 uHeadCenter;
         uniform float uHeadRadius;
         uniform float uTotalHeight;`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
         float h = vRestPos.y / max(0.5, uTotalHeight);
         float ax = abs(vRestPos.x);
         vec3 modCol = uSkinColor;
         vec3 seamInk = vec3(0.16, 0.14, 0.19);
         float seamMask = 0.0;

         // 1. Sneakers & Rubber Sole (crisp cel bands)
         float isShoe = 1.0 - smoothstep(0.068, 0.072, h);
         float isSole = 1.0 - smoothstep(0.018, 0.021, h);
         vec3 shoePaint = mix(uShoeColor, uAccentColor, isSole * 0.92);
         modCol = mix(modCol, shoePaint, isShoe);
         seamMask += (1.0 - smoothstep(0.0, 0.003, abs(h - 0.070))) * 0.55;

         // 2. Crew Socks (visible with shorts or joggers)
         float sockTop = uBottomStyle < 0.5 ? 0.175 : 0.115;
         float inSock = smoothstep(0.070, 0.073, h) * (1.0 - smoothstep(sockTop - 0.002, sockTop + 0.002, h));
         float sockStripe = smoothstep(sockTop - 0.032, sockTop - 0.029, h) * (1.0 - smoothstep(sockTop - 0.018, sockTop - 0.015, h));
         vec3 sockCol = mix(vec3(0.96, 0.95, 0.91), uAccentColor, sockStripe);
         modCol = mix(modCol, sockCol, inSock);
         seamMask += (1.0 - smoothstep(0.0, 0.0025, abs(h - sockTop))) * 0.45;

         // 3. Bottoms (shorts vs joggers vs leggings)
         float pantHem = uBottomStyle < 0.5 ? 0.365 : (uBottomStyle < 1.5 ? 0.112 : 0.076);
         float inPants = smoothstep(pantHem - 0.0025, pantHem + 0.0025, h) * (1.0 - smoothstep(0.548, 0.553, h));
         float waistBand = smoothstep(0.530, 0.533, h) * (1.0 - smoothstep(0.551, 0.555, h));
         vec3 pantPaint = mix(uBottomColor, uTopAccent, waistBand * 0.42);
         modCol = mix(modCol, pantPaint, inPants);
         seamMask += (1.0 - smoothstep(0.0, 0.0025, abs(h - pantHem))) * 0.5;

         // 4. Tops (0=ringer, 1=tank, 2=hoodie, 3=solid) with crisp cel cuffs & hems
         float armLimit = uTopStyle > 1.5 && uTopStyle < 2.5 ? 0.59 : (uTopStyle > 0.5 && uTopStyle < 1.5 ? 0.17 : 0.31);
         float inTorso = smoothstep(0.545, 0.549, h) * (1.0 - smoothstep(0.822, 0.827, h));
         float inSleeve = (1.0 - smoothstep(armLimit - 0.003, armLimit + 0.003, ax)) * smoothstep(0.545, 0.549, h) * (1.0 - smoothstep(0.840, 0.846, h));
         float neckDist = length(vec2(vRestPos.x * 1.18, (h - 0.838) * 1.48));
         float neckHole = 1.0 - smoothstep(0.059, 0.064, neckDist);
         float inTop = clamp(max(inTorso * (1.0 - smoothstep(0.195, 0.202, ax)), inSleeve) * (1.0 - neckHole), 0.0, 1.0);
         vec3 topPaint = uTopColor;
         if (uTopStyle < 0.5) {
           float stripe1 = smoothstep(0.686, 0.690, h) * (1.0 - smoothstep(0.734, 0.738, h));
           float stripe2 = smoothstep(0.752, 0.755, h) * (1.0 - smoothstep(0.768, 0.771, h));
           float collarRing = smoothstep(0.060, 0.064, neckDist) * (1.0 - smoothstep(0.084, 0.088, neckDist));
           topPaint = mix(topPaint, uTopAccent, clamp(stripe1 + stripe2 * 0.9 + collarRing, 0.0, 1.0));
         } else if (uTopStyle > 1.5 && uTopStyle < 2.5) {
           float cuff = smoothstep(armLimit - 0.042, armLimit - 0.038, ax) * (1.0 - smoothstep(armLimit - 0.004, armLimit + 0.001, ax));
           float hemBand = smoothstep(0.546, 0.550, h) * (1.0 - smoothstep(0.572, 0.576, h));
           topPaint = mix(topPaint, uTopAccent, clamp(cuff + hemBand * 0.85, 0.0, 1.0));
         }
         modCol = mix(modCol, topPaint, inTop);
         seamMask += (1.0 - smoothstep(0.0, 0.0028, abs(h - 0.547))) * (1.0 - smoothstep(0.21, 0.23, ax)) * 0.55;
         seamMask += (1.0 - smoothstep(0.0, 0.0035, abs(ax - armLimit))) * step(0.68, h) * step(h, 0.85) * 0.5;
         modCol = mix(modCol, seamInk, clamp(seamMask, 0.0, 0.65));

         // 5. Expressive Wind Waker / Ghibli Blinking Face on front of Head
         vec3 hp = (vRestPos - uHeadCenter) / max(0.05, uHeadRadius);
         if (hp.z > 0.25 && abs(hp.x) < 0.88 && abs(hp.y) < 0.88) {
           vec2 fp = hp.xy / max(0.55, hp.z);
           float openY = mix(1.0, 0.14, uBlink);
           vec2 ep = vec2((abs(fp.x) - 0.27) / 0.82, (fp.y + 0.04) / (1.12 * openY));
           float eye = 1.0 - smoothstep(0.088, 0.108, length(ep));
           float glint = 1.0 - smoothstep(0.024, 0.038, length(fp - vec2(sign(fp.x) * 0.27 - 0.026, -0.005)));
           // Gentle brows above eyes
           vec2 brp = vec2(abs(fp.x) - 0.27, (fp.y - 0.14) * 3.4);
           float brow = (1.0 - smoothstep(0.085, 0.115, length(brp))) * 0.72;
           // Warm rosy cheeks
           vec2 bp = vec2((abs(fp.x) - 0.43) * 0.82, (fp.y + 0.20) * 1.25);
           float blush = (1.0 - smoothstep(0.06, 0.22, length(bp))) * 0.38;
           // Friendly smile arc
           float smileR = abs(length(fp - vec2(0.0, -0.14)) - 0.17);
           float smile = (1.0 - smoothstep(0.020, 0.036, smileR)) * smoothstep(-0.20, -0.26, fp.y) * (1.0 - smoothstep(0.14, 0.19, abs(fp.x)));
           vec3 inkCol = vec3(0.15, 0.12, 0.16);
           modCol = mix(modCol, vec3(0.95, 0.54, 0.50), blush);
           modCol = mix(modCol, inkCol, clamp(eye + brow + smile * 0.94, 0.0, 1.0));
           modCol = mix(modCol, vec3(1.0), glint * (1.0 - uBlink) * 0.92);
         }

         diffuseColor.rgb *= modCol;`,
      )
      .replace('#include <opaque_fragment>', CEL_SPIDERVERSE_SNIPPET);
  };
  mat.customProgramCacheKey = () => 'fond-modular-cel-body-v2';
  return { material: mat, uniforms };
}

export function updateModularBodyUniforms(
  uniforms: ModularBodyUniforms,
  config: CoachCharacterConfig,
): void {
  uniforms.uSkinColor.value.set(config.skinTone);
  uniforms.uTopColor.value.set(config.topColor);
  uniforms.uTopAccent.value.set(config.topAccent);
  uniforms.uBottomColor.value.set(config.bottomColor);
  uniforms.uShoeColor.value.set(config.shoeColor);
  uniforms.uAccentColor.value.set(config.accentColor);
  uniforms.uTopStyle.value = topStyleIndex(config.topStyle);
  uniforms.uBottomStyle.value = bottomStyleIndex(config.bottomStyle);
}

/**
 * Depth-biased view-space ink hull. When `taperHands` is enabled, uses `aRestPos`
 * to thin outlines to 28% on hands & fingers so thin digits never turn into black claws.
 */
export function createInkOutlineMaterial(
  thicknessMeters: number,
  inkHex: number,
  taperHands = false,
): THREE.MeshLambertMaterial {
  const mat = new THREE.MeshLambertMaterial({
    color: 0x00_00_00,
    emissive: inkHex,
    side: THREE.BackSide,
  });
  mat.onBeforeCompile = (shader) => {
    if (taperHands) {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        `#include <common>
         attribute vec3 aRestPos;`,
      );
    }
    const thickExpr = taperHands
      ? `(${thicknessMeters.toFixed(4)} * mix(1.0, 0.28, smoothstep(0.58, 0.68, abs(aRestPos.x))))`
      : thicknessMeters.toFixed(4);
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `vec4 mvPosition = vec4( transformed, 1.0 );
       #ifdef USE_BATCHING
         mvPosition = batchingMatrix * mvPosition;
       #endif
       #ifdef USE_INSTANCING
         mvPosition = instanceMatrix * mvPosition;
       #endif
       mvPosition = modelViewMatrix * mvPosition;
       vec3 viewN = normalize( normalMatrix * objectNormal );
       mvPosition.xy += viewN.xy * ${thickExpr};
       mvPosition.z -= 0.003;
       gl_Position = projectionMatrix * mvPosition;`,
    );
  };
  mat.customProgramCacheKey = () =>
    `fond-ink-hull-${thicknessMeters.toFixed(4)}-${taperHands ? 'taper' : 'flat'}`;
  return mat;
}
