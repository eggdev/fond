import { Schema } from 'effect';

export const CUT3D_MODES = [
  'studio-clay',
  'cut-ecorche',
  'laminae-3d',
  'stabile-3d',
  'dihedral-origami',
] as const;

export type Cut3dMode = (typeof CUT3D_MODES)[number];

export const Cut3dModeMeta: ReadonlyArray<{
  readonly id: Cut3dMode;
  readonly label: string;
  readonly tradition: string;
  readonly summary: string;
}> = [
  {
    id: 'studio-clay',
    label: 'Studio Clay',
    tradition: 'Alabaster Tendon & Slate Clay × Crimson',
    summary:
      'Matte studio clay musculature with pale porcelain tendon sheaths, monochromatic satin equipment, and selective crimson prime-mover ignition.',
  },
  {
    id: 'cut-ecorche',
    label: 'Skinned Écorché',
    tradition: '35k-Tri Skinned Anatomy × Cut-Wake',
    summary:
      'Continuous 22-bone skinned anatomical mesh with articulated hands, directional myofibril strands, and 3D cut-wake ribbons.',
  },
  {
    id: 'laminae-3d',
    label: '3D Kinetic Cut-Slices',
    tradition: 'Animated Architectural Laser-Cuts',
    summary:
      'Live 3D architectural reserve slots slice dynamically through active firing muscles along their contraction vector.',
  },
  {
    id: 'stabile-3d',
    label: 'Pochoir Graphite Plates',
    tradition: 'Etched Sulcus Channels × Vermilion',
    summary:
      'Cool obsidian-graphite dormant musculature with deep etched inter-muscle reserve channels and molten prime-mover ignition.',
  },
  {
    id: 'dihedral-origami',
    label: 'Chiseled Maquette',
    tradition: 'Planar Sculptor Study',
    summary:
      'Continuous skinned anatomy shaded with crisp planar sculptor facets and high-contrast studio rim separation.',
  },
];

export const KineticCut3dConfigSchema = Schema.Struct({
  mode: Schema.Literals(CUT3D_MODES),
  seed: Schema.Number,
  darkMode: Schema.Boolean,
  reserveGap: Schema.Number,
  fiberStriation: Schema.Number,
  plateThickness: Schema.Number,
  facetChisel: Schema.Number,
  tensionGain: Schema.Number,
  wakeBlades: Schema.Number,
  crestScale: Schema.Number,
  rimContrast: Schema.Number,
});

export type KineticCut3dConfig = typeof KineticCut3dConfigSchema.Type;

export const CUT3D_KNOB_KEYS = [
  'reserveGap',
  'fiberStriation',
  'plateThickness',
  'facetChisel',
  'tensionGain',
  'wakeBlades',
  'crestScale',
  'rimContrast',
] as const;

export type Cut3dKnobKey = (typeof CUT3D_KNOB_KEYS)[number];

export type Cut3dKnobSpec = {
  readonly key: Cut3dKnobKey;
  readonly label: string;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly hint: string;
};

export const CUT3D_KNOB_SPECS: ReadonlyArray<Cut3dKnobSpec> = [
  {
    key: 'reserveGap',
    label: 'Cut-slice & sulcus width',
    min: 0.25,
    max: 1.75,
    step: 0.05,
    hint: '3D architectural cut-slot aperture & inter-muscle channel depth',
  },
  {
    key: 'fiberStriation',
    label: 'Myofibril strand depth',
    min: 0,
    max: 1.8,
    step: 0.05,
    hint: 'Band-limited 3-octave directional muscle fiber relief',
  },
  {
    key: 'plateThickness',
    label: 'Cut-slice frequency',
    min: 0.55,
    max: 1.9,
    step: 0.05,
    hint: 'Spatial density of 3D architectural cut-slices across firing muscles',
  },
  {
    key: 'facetChisel',
    label: 'Planar chisel blend',
    min: 0,
    max: 1,
    step: 0.05,
    hint: '0 = smooth organic écorché · 1 = chiseled planar sculptor facets',
  },
  {
    key: 'tensionGain',
    label: 'Prime-mover ignition',
    min: 0.45,
    max: 1.75,
    step: 0.05,
    hint: 'Coral-vermilion active muscle recruitment sensitivity',
  },
  {
    key: 'wakeBlades',
    label: '3D motion cut-wake',
    min: 0,
    max: 4,
    step: 1,
    hint: 'Translucent 3D scissor-cut trailing ribbons on fast drives',
  },
  {
    key: 'crestScale',
    label: 'Cut-wave travel speed',
    min: 0.45,
    max: 1.45,
    step: 0.05,
    hint: 'Animated cut-slice sweep speed along active muscle fibers',
  },
  {
    key: 'rimContrast',
    label: 'Studio rim & key contrast',
    min: 0.5,
    max: 1.75,
    step: 0.05,
    hint: 'Grazing Fresnel rim light & anatomical sulcus AO contrast',
  },
];

/** Pure seeded Mulberry32 PRNG — zero ambient randomness. */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d_2b_79_f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/** Deterministic SplitMix32 seed stepper for click-to-regenerate. */
export function advanceCut3dSeed(currentSeed: number, step = 1): number {
  let z = ((currentSeed >>> 0) + Math.imul(step | 1, 0x9e_37_79_b9)) >>> 0;
  z = Math.imul(z ^ (z >>> 16), 0x85_eb_ca_6b) >>> 0;
  z = Math.imul(z ^ (z >>> 13), 0xc2_b2_ae_35) >>> 0;
  return (((z ^ (z >>> 16)) >>> 0) % 900_000) + 100_000;
}

export const CUT3D_PRESETS: globalThis.Record<Cut3dMode, KineticCut3dConfig> = {
  'studio-clay': {
    mode: 'studio-clay',
    seed: 904_318,
    darkMode: false,
    reserveGap: 0.55,
    fiberStriation: 0.72,
    plateThickness: 1.05,
    facetChisel: 0,
    tensionGain: 1.14,
    wakeBlades: 0,
    crestScale: 1,
    rimContrast: 0.85,
  },
  'cut-ecorche': {
    mode: 'cut-ecorche',
    seed: 862_145,
    darkMode: true,
    reserveGap: 0.9,
    fiberStriation: 1.2,
    plateThickness: 1.05,
    facetChisel: 0,
    tensionGain: 1.12,
    wakeBlades: 2,
    crestScale: 1,
    rimContrast: 1.15,
  },
  'laminae-3d': {
    mode: 'laminae-3d',
    seed: 642_811,
    darkMode: true,
    reserveGap: 0.95,
    fiberStriation: 1.15,
    plateThickness: 1.15,
    facetChisel: 0.08,
    tensionGain: 1.18,
    wakeBlades: 2,
    crestScale: 1.05,
    rimContrast: 1.2,
  },
  'stabile-3d': {
    mode: 'stabile-3d',
    seed: 731_908,
    darkMode: true,
    reserveGap: 1.15,
    fiberStriation: 1.1,
    plateThickness: 1.1,
    facetChisel: 0.14,
    tensionGain: 1.15,
    wakeBlades: 2,
    crestScale: 1,
    rimContrast: 1.25,
  },
  'dihedral-origami': {
    mode: 'dihedral-origami',
    seed: 519_402,
    darkMode: true,
    reserveGap: 1,
    fiberStriation: 0.75,
    plateThickness: 1.1,
    facetChisel: 0.92,
    tensionGain: 1.15,
    wakeBlades: 2,
    crestScale: 0.95,
    rimContrast: 1.3,
  },
};

/** Harvested production configuration driving Fond's Web, iOS, and Peloton workout stages. */
export const HARVESTED_CUT3D_CONFIG: KineticCut3dConfig = CUT3D_PRESETS['studio-clay'];
