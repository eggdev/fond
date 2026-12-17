import { Schema } from 'effect';

export const CoachBaseModelSchema = Schema.Literals(['athlete', 'athlete_slim', 'jay', 'sophia']);
export type CoachBaseModel = typeof CoachBaseModelSchema.Type;

export const CoachTopStyleSchema = Schema.Literals(['ringer', 'tank', 'hoodie', 'solid']);
export type CoachTopStyle = typeof CoachTopStyleSchema.Type;

export const CoachBottomStyleSchema = Schema.Literals(['shorts', 'joggers', 'leggings']);
export type CoachBottomStyle = typeof CoachBottomStyleSchema.Type;

export const CoachHairStyleSchema = Schema.Literals([
  'none',
  'short',
  'puffs',
  'ponytail',
  'spiky',
  'bob',
]);
export type CoachHairStyle = typeof CoachHairStyleSchema.Type;

export const CoachHeadgearSchema = Schema.Literals(['none', 'sweatband', 'headphones', 'cap']);
export type CoachHeadgear = typeof CoachHeadgearSchema.Type;

export const CoachEyewearSchema = Schema.Literals(['none', 'shades', 'round']);
export type CoachEyewear = typeof CoachEyewearSchema.Type;

export const CoachWristgearSchema = Schema.Literals(['none', 'wristbands', 'watch']);
export type CoachWristgear = typeof CoachWristgearSchema.Type;

export const CoachCharacterConfigSchema = Schema.Struct({
  baseModel: CoachBaseModelSchema,
  skinTone: Schema.String,
  topStyle: CoachTopStyleSchema,
  topColor: Schema.String,
  topAccent: Schema.String,
  bottomStyle: CoachBottomStyleSchema,
  bottomColor: Schema.String,
  shoeColor: Schema.String,
  hairStyle: CoachHairStyleSchema,
  hairColor: Schema.String,
  headgear: CoachHeadgearSchema,
  eyewear: CoachEyewearSchema,
  wristgear: CoachWristgearSchema,
  accentColor: Schema.String,
  steppedMotion: Schema.Boolean,
  showMotionArc: Schema.Boolean,
  showBreathGuide: Schema.Boolean,
  showAnchors: Schema.Boolean,
});
export type CoachCharacterConfig = typeof CoachCharacterConfigSchema.Type;

export const DEFAULT_COACH_CHARACTER: CoachCharacterConfig = {
  baseModel: 'athlete',
  skinTone: '#e8ba96',
  topStyle: 'ringer',
  topColor: '#f2eee4',
  topAccent: '#3d6cb9',
  bottomStyle: 'shorts',
  bottomColor: '#304973',
  shoeColor: '#f4f0e8',
  hairStyle: 'ponytail',
  hairColor: '#31282d',
  headgear: 'sweatband',
  eyewear: 'none',
  wristgear: 'wristbands',
  accentColor: '#e06352',
  steppedMotion: false,
  showMotionArc: true,
  showBreathGuide: true,
  showAnchors: true,
};

export type CoachSwatch = {
  readonly label: string;
  readonly hex: string;
};

export const SKIN_SWATCHES: ReadonlyArray<CoachSwatch> = [
  { label: 'Porcelain', hex: '#f4d5be' },
  { label: 'Warm Peach', hex: '#e8ba96' },
  { label: 'Golden Tan', hex: '#d39b72' },
  { label: 'Amber', hex: '#b3764f' },
  { label: 'Rich Cocoa', hex: '#7b4c34' },
  { label: 'Deep Espresso', hex: '#523224' },
];

export const OUTFIT_SWATCHES: ReadonlyArray<CoachSwatch> = [
  { label: 'Linen Cream', hex: '#f2eee4' },
  { label: 'Sage Mint', hex: '#64b89c' },
  { label: 'Club Cobalt', hex: '#3d6cb9' },
  { label: 'Coral Pop', hex: '#e06352' },
  { label: 'Marigold', hex: '#e8b34a' },
  { label: 'Slate Navy', hex: '#304973' },
  { label: 'Forest Teal', hex: '#2e635f' },
  { label: 'Charcoal', hex: '#353a46' },
];

export const HAIR_SWATCHES: ReadonlyArray<CoachSwatch> = [
  { label: 'Espresso', hex: '#31282d' },
  { label: 'Chestnut', hex: '#6a402c' },
  { label: 'Honey Blonde', hex: '#d4a456' },
  { label: 'Auburn', hex: '#9e4736' },
  { label: 'Sky Blue', hex: '#4e91db' },
  { label: 'Silver Mist', hex: '#cfd4de' },
];

export const ACCENT_SWATCHES: ReadonlyArray<CoachSwatch> = [
  { label: 'Terracotta', hex: '#e06352' },
  { label: 'Studio Cyan', hex: '#3eaac2' },
  { label: 'Sunburst', hex: '#e8b34a' },
  { label: 'Club Cobalt', hex: '#3d6cb9' },
  { label: 'Mint Leaf', hex: '#4eb88b' },
  { label: 'Chalk White', hex: '#f4f0e8' },
];

export type CoachPreset = {
  readonly id: string;
  readonly label: string;
  readonly summary: string;
  readonly config: Partial<CoachCharacterConfig>;
};

export const COACH_PRESETS: ReadonlyArray<CoachPreset> = [
  {
    id: 'sunlit-runner',
    label: 'Sunlit Runner',
    summary: 'Modular CC0 athlete · ringer tee, split shorts, sweatband',
    config: { ...DEFAULT_COACH_CHARACTER },
  },
  {
    id: 'cozy-hoodie',
    label: 'Cozy Hoodie',
    summary: 'Modular CC0 slim base · marigold hoodie, teal joggers, headphones',
    config: {
      baseModel: 'athlete_slim',
      skinTone: '#d39b72',
      topStyle: 'hoodie',
      topColor: '#e8b34a',
      topAccent: '#f2eee4',
      bottomStyle: 'joggers',
      bottomColor: '#2e635f',
      shoeColor: '#f4f0e8',
      hairStyle: 'puffs',
      hairColor: '#31282d',
      headgear: 'headphones',
      eyewear: 'round',
      wristgear: 'watch',
      accentColor: '#e06352',
    },
  },
  {
    id: 'jay-tracksuit',
    label: 'Jay (CC0)',
    summary: 'Stylized red tracksuit & chunky kicks · add your own gear',
    config: {
      baseModel: 'jay',
      hairStyle: 'none',
      headgear: 'none',
      eyewear: 'none',
      wristgear: 'wristbands',
      accentColor: '#3eaac2',
    },
  },
  {
    id: 'sophia-cyber',
    label: 'Sophia (CC0)',
    summary: 'Stylized athletic twin-buns & kicks · lightweight 19k tris',
    config: {
      baseModel: 'sophia',
      hairStyle: 'none',
      headgear: 'none',
      eyewear: 'none',
      wristgear: 'none',
      accentColor: '#e06352',
    },
  },
];

export const COACH_MODEL_FILES: globalThis.Record<
  CoachBaseModel,
  {
    readonly url: string;
    readonly label: string;
    readonly modularOutfit: boolean;
    readonly outlineMeters: number;
  }
> = {
  athlete: {
    url: '/models/fond-athlete.glb',
    label: 'Athletic (Modular)',
    modularOutfit: true,
    outlineMeters: 0.0054,
  },
  athlete_slim: {
    url: '/models/fond-athlete-slim.glb',
    label: 'Lean (Modular)',
    modularOutfit: true,
    outlineMeters: 0.0052,
  },
  jay: {
    url: '/models/fond-jay.glb',
    label: 'Jay Tracksuit',
    modularOutfit: false,
    outlineMeters: 0.0058,
  },
  sophia: {
    url: '/models/fond-sophia.glb',
    label: 'Sophia Runner',
    modularOutfit: false,
    outlineMeters: 0.0055,
  },
};

function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/u.test(value);
}

function isRecord(value: unknown): value is globalThis.Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function pickOne<T extends string>(value: unknown, allowed: ReadonlyArray<T>, fallback: T): T {
  if (typeof value !== 'string') {
    return fallback;
  }
  for (const item of allowed) {
    if (item === value) {
      return item;
    }
  }
  return fallback;
}

export function normalizeCoachCharacter(raw: unknown): CoachCharacterConfig {
  if (!isRecord(raw)) {
    return DEFAULT_COACH_CHARACTER;
  }
  const obj = raw;
  const d = DEFAULT_COACH_CHARACTER;
  return {
    baseModel: pickOne(obj['baseModel'], ['athlete', 'athlete_slim', 'jay', 'sophia'], d.baseModel),
    skinTone: isHexColor(obj['skinTone']) ? obj['skinTone'] : d.skinTone,
    topStyle: pickOne(obj['topStyle'], ['ringer', 'tank', 'hoodie', 'solid'], d.topStyle),
    topColor: isHexColor(obj['topColor']) ? obj['topColor'] : d.topColor,
    topAccent: isHexColor(obj['topAccent']) ? obj['topAccent'] : d.topAccent,
    bottomStyle: pickOne(obj['bottomStyle'], ['shorts', 'joggers', 'leggings'], d.bottomStyle),
    bottomColor: isHexColor(obj['bottomColor']) ? obj['bottomColor'] : d.bottomColor,
    shoeColor: isHexColor(obj['shoeColor']) ? obj['shoeColor'] : d.shoeColor,
    hairStyle: pickOne(
      obj['hairStyle'],
      ['none', 'short', 'puffs', 'ponytail', 'spiky', 'bob'],
      d.hairStyle,
    ),
    hairColor: isHexColor(obj['hairColor']) ? obj['hairColor'] : d.hairColor,
    headgear: pickOne(obj['headgear'], ['none', 'sweatband', 'headphones', 'cap'], d.headgear),
    eyewear: pickOne(obj['eyewear'], ['none', 'shades', 'round'], d.eyewear),
    wristgear: pickOne(obj['wristgear'], ['none', 'wristbands', 'watch'], d.wristgear),
    accentColor: isHexColor(obj['accentColor']) ? obj['accentColor'] : d.accentColor,
    steppedMotion:
      typeof obj['steppedMotion'] === 'boolean' ? obj['steppedMotion'] : d.steppedMotion,
    showMotionArc:
      typeof obj['showMotionArc'] === 'boolean' ? obj['showMotionArc'] : d.showMotionArc,
    showBreathGuide:
      typeof obj['showBreathGuide'] === 'boolean' ? obj['showBreathGuide'] : d.showBreathGuide,
    showAnchors: typeof obj['showAnchors'] === 'boolean' ? obj['showAnchors'] : d.showAnchors,
  };
}
