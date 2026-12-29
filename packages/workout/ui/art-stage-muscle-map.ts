import type { MuscleActivationProfile } from '@repo/workout/ui/art-stage-muscles';
import * as Vec from '@repo/workout/ui/mannequin-vec';

export const MUSCLE_MAP_REGIONS = [
  'delt_l',
  'delt_r',
  'chest',
  'core',
  'quad_l',
  'quad_r',
  'traps',
  'delt_back_l',
  'delt_back_r',
  'lat_l',
  'lat_r',
  'erectors',
  'glute_l',
  'glute_r',
  'ham_l',
  'ham_r',
] as const;

export type MuscleMapRegionId = (typeof MUSCLE_MAP_REGIONS)[number];

export type MuscleMapTier = 'dormant' | 'helps' | 'main';

export type MuscleMapRegionPath = {
  readonly id: MuscleMapRegionId | 'passive';
  readonly d: string;
};

export type MuscleMapSnapshot = {
  readonly mainLabels: ReadonlyArray<string>;
  readonly helpsLabels: ReadonlyArray<string>;
  readonly regionTiers: Readonly<globalThis.Record<MuscleMapRegionId, MuscleMapTier>>;
  readonly regionScores: Readonly<globalThis.Record<MuscleMapRegionId, number>>;
  readonly tierByRegion: ReadonlyMap<string, MuscleMapTier>;
};

const MAIN_THRESHOLD = 0.56;
const HELPS_THRESHOLD = 0.22;

/** Mirrors an SVG path containing M/L/C/Z numeric coordinates across x = 60 (for viewBox 0 0 120 260). */
function mirrorPathX60(pathD: string): string {
  const tokens = pathD.trim().split(/\s+/u);
  const out: string[] = [];
  let coordIndex = 0;
  for (const tok of tokens) {
    if (/^[MLCZ]$/u.test(tok)) {
      out.push(tok);
      coordIndex = 0;
      continue;
    }
    const num = Number(tok);
    if (!Number.isFinite(num)) {
      out.push(tok);
      continue;
    }
    const val = coordIndex % 2 === 0 ? 120 - num : num;
    out.push(Number.isInteger(val) ? String(val) : val.toFixed(1));
    coordIndex += 1;
  }
  return out.join(' ');
}

function pairPaths(
  idR: MuscleMapRegionId,
  idL: MuscleMapRegionId,
  rightD: string,
): ReadonlyArray<MuscleMapRegionPath> {
  return [
    { id: idR, d: rightD },
    { id: idL, d: mirrorPathX60(rightD) },
  ];
}

function symPaths(
  id: MuscleMapRegionId | 'passive',
  rightD: string,
): ReadonlyArray<MuscleMapRegionPath> {
  return [
    { id, d: rightD },
    { id, d: mirrorPathX60(rightD) },
  ];
}

const RIGHT_HALF_BODY_CONTOUR =
  '69 50 C 78 51 87 56 91 65 C 95 75 96 89 98 103 C 101 116 104 127 105 137 C 106 143 102 147 98 145 C 95 143 94 136 92 126 C 89 114 86 101 84 88 L 80 93 C 78 107 77 120 79 132 C 83 147 84 165 80 185 C 78 196 79 211 78 227 C 77 237 78 245 81 250 C 82 253 76 255 71 254 C 67 253 66 247 67 238 C 67 223 65 206 66 190 C 65 173 63 155 60 144';

export const MUSCLE_MAP_SILHOUETTE_PATHS: ReadonlyArray<string> = [
  'M 60 11 C 68 11 73 18 72 28 C 71 37 66 43 60 43 C 54 43 49 37 48 28 C 47 18 52 11 60 11 Z',
  'M 54 40 L 66 40 L 69 51 L 51 51 Z',
  `M 60 48 L ${RIGHT_HALF_BODY_CONTOUR} Z`,
  `M 60 48 L ${mirrorPathX60(RIGHT_HALF_BODY_CONTOUR)} Z`,
];

export const FRONT_MUSCLE_PATHS: ReadonlyArray<MuscleMapRegionPath> = [
  // Passive upper-arm, forearm & lower-leg clay bellies
  ...symPaths('passive', 'M 84 83 L 91 81 C 93 90 93 98 91 104 L 85 103 C 84 96 84 89 84 83 Z'),
  ...symPaths(
    'passive',
    'M 86 106 L 92 106 C 96 115 98 124 98 132 L 94 133 C 91 125 88 116 86 106 Z',
  ),
  ...symPaths(
    'passive',
    'M 68 193 C 73 192 77 198 77 210 C 76 221 74 230 71 236 C 68 231 67 220 67 207 Z',
  ),
  // Active anterior muscle groups (Note: front view has anatomical Left on viewer's right x > 60)
  ...pairPaths(
    'delt_l',
    'delt_r',
    'M 75 53 C 84 53 90 59 92 68 C 93 75 90 81 85 83 C 83 75 79 65 74 58 Z',
  ),
  ...symPaths('chest', 'M 61.4 56 C 68 54 75 56 80 63 C 82 70 80 77 75 80 C 69 82 63 80 61.4 76 Z'),
  ...symPaths('core', 'M 61.4 82 L 71 83 L 70.5 93 L 61.4 93 Z'),
  ...symPaths('core', 'M 61.4 95.5 L 70.5 95.5 L 70 106 L 61.4 106 Z'),
  ...symPaths('core', 'M 61.4 108.5 L 69.5 108.5 L 67 124 L 61.4 126 Z'),
  ...symPaths(
    'core',
    'M 73 83 L 78.5 81 C 77 94 76 109 78 123 L 71.2 124 C 72 111 72.5 97 73 83 Z',
  ),
  ...pairPaths(
    'quad_l',
    'quad_r',
    'M 69 132 C 76 132 81 143 81 159 C 80.5 171 78 180 74.5 184 C 71 181 69.5 171 69 155 Z',
  ),
  ...pairPaths(
    'quad_l',
    'quad_r',
    'M 63 138 L 67.5 134 C 68.5 152 69.5 170 71 183 C 67 185 64.5 180 64 170 C 63 158 62.5 147 63 138 Z',
  ),
];

export const BACK_MUSCLE_PATHS: ReadonlyArray<MuscleMapRegionPath> = [
  // Passive triceps, forearms & gastrocnemius calf heads
  ...symPaths('passive', 'M 84 82 L 91 80 C 93 89 93 97 91 103 L 85 102 Z'),
  ...symPaths('passive', 'M 86 105 L 92 105 C 96 114 98 123 98 131 L 94 132 Z'),
  ...symPaths(
    'passive',
    'M 67.5 192 C 73 191 77.5 197 77.5 209 C 76.5 219 74 227 71 232 C 68 227 67 217 67.5 192 Z',
  ),
  // Active posterior muscle groups (Back view has anatomical Right on viewer's right x > 60)
  { id: 'traps', d: 'M 60 43 L 75 53 L 68 68 L 60 88 L 52 68 L 45 53 Z' },
  ...pairPaths(
    'delt_back_r',
    'delt_back_l',
    'M 76 54 C 84 54 90 59 92 67 C 92 74 89 80 84 82 C 81 74 78 64 74 58 Z',
  ),
  ...pairPaths(
    'lat_r',
    'lat_l',
    'M 68.5 69 L 81 74 C 80 90 77 104 75 115 L 66 108 C 66 95 67 81 68.5 69 Z',
  ),
  ...symPaths('erectors', 'M 61.4 89 L 65.5 92 L 66.5 123 L 61.4 125 Z'),
  ...pairPaths(
    'glute_r',
    'glute_l',
    'M 61.4 126 C 69 124 77 127 80 135 C 82 144 79 153 72 155 C 66 156 62 151 61.4 144 Z',
  ),
  ...pairPaths(
    'ham_r',
    'ham_l',
    'M 64 157 C 70 157 77 156 79.5 161 C 79 173 77 183 74 188 C 69 189 65.5 185 65 176 Z',
  ),
];

function classifyTier(score: number): MuscleMapTier {
  if (score >= MAIN_THRESHOLD) {
    return 'main';
  }
  if (score >= HELPS_THRESHOLD) {
    return 'helps';
  }
  return 'dormant';
}

export function evaluateMuscleMap(
  muscles: MuscleActivationProfile,
  tensionGain = 1,
): MuscleMapSnapshot {
  const g = Vec.clamp(tensionGain, 0.35, 1.85);
  const quadL = Vec.clamp(muscles.legs[0] * g, 0, 1);
  const quadR = Vec.clamp(muscles.legs[1] * g, 0, 1);
  const hamL = Vec.clamp(muscles.legs[2] * g, 0, 1);
  const hamR = Vec.clamp(muscles.legs[3] * g, 0, 1);
  const gluteL = Vec.clamp(muscles.trunk[0] * g, 0, 1);
  const gluteR = Vec.clamp(muscles.trunk[1] * g, 0, 1);
  const erectors = Vec.clamp(muscles.trunk[2] * g, 0, 1);
  const core = Vec.clamp(muscles.trunk[3] * g, 0, 1);
  const latL = Vec.clamp(muscles.upper[0] * g, 0, 1);
  const latR = Vec.clamp(muscles.upper[1] * g, 0, 1);
  const deltL = Vec.clamp(muscles.upper[2] * g, 0, 1);
  const deltR = Vec.clamp(muscles.upper[3] * g, 0, 1);
  const traps = Vec.clamp(Math.max(latL, latR) * 0.68 + erectors * 0.42, 0, 1);
  const chest = Vec.clamp(Math.min(deltL, deltR) * 0.56 + core * 0.14, 0, 1);

  const regionScores: globalThis.Record<MuscleMapRegionId, number> = {
    delt_l: deltL,
    delt_r: deltR,
    chest,
    core,
    quad_l: quadL,
    quad_r: quadR,
    traps,
    delt_back_l: deltL,
    delt_back_r: deltR,
    lat_l: latL,
    lat_r: latR,
    erectors,
    glute_l: gluteL,
    glute_r: gluteR,
    ham_l: hamL,
    ham_r: hamR,
  };

  const regionTiers: globalThis.Record<MuscleMapRegionId, MuscleMapTier> = {
    delt_l: classifyTier(deltL),
    delt_r: classifyTier(deltR),
    chest: classifyTier(chest),
    core: classifyTier(core),
    quad_l: classifyTier(quadL),
    quad_r: classifyTier(quadR),
    traps: classifyTier(traps),
    delt_back_l: classifyTier(deltL),
    delt_back_r: classifyTier(deltR),
    lat_l: classifyTier(latL),
    lat_r: classifyTier(latR),
    erectors: classifyTier(erectors),
    glute_l: classifyTier(gluteL),
    glute_r: classifyTier(gluteR),
    ham_l: classifyTier(hamL),
    ham_r: classifyTier(hamR),
  };

  const groups: { readonly label: string; readonly score: number }[] = [
    { label: 'Quads', score: Math.max(quadL, quadR) },
    { label: 'Glutes', score: Math.max(gluteL, gluteR) },
    { label: 'Hamstrings', score: Math.max(hamL, hamR) },
    { label: 'Core', score: core },
    { label: 'Lower back', score: erectors },
    { label: 'Lats', score: Math.max(latL, latR) },
    { label: 'Shoulders', score: Math.max(deltL, deltR) },
    { label: 'Traps', score: traps * 0.92 },
  ];
  groups.sort((a, b) => b.score - a.score);

  const mainLabels: string[] = [];
  const helpsLabels: string[] = [];
  for (const item of groups) {
    if (item.score >= MAIN_THRESHOLD) {
      mainLabels.push(item.label);
    } else if (item.score >= HELPS_THRESHOLD) {
      helpsLabels.push(item.label);
    }
  }

  return {
    mainLabels,
    helpsLabels,
    regionTiers,
    regionScores,
    tierByRegion: new Map<string, MuscleMapTier>(Object.entries(regionTiers)),
  };
}

export function tierFillColor(tier: MuscleMapTier, darkMode: boolean): string {
  if (tier === 'main') {
    return '#E33B32';
  }
  if (tier === 'helps') {
    return darkMode ? '#C96D67' : '#EA968E';
  }
  return darkMode ? '#4A5362' : '#A9B0BA';
}

export function resolveRegionFillColor(
  regionId: string | undefined,
  snap: MuscleMapSnapshot,
  darkMode: boolean,
): string {
  const tier = regionId ? snap.tierByRegion.get(regionId) : undefined;
  return tierFillColor(tier ?? 'dormant', darkMode);
}

export function silhouetteFillColor(darkMode: boolean): string {
  return darkMode ? '#2A303A' : '#DFE3E8';
}
