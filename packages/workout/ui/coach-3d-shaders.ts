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

         // 1. Sneakers & Rubber Sole
         float isShoe = 1.0 - smoothstep(0.068, 0.078, h);
         float isSole = 1.0 - smoothstep(0.018, 0.024, h);
         vec3 shoePaint = mix(uShoeColor, uAccentColor, isSole * 0.9);
         modCol = mix(modCol, shoePaint, isShoe);

         // 2. Crew Socks (visible with shorts or joggers)
         float sockTop = uBottomStyle < 0.5 ? 0.175 : 0.115;
         float inSock = smoothstep(0.072, 0.078, h) * (1.0 - smoothstep(sockTop - 0.006, sockTop + 0.004, h));
         float sockStripe = smoothstep(sockTop - 0.036, sockTop - 0.030, h) * (1.0 - smoothstep(sockTop - 0.020, sockTop - 0.014, h));
         vec3 sockCol = mix(vec3(0.96, 0.95, 0.91), uAccentColor, sockStripe);
         modCol = mix(modCol, sockCol, inSock);

         // 3. Bottoms (shorts vs joggers vs leggings)
         float pantHem = uBottomStyle < 0.5 ? 0.365 : (uBottomStyle < 1.5 ? 0.112 : 0.078);
         float inPants = smoothstep(pantHem - 0.006, pantHem + 0.006, h) * (1.0 - smoothstep(0.548, 0.560, h));
         // Subtle waist band & side stripe on shorts/joggers
         float waistBand = smoothstep(0.530, 0.538, h) * (1.0 - smoothstep(0.556, 0.562, h));
         vec3 pantPaint = mix(uBottomColor, uTopAccent, waistBand * 0.45);
         modCol = mix(modCol, pantPaint, inPants);

         // 4. Tops (0=ringer, 1=tank, 2=hoodie, 3=solid)
         float armLimit = uTopStyle > 1.5 && uTopStyle < 2.5 ? 0.62 : (uTopStyle > 0.5 && uTopStyle < 1.5 ? 0.175 : 0.32);
         float inTorso = smoothstep(0.542, 0.554, h) * (1.0 - smoothstep(0.822, 0.836, h));
         float inSleeve = (1.0 - smoothstep(armLimit - 0.014, armLimit + 0.014, ax)) * smoothstep(0.542, 0.554, h) * (1.0 - smoothstep(0.840, 0.855, h));
         // Neck cutout scoop in front
         float neckDist = length(vec2(vRestPos.x * 1.15, (h - 0.838) * 1.45));
         float neckHole = 1.0 - smoothstep(0.058, 0.072, neckDist);
         float inTop = clamp(max(inTorso * (1.0 - smoothstep(0.20, 0.22, ax)), inSleeve) * (1.0 - neckHole), 0.0, 1.0);
         vec3 topPaint = uTopColor;
         if (uTopStyle < 0.5) {
           // Ringer tee: bold horizontal chest stripe + matching collar trim
           float stripe1 = smoothstep(0.685, 0.694, h) * (1.0 - smoothstep(0.735, 0.744, h));
           float stripe2 = smoothstep(0.752, 0.758, h) * (1.0 - smoothstep(0.768, 0.774, h));
           float collarRing = smoothstep(0.056, 0.068, neckDist) * (1.0 - smoothstep(0.084, 0.094, neckDist));
           topPaint = mix(topPaint, uTopAccent, clamp(stripe1 + stripe2 * 0.9 + collarRing, 0.0, 1.0));
         } else if (uTopStyle > 1.5 && uTopStyle < 2.5) {
           // Cozy hoodie: front pocket accent + sleeve cuffs
           float cuff = smoothstep(armLimit - 0.045, armLimit - 0.032, ax) * (1.0 - smoothstep(armLimit - 0.008, armLimit + 0.004, ax));
           float hemBand = smoothstep(0.544, 0.552, h) * (1.0 - smoothstep(0.570, 0.578, h));
           topPaint = mix(topPaint, uTopAccent, clamp(cuff + hemBand * 0.8, 0.0, 1.0));
         }
         modCol = mix(modCol, topPaint, inTop);

         // 5. Expressive Wind Waker / Ghibli Blinking Face on front of Head
         vec3 hp = (vRestPos - uHeadCenter) / max(0.05, uHeadRadius);
         if (hp.z > 0.35 && abs(hp.x) < 0.85 && abs(hp.y) < 0.85) {
           vec2 fp = hp.xy / max(0.52, hp.z);
           float openY = mix(1.0, 0.14, uBlink);
           vec2 ep = vec2(abs(fp.x) - 0.27, (fp.y - 0.06) / openY);
           float eye = 1.0 - smoothstep(0.064, 0.084, length(ep));
           float glint = 1.0 - smoothstep(0.017, 0.028, length(fp - vec2(sign(fp.x) * 0.27 - 0.02, 0.082)));
           vec2 bp = vec2((abs(fp.x) - 0.44) * 0.82, (fp.y + 0.10) * 1.25);
           float blush = (1.0 - smoothstep(0.06, 0.20, length(bp))) * 0.34;
           float smileR = abs(length(fp - vec2(0.0, -0.02)) - 0.16);
           float smile = (1.0 - smoothstep(0.015, 0.028, smileR)) * smoothstep(-0.09, -0.15, fp.y) * (1.0 - smoothstep(0.13, 0.18, abs(fp.x)));
           vec3 inkCol = vec3(0.20, 0.16, 0.19);
           modCol = mix(modCol, vec3(0.95, 0.56, 0.52), blush);
           modCol = mix(modCol, inkCol, clamp(eye + smile * 0.88, 0.0, 1.0));
           modCol = mix(modCol, vec3(1.0), glint * (1.0 - uBlink) * 0.85);
         }

         diffuseColor.rgb *= modCol;`,
      )
      .replace('#include <opaque_fragment>', CEL_SPIDERVERSE_SNIPPET);
  };
  mat.customProgramCacheKey = () => 'fond-modular-cel-body-v1';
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

/** Depth-biased view-space ink hull (zero ink bleed through eyes, glasses, or fingers). */
export function createInkOutlineMaterial(
  thicknessMeters: number,
  inkHex: number,
): THREE.MeshLambertMaterial {
  const mat = new THREE.MeshLambertMaterial({
    color: 0x00_00_00,
    emissive: inkHex,
    side: THREE.BackSide,
  });
  mat.onBeforeCompile = (shader) => {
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
       mvPosition.xy += viewN.xy * ${thicknessMeters.toFixed(4)};
       mvPosition.z -= 0.003;
       gl_Position = projectionMatrix * mvPosition;`,
    );
  };
  mat.customProgramCacheKey = () => `fond-ink-hull-${thicknessMeters.toFixed(4)}`;
  return mat;
}
