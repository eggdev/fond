import type {
  HouseholdEquipmentRecord,
  QueuedWorkout,
  StreakLedgerRecord,
} from '@repo/workout/contract/workout';
import * as StreakMath from '@repo/workout/types/streak-math';
import type {
  BlockKind,
  HouseholdEquipment,
  PlaybackStep,
  SessionPlan,
  WorkoutArchetype,
} from '@repo/workout/types/workout';
import * as WorkoutTypes from '@repo/workout/types/workout';
import { Option, Schema } from 'effect';

export type GearCategory = 'weights' | 'bands' | 'cardio' | 'mobility';
export type GearCategoryFilter = 'all' | GearCategory;

export type GearRackKind =
  | 'dumbbell'
  | 'kettlebell'
  | 'barbell'
  | 'band'
  | 'med_ball'
  | 'vest'
  | 'plyo_box'
  | 'accessory';

export type GearSlotTone = 'accent' | 'emerald' | 'sky' | 'amber' | 'coral';

export type GearRackSlot = {
  readonly value: number;
  readonly label: string;
  readonly shortLabel: string;
  readonly tone?: GearSlotTone;
};

export type GearWeightPreset = {
  readonly label: string;
  readonly weightsLb: ReadonlyArray<number>;
};

export type GearCatalogItem = {
  readonly item: string;
  readonly label: string;
  readonly category: GearCategory;
  readonly rackKind: GearRackKind;
  readonly slotUnit: 'lb' | 'tension' | 'inch';
  readonly rackSlots: ReadonlyArray<GearRackSlot>;
  readonly defaultCount: number;
  readonly defaultEnabled: boolean;
  readonly defaultWeightsLb: ReadonlyArray<number>;
  readonly styles: ReadonlyArray<string>;
  readonly defaultNote: string;
  readonly weightPresets?: ReadonlyArray<GearWeightPreset>;
};

export type QuickActionId =
  | 'add_gear'
  | 'adjust_workout'
  | 'new_workout'
  | 'log_active_day'
  | 'track_meal'
  | 'add_grocery'
  | 'add_recipe';

export type QuickActionItem = {
  readonly id: QuickActionId;
  readonly label: string;
  readonly subtitle: string;
  readonly group: 'training' | 'household';
  readonly ready: boolean;
  readonly promptSeed?: string;
};

export const QUICK_ACTIONS: ReadonlyArray<QuickActionItem> = [
  {
    id: 'add_gear',
    label: 'Add gear',
    subtitle: 'Rack weights, bands & machines',
    group: 'training',
    ready: true,
  },
  {
    id: 'adjust_workout',
    label: 'Adjust workout',
    subtitle: 'Soreness swaps or shorten',
    group: 'training',
    ready: true,
  },
  {
    id: 'new_workout',
    label: 'New session',
    subtitle: 'Generate a fresh daily plan',
    group: 'training',
    ready: true,
  },
  {
    id: 'log_active_day',
    label: 'Log active day',
    subtitle: 'Credit off-script movement',
    group: 'training',
    ready: true,
  },
  {
    id: 'track_meal',
    label: 'Track meal',
    subtitle: 'Log food with Fond Agent',
    group: 'household',
    ready: false,
    promptSeed: 'Track meal: ',
  },
  {
    id: 'add_grocery',
    label: 'Add grocery purchase',
    subtitle: 'Capture pantry & haul items',
    group: 'household',
    ready: false,
    promptSeed: 'Add grocery purchase: ',
  },
  {
    id: 'add_recipe',
    label: 'Add recipe',
    subtitle: 'Save a meal for household prep',
    group: 'household',
    ready: false,
    promptSeed: 'Add recipe: ',
  },
];

export const AGENT_QUICK_PROMPTS: ReadonlyArray<{
  readonly label: string;
  readonly prompt: string;
}> = [
  { label: 'Sore calf', prompt: 'My calf is sore' },
  { label: 'Shorten session', prompt: 'Low energy today, shorten workout' },
  { label: 'Dumbbells only', prompt: 'Only dumbbells today' },
  { label: 'Track lunch', prompt: 'Track meal: grilled chicken bowl, 550 kcal' },
];

export type AgentPromptIntent =
  | 'adjust_workout'
  | 'open_add_gear'
  | 'track_meal'
  | 'add_grocery'
  | 'add_recipe'
  | 'general';

const ADJUST_INTENT_RE =
  /\b(sore|pain|hurt|tight|ache|swap|replace|shorten|short|low energy|tired|no jumping|quiet|only dumbbells|kettlebell|knee|calf|back|shoulder|wrist|ankle|hip|workout|session)\b/iu;
const GEAR_INTENT_RE =
  /\b(add gear|new gear|equipment|rack|barbell|dumbbell|kettlebell|band|bench)\b/iu;
const MEAL_INTENT_RE =
  /\b(track meal|log meal|ate |breakfast|lunch|dinner|snack|protein|kcal|calories)\b/iu;
const GROCERY_INTENT_RE =
  /\b(grocery|groceries|bought|purchase|costco|trader joe|whole foods|pantry)\b/iu;
const RECIPE_INTENT_RE = /\b(recipe|cook|ingredients|meal prep)\b/iu;

export function classifyAgentPrompt(raw: string): AgentPromptIntent {
  const text = raw.trim();
  if (MEAL_INTENT_RE.test(text)) {
    return 'track_meal';
  }
  if (GROCERY_INTENT_RE.test(text)) {
    return 'add_grocery';
  }
  if (RECIPE_INTENT_RE.test(text)) {
    return 'add_recipe';
  }
  if (ADJUST_INTENT_RE.test(text)) {
    return 'adjust_workout';
  }
  if (GEAR_INTENT_RE.test(text)) {
    return 'open_add_gear';
  }
  return 'general';
}

export const GEAR_CATEGORY_FILTERS: ReadonlyArray<{
  readonly id: GearCategoryFilter;
  readonly label: string;
}> = [
  { id: 'all', label: 'All' },
  { id: 'weights', label: 'Weights' },
  { id: 'bands', label: 'Bands & Body' },
  { id: 'cardio', label: 'Cardio' },
  { id: 'mobility', label: 'Mobility' },
];

export const CUSTOM_GEAR_STYLES: ReadonlyArray<string> = [
  'Standard',
  'Adjustable',
  'Weighted',
  'Cardio',
];

function lbSlots(values: ReadonlyArray<number>): ReadonlyArray<GearRackSlot> {
  return values.map((value) => ({
    value,
    label: `${value} lb`,
    shortLabel: `${value}`,
  }));
}

export const BAND_TENSION_SLOTS: ReadonlyArray<GearRackSlot> = [
  { value: 10, label: 'X-Light', shortLabel: 'XS', tone: 'emerald' },
  { value: 20, label: 'Light', shortLabel: 'L', tone: 'sky' },
  { value: 35, label: 'Medium', shortLabel: 'M', tone: 'accent' },
  { value: 50, label: 'Heavy', shortLabel: 'H', tone: 'amber' },
  { value: 75, label: 'X-Heavy', shortLabel: 'XH', tone: 'coral' },
];

export const BARBELL_PLATE_SLOTS: ReadonlyArray<GearRackSlot> = [
  { value: 10, label: '10 lb', shortLabel: '10', tone: 'emerald' },
  { value: 15, label: '15 lb', shortLabel: '15', tone: 'sky' },
  { value: 25, label: '25 lb', shortLabel: '25', tone: 'accent' },
  { value: 35, label: '35 lb', shortLabel: '35', tone: 'amber' },
  { value: 45, label: '45 lb', shortLabel: '45', tone: 'coral' },
];

export const PLYO_HEIGHT_SLOTS: ReadonlyArray<GearRackSlot> = [
  { value: 12, label: '12"', shortLabel: '12"' },
  { value: 16, label: '16"', shortLabel: '16"' },
  { value: 20, label: '20"', shortLabel: '20"' },
  { value: 24, label: '24"', shortLabel: '24"' },
  { value: 30, label: '30"', shortLabel: '30"' },
];

export const GEAR_CATALOG: ReadonlyArray<GearCatalogItem> = [
  {
    item: 'dumbbell',
    label: 'Dumbbells',
    category: 'weights',
    rackKind: 'dumbbell',
    slotUnit: 'lb',
    rackSlots: lbSlots([5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 60]),
    defaultCount: 2,
    defaultEnabled: true,
    defaultWeightsLb: [10, 15, 20, 25, 35],
    styles: ['Adjustable', 'Hex pairs', 'PowerBlock', 'Bowflex'],
    defaultNote: 'Adjustable',
    weightPresets: [
      { label: '5–25 lb', weightsLb: [5, 10, 15, 20, 25] },
      { label: '10–35 lb', weightsLb: [10, 15, 20, 25, 35] },
      { label: '10–50 lb', weightsLb: [10, 15, 20, 25, 30, 35, 40, 45, 50] },
    ],
  },
  {
    item: 'kettlebell',
    label: 'Kettlebells',
    category: 'weights',
    rackKind: 'kettlebell',
    slotUnit: 'lb',
    rackSlots: lbSlots([15, 18, 25, 26, 35, 45, 53]),
    defaultCount: 1,
    defaultEnabled: true,
    defaultWeightsLb: [25, 35],
    styles: ['Cast iron', 'Competition', 'Adjustable'],
    defaultNote: 'Cast iron',
    weightPresets: [
      { label: '18 / 26 / 35', weightsLb: [18, 26, 35] },
      { label: '25 / 35 / 45', weightsLb: [25, 35, 45] },
    ],
  },
  {
    item: 'band',
    label: 'Resistance bands',
    category: 'bands',
    rackKind: 'band',
    slotUnit: 'tension',
    rackSlots: BAND_TENSION_SLOTS,
    defaultCount: 2,
    defaultEnabled: true,
    defaultWeightsLb: [20, 35],
    styles: ['Mini loops', 'Pull-up bands', 'Tube handles', 'Fabric loops'],
    defaultNote: 'Mini loops',
    weightPresets: [
      { label: 'Light + Med', weightsLb: [20, 35] },
      { label: 'Full 5-pack', weightsLb: [10, 20, 35, 50, 75] },
    ],
  },
  {
    item: 'bike_erg',
    label: 'Peloton Bike',
    category: 'cardio',
    rackKind: 'accessory',
    slotUnit: 'lb',
    rackSlots: [],
    defaultCount: 1,
    defaultEnabled: true,
    defaultWeightsLb: [],
    styles: ['Bike+', 'Original Bike'],
    defaultNote: 'Bike+',
  },
  {
    item: 'wall',
    label: 'Wall space',
    category: 'mobility',
    rackKind: 'accessory',
    slotUnit: 'lb',
    rackSlots: [],
    defaultCount: 1,
    defaultEnabled: true,
    defaultWeightsLb: [],
    styles: ['Open wall', 'Mirror wall'],
    defaultNote: 'Open wall',
  },
  {
    item: 'barbell',
    label: 'Barbell & plates',
    category: 'weights',
    rackKind: 'barbell',
    slotUnit: 'lb',
    rackSlots: BARBELL_PLATE_SLOTS,
    defaultCount: 1,
    defaultEnabled: false,
    defaultWeightsLb: [10, 25, 45],
    styles: ['45 lb Olympic', '35 lb Women’s', 'EZ curl', 'Trap bar'],
    defaultNote: '45 lb Olympic',
    weightPresets: [
      { label: 'Starter 10–45', weightsLb: [10, 25, 45] },
      { label: 'Full bumper set', weightsLb: [10, 15, 25, 35, 45] },
    ],
  },
  {
    item: 'med_ball',
    label: 'Medicine ball',
    category: 'weights',
    rackKind: 'med_ball',
    slotUnit: 'lb',
    rackSlots: lbSlots([8, 10, 12, 15, 20, 25, 30]),
    defaultCount: 1,
    defaultEnabled: false,
    defaultWeightsLb: [12, 20],
    styles: ['Slam ball', 'Wall ball', 'Rubber ball'],
    defaultNote: 'Slam ball',
  },
  {
    item: 'vest',
    label: 'Weighted vest',
    category: 'weights',
    rackKind: 'vest',
    slotUnit: 'lb',
    rackSlots: lbSlots([10, 15, 20, 30, 40]),
    defaultCount: 1,
    defaultEnabled: false,
    defaultWeightsLb: [20],
    styles: ['Plate vest', 'Ankle weights', 'Ruck pack'],
    defaultNote: 'Plate vest',
  },
  {
    item: 'bench',
    label: 'Weight bench',
    category: 'bands',
    rackKind: 'accessory',
    slotUnit: 'lb',
    rackSlots: [],
    defaultCount: 1,
    defaultEnabled: false,
    defaultWeightsLb: [],
    styles: ['Adjustable incline', 'Flat bench', 'Foldable'],
    defaultNote: 'Adjustable incline',
  },
  {
    item: 'pullup_bar',
    label: 'Pull-up bar',
    category: 'bands',
    rackKind: 'accessory',
    slotUnit: 'lb',
    rackSlots: [],
    defaultCount: 1,
    defaultEnabled: false,
    defaultWeightsLb: [],
    styles: ['Doorway', 'Wall-mounted', 'Power rack'],
    defaultNote: 'Doorway',
  },
  {
    item: 'suspension',
    label: 'TRX & rings',
    category: 'bands',
    rackKind: 'accessory',
    slotUnit: 'lb',
    rackSlots: [],
    defaultCount: 1,
    defaultEnabled: false,
    defaultWeightsLb: [],
    styles: ['TRX straps', 'Wood rings', 'Door anchor'],
    defaultNote: 'TRX straps',
  },
  {
    item: 'plyo_box',
    label: 'Plyo box',
    category: 'bands',
    rackKind: 'plyo_box',
    slotUnit: 'inch',
    rackSlots: PLYO_HEIGHT_SLOTS,
    defaultCount: 1,
    defaultEnabled: false,
    defaultWeightsLb: [16, 20, 24],
    styles: ['3-in-1 foam', 'Wood plyo', 'Aerobic step'],
    defaultNote: '3-in-1 foam',
  },
  {
    item: 'sliders',
    label: 'Ab wheel & sliders',
    category: 'bands',
    rackKind: 'accessory',
    slotUnit: 'lb',
    rackSlots: [],
    defaultCount: 1,
    defaultEnabled: false,
    defaultWeightsLb: [],
    styles: ['Ab wheel', 'Core sliders', 'Both'],
    defaultNote: 'Both',
  },
  {
    item: 'rower',
    label: 'Rowing machine',
    category: 'cardio',
    rackKind: 'accessory',
    slotUnit: 'lb',
    rackSlots: [],
    defaultCount: 1,
    defaultEnabled: false,
    defaultWeightsLb: [],
    styles: ['Concept2', 'WaterRower', 'Magnetic'],
    defaultNote: 'Concept2',
  },
  {
    item: 'treadmill',
    label: 'Treadmill',
    category: 'cardio',
    rackKind: 'accessory',
    slotUnit: 'lb',
    rackSlots: [],
    defaultCount: 1,
    defaultEnabled: false,
    defaultWeightsLb: [],
    styles: ['Peloton Tread', 'Folding tread', 'Walking pad'],
    defaultNote: 'Peloton Tread',
  },
  {
    item: 'jump_rope',
    label: 'Jump rope',
    category: 'cardio',
    rackKind: 'accessory',
    slotUnit: 'lb',
    rackSlots: [],
    defaultCount: 1,
    defaultEnabled: false,
    defaultWeightsLb: [],
    styles: ['Speed rope', 'Weighted', 'Cordless'],
    defaultNote: 'Speed rope',
  },
  {
    item: 'foam_roller',
    label: 'Foam roller & mat',
    category: 'mobility',
    rackKind: 'accessory',
    slotUnit: 'lb',
    rackSlots: [],
    defaultCount: 1,
    defaultEnabled: false,
    defaultWeightsLb: [],
    styles: ['Mat + roller', 'Yoga mat', 'High-density roller', 'Lacrosse ball'],
    defaultNote: 'Mat + roller',
  },
];

export const WEIGHT_INCREMENT_OPTIONS: ReadonlyArray<number> = [
  5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 60,
];

export const SESSION_MINUTE_PRESETS: ReadonlyArray<number> = [15, 25, 30, 40, 45];
export const DAILY_STEPS_PRESETS: ReadonlyArray<number> = [6000, 8000, 10_000, 12_000, 15_000];
export const DAILY_KCAL_PRESETS: ReadonlyArray<number> = [300, 450, 600, 800];

export const WEEKDAY_ORDER: ReadonlyArray<{ readonly day: number; readonly short: string }> = [
  { day: 1, short: 'Mon' },
  { day: 2, short: 'Tue' },
  { day: 3, short: 'Wed' },
  { day: 4, short: 'Thu' },
  { day: 5, short: 'Fri' },
  { day: 6, short: 'Sat' },
  { day: 0, short: 'Sun' },
];

export function supportsWeights(item: string, currentWeights: ReadonlyArray<number>): boolean {
  const entry = GEAR_CATALOG.find((g) => g.item === item);
  if (entry !== undefined) {
    return entry.rackSlots.length > 0;
  }
  return currentWeights.length > 0;
}

export function formatGearSlotsSummary(gear: GearDisplayEntry): string {
  if (gear.weightsLb.length === 0) {
    if (gear.slotUnit === 'tension') {
      return 'No bands racked';
    }
    if (gear.slotUnit === 'inch') {
      return 'No heights set';
    }
    return 'No weights set';
  }
  const sorted = [...gear.weightsLb].toSorted((a, b) => a - b);
  if (gear.slotUnit === 'tension') {
    const labels = sorted.map((val) => {
      const slot = gear.rackSlots.find((s) => s.value === val);
      return slot ? slot.label : `${val} lb`;
    });
    return labels.length <= 3 ? labels.join(', ') : `${labels.length} tensions`;
  }
  if (gear.slotUnit === 'inch') {
    return sorted.map((v) => `${v}"`).join(' · ');
  }
  if (sorted.length <= 3) {
    return `${sorted.join(', ')} lb`;
  }
  const first = sorted[0] ?? 0;
  const last = sorted.at(-1) ?? first;
  return `${first}–${last} lb (${sorted.length})`;
}

export function parseCustomWeightLb(raw: string): number | null {
  const cleaned = raw.trim().replaceAll(/[^0-9.]/gu, '');
  if (cleaned.length === 0) {
    return null;
  }
  const value = Number(cleaned);
  if (!Number.isFinite(value) || value <= 0 || value > 500) {
    return null;
  }
  return Math.round(value * 10) / 10;
}

export function parseWeightListInput(raw: string): ReadonlyArray<number> {
  const parts = raw.split(/[\s,]+/u);
  const unique = new Set<number>();
  for (const part of parts) {
    const parsed = parseCustomWeightLb(part);
    if (parsed !== null) {
      unique.add(parsed);
    }
  }
  return [...unique].toSorted((a, b) => a - b);
}

export function formatWeightRangeSummary(weightsLb: ReadonlyArray<number>): string {
  if (weightsLb.length === 0) {
    return 'No weights set';
  }
  const sorted = [...weightsLb].toSorted((a, b) => a - b);
  if (sorted.length <= 3) {
    return `${sorted.join(', ')} lb`;
  }
  const first = sorted[0] ?? 0;
  const last = sorted.at(-1) ?? first;
  return `${first}–${last} lb (${sorted.length})`;
}

export function parseGearStyleAndNote(
  rawNote: string,
  styleOptions: ReadonlyArray<string>,
): { readonly style: string; readonly detail: string } {
  const trimmed = rawNote.trim();
  const fallbackStyle = styleOptions[0] ?? 'Standard';
  if (trimmed.length === 0) {
    return { style: fallbackStyle, detail: '' };
  }
  const [firstPart = '', ...rest] = trimmed.split(' · ');
  const firstClean = firstPart.trim();
  const matched = styleOptions.find((opt) => opt.toLowerCase() === firstClean.toLowerCase());
  if (matched !== undefined) {
    return { style: matched, detail: rest.join(' · ').trim() };
  }
  const prefixMatch = styleOptions.find((opt) =>
    trimmed.toLowerCase().startsWith(opt.toLowerCase()),
  );
  if (prefixMatch !== undefined) {
    const remainder = trimmed
      .slice(prefixMatch.length)
      .replace(/^[\s·,-]+/u, '')
      .trim();
    return { style: prefixMatch, detail: remainder };
  }
  return { style: fallbackStyle, detail: trimmed };
}

export function formatGearNote(style: string, detail: string): string {
  const cleanStyle = style.trim();
  const cleanDetail = detail.trim();
  if (cleanStyle.length > 0 && cleanDetail.length > 0) {
    return `${cleanStyle} · ${cleanDetail}`;
  }
  return cleanStyle || cleanDetail;
}

export function nextGearStyle(currentStyle: string, styleOptions: ReadonlyArray<string>): string {
  if (styleOptions.length === 0) {
    return currentStyle;
  }
  const index = styleOptions.findIndex((opt) => opt.toLowerCase() === currentStyle.toLowerCase());
  const nextIndex = index === -1 ? 0 : (index + 1) % styleOptions.length;
  return styleOptions[nextIndex] ?? styleOptions[0] ?? currentStyle;
}

export function slugifyGearName(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/gu, '_')
    .replaceAll(/^_+|_+$/gu, '');
  return slug.slice(0, 48);
}

export type GearDisplayEntry = {
  readonly item: string;
  readonly label: string;
  readonly category: GearCategory;
  readonly rackKind: GearRackKind;
  readonly slotUnit: 'lb' | 'tension' | 'inch';
  readonly rackSlots: ReadonlyArray<GearRackSlot>;
  readonly count: number;
  readonly defaultCount: number;
  readonly weightsLb: ReadonlyArray<number>;
  readonly style: string;
  readonly styleOptions: ReadonlyArray<string>;
  readonly detailNote: string;
  readonly note: string;
  readonly weightPresets: ReadonlyArray<GearWeightPreset>;
  readonly isCustom: boolean;
};

export type StreakTier = {
  readonly name: string;
  readonly nextName: string | null;
  readonly nextAt: number | null;
  readonly remaining: number;
};

const TIER_THRESHOLDS: ReadonlyArray<{ readonly min: number; readonly name: string }> = [
  { min: 0, name: 'Spark' },
  { min: 3, name: 'Steady' },
  { min: 6, name: 'Locked In' },
  { min: 12, name: 'Ironclad' },
  { min: 24, name: 'Unstoppable' },
];

export function computeStreakTier(consecutive: number): StreakTier {
  let currentIndex = 0;
  for (let i = 0; i < TIER_THRESHOLDS.length; i += 1) {
    const tier = TIER_THRESHOLDS[i];
    if (tier && consecutive >= tier.min) {
      currentIndex = i;
    }
  }
  const current = TIER_THRESHOLDS[currentIndex] ?? { min: 0, name: 'Spark' };
  const next = TIER_THRESHOLDS[currentIndex + 1];
  return {
    name: current.name,
    nextName: next ? next.name : null,
    nextAt: next ? next.min : null,
    remaining: next ? Math.max(0, next.min - consecutive) : 0,
  };
}

export type WeeklyRhythmDay = {
  readonly day: number;
  readonly short: string;
  readonly dateKey: string;
  readonly isScheduled: boolean;
  readonly isCompleted: boolean;
  readonly isToday: boolean;
};

export type StreakMilestone = {
  readonly id: string;
  readonly title: string;
  readonly detail: string;
  readonly earned: boolean;
  readonly progressLabel: string;
};

export function buildStreakMilestones(input: {
  readonly consecutive: number;
  readonly totalCompleted: number;
  readonly tokens: number;
  readonly healthAuthorized: boolean;
  readonly activeGearCount: number;
}): ReadonlyArray<StreakMilestone> {
  return [
    {
      id: 'first-rep',
      title: 'First Rep',
      detail: 'Complete your first logged workout',
      earned: input.totalCompleted >= 1,
      progressLabel: `${Math.min(1, input.totalCompleted)}/1`,
    },
    {
      id: 'hat-trick',
      title: 'Hat Trick',
      detail: 'Hit a 3-workout streak and bank a short session',
      earned: input.consecutive >= 3 || input.tokens >= 1,
      progressLabel: `${Math.min(3, input.consecutive)}/3`,
    },
    {
      id: 'locked-in',
      title: 'Locked In',
      detail: 'String together 6 consecutive scheduled days',
      earned: input.consecutive >= 6,
      progressLabel: `${Math.min(6, input.consecutive)}/6`,
    },
    {
      id: 'double-digits',
      title: 'Double Digits',
      detail: 'Log 10 total workouts across phone and Peloton',
      earned: input.totalCompleted >= 10,
      progressLabel: `${Math.min(10, input.totalCompleted)}/10`,
    },
    {
      id: 'health-linked',
      title: 'Health Synced',
      detail: 'Connect Apple Health for recovery and activity',
      earned: input.healthAuthorized,
      progressLabel: input.healthAuthorized ? 'Linked' : 'Off',
    },
    {
      id: 'home-gym',
      title: 'Home Gym',
      detail: 'Configure 4 or more household gear items',
      earned: input.activeGearCount >= 4,
      progressLabel: `${Math.min(4, input.activeGearCount)}/4`,
    },
  ];
}

export const QUICK_ADJUSTMENTS: ReadonlyArray<{
  readonly label: string;
  readonly prompt: string;
}> = [
  { label: 'Sore calf', prompt: 'My calf is sore' },
  { label: 'Low energy 15m', prompt: 'Low energy 15 min' },
  { label: 'No jumping', prompt: 'No jumping' },
  { label: 'Dumbbells only', prompt: 'Only dumbbells' },
];

export const DEFAULT_HOUSEHOLD_EQUIPMENT: HouseholdEquipment = Object.fromEntries(
  GEAR_CATALOG.filter((entry) => entry.defaultEnabled).map((entry) => [
    entry.item,
    {
      count: entry.defaultCount,
      ...(entry.defaultWeightsLb.length > 0 ? { weightsLb: [...entry.defaultWeightsLb] } : {}),
      note: entry.defaultNote,
    },
  ]),
);

const StoredPlanEnvelopeSchema = Schema.Struct({
  plan: WorkoutTypes.SessionPlanSchema,
  steps: Schema.Array(WorkoutTypes.PlaybackStepSchema),
});

export type StoredPlanEnvelope = typeof StoredPlanEnvelopeSchema.Type;

const decodeEnvelopeSync = Schema.decodeUnknownOption(StoredPlanEnvelopeSchema);
const decodePlanOnlySync = Schema.decodeUnknownOption(WorkoutTypes.SessionPlanSchema);

export function encodePlanEnvelope(plan: SessionPlan, steps: ReadonlyArray<PlaybackStep>): string {
  return JSON.stringify({ plan, steps });
}

export function decodePlanEnvelope(planJson: string): StoredPlanEnvelope | null {
  try {
    const parsed: unknown = JSON.parse(planJson);
    const full = decodeEnvelopeSync(parsed);
    if (Option.isSome(full)) {
      return full.value;
    }
    const planOnly = decodePlanOnlySync(parsed);
    if (Option.isSome(planOnly)) {
      return { plan: planOnly.value, steps: [] };
    }
    return null;
  } catch {
    return null;
  }
}

export function parseWeightsJson(weightsJson: string): ReadonlyArray<number> {
  try {
    const parsed: unknown = JSON.parse(weightsJson);
    if (!globalThis.Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter((value): value is number => typeof value === 'number' && value > 0);
  } catch {
    return [];
  }
}

export function equipmentFromRecords(
  records: ReadonlyArray<HouseholdEquipmentRecord>,
): HouseholdEquipment {
  const map: globalThis.Record<string, { count: number; weightsLb?: number[]; note?: string }> = {};
  for (const [key, spec] of Object.entries(DEFAULT_HOUSEHOLD_EQUIPMENT)) {
    map[key] = {
      count: spec.count,
      ...(spec.weightsLb ? { weightsLb: [...spec.weightsLb] } : {}),
      ...(spec.note ? { note: spec.note } : {}),
    };
  }
  for (const record of records) {
    const weights = parseWeightsJson(record.weightsJson);
    map[record.item] = {
      count: Math.max(0, record.count),
      weightsLb: [...weights],
      ...(record.note.trim().length > 0 ? { note: record.note.trim() } : {}),
    };
  }
  return map;
}

export function summarizeEquipment(records: ReadonlyArray<HouseholdEquipmentRecord>): string {
  const equipment = equipmentFromRecords(records);
  const active = GEAR_CATALOG.filter((entry) => (equipment[entry.item]?.count ?? 0) > 0).map(
    (entry) => entry.label,
  );
  return active.length > 0 ? active.join(' · ') : 'Bodyweight only';
}

const LOW_ENERGY_SHORTEN_RE =
  /\b(low\s+energy|tired|exhausted|wiped|beat|gentle|easy\s+day|recovery\s+day|take\s+it\s+easy|not\s+feeling\s+it|burned\s+out|burnt\s+out|shorten)\b/iu;

export function requestsLowEnergyShorten(constraintText: string): boolean {
  return LOW_ENERGY_SHORTEN_RE.test(constraintText.trim());
}

export function parseActorUserId(actorKey: string): string {
  if (!actorKey) {
    return 'local-athlete';
  }
  try {
    const parsed: unknown = JSON.parse(actorKey);
    if (globalThis.Array.isArray(parsed) && typeof parsed[1] === 'string' && parsed[1].length > 0) {
      return parsed[1];
    }
  } catch {
    // Fall back to local actor ID when no authenticated actor is present.
  }
  return 'local-athlete';
}

export function dateKeyFromMillis(ms: number): string {
  const d = new Date(ms);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function weekdayFromDateKey(dateKey: string): number {
  const parts = dateKey.split('-').map(Number);
  const year = parts[0] ?? 2026;
  const month = parts[1] ?? 1;
  const day = parts[2] ?? 1;
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function parseScheduledWeekdays(json: string | undefined): ReadonlyArray<number> {
  try {
    const parsed: unknown = JSON.parse(json ?? StreakMath.DEFAULT_SCHEDULED_WEEKDAYS_JSON);
    if (!globalThis.Array.isArray(parsed)) {
      return [1, 3, 5];
    }
    const nums = parsed.filter(
      (n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 6,
    );
    return nums.length > 0 ? nums : [1, 3, 5];
  } catch {
    return [1, 3, 5];
  }
}

export function isScheduledDate(
  dateKey: string,
  streak: StreakLedgerRecord | null | undefined,
): boolean {
  const weekday = weekdayFromDateKey(dateKey);
  return parseScheduledWeekdays(streak?.scheduledWeekdaysJson).includes(weekday);
}

export function streakProgress(streak: StreakLedgerRecord | null | undefined) {
  const consecutive = streak?.consecutiveScheduledCount ?? 0;
  const tokens = streak?.earnedShortenTokens ?? 0;
  const totalCompleted = streak?.totalCompleted ?? 0;
  const towardNext = consecutive % StreakMath.WORKOUTS_PER_TOKEN;
  return {
    consecutive,
    tokens,
    maxTokens: StreakMath.MAX_EARNED_SHORTEN_TOKENS,
    towardNext,
    perToken: StreakMath.WORKOUTS_PER_TOKEN,
    totalCompleted,
    scheduledWeekdays: parseScheduledWeekdays(streak?.scheduledWeekdaysJson),
  };
}

export function formatDurationSeconds(totalSeconds: number): string {
  const clamped = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const PHASE_LABELS: Readonly<globalThis.Record<BlockKind, string>> = {
  warm_up: 'Warmup',
  flow: 'Mobility flow',
  circuit: 'Circuit',
  strength_sets: 'Strength',
  conditioning: 'Conditioning',
  hold_sequence: 'Holds',
  cool_down: 'Cooldown',
  ride: 'Peloton ride',
};

export function formatPhaseLabel(kind: BlockKind): string {
  return PHASE_LABELS[kind];
}

const ARCHETYPE_LABELS: Readonly<globalThis.Record<WorkoutArchetype, string>> = {
  lower_strength: 'Lower body strength',
  upper_push_pull: 'Upper push & pull',
  flow_mobility: 'Flow & mobility',
  posterior_conditioning: 'Posterior & conditioning',
  peloton_ride: 'Peloton ride',
};

export function formatArchetypeLabel(archetype: WorkoutArchetype): string {
  return ARCHETYPE_LABELS[archetype];
}

export function formatStepTarget(step: PlaybackStep): string {
  if (step.rideTarget) {
    const [cadLo, cadHi] = step.rideTarget.cadenceRpm;
    const [resLo, resHi] = step.rideTarget.resistance;
    return `${cadLo}–${cadHi} RPM · Res ${resLo}–${resHi} · ${step.rideTarget.position}`;
  }
  if (step.stepKind === 'rest') {
    return `${Math.round(step.plannedSeconds)}s rest`;
  }
  const parts: string[] = [];
  if (step.targetReps === undefined) {
    parts.push(`${Math.round(step.plannedSeconds)}s`);
  } else {
    parts.push(`${step.targetReps} reps`);
  }
  if (step.side === 'left') {
    parts.push('Left side');
  } else if (step.side === 'right') {
    parts.push('Right side');
  } else if (step.side === 'alternating') {
    parts.push('Alternating');
  }
  if (step.set !== undefined && step.totalSets !== undefined) {
    parts.push(`Set ${step.set}/${step.totalSets}`);
  } else if (step.round !== undefined && step.totalRounds !== undefined) {
    parts.push(`Round ${step.round}/${step.totalRounds}`);
  }
  return parts.join(' · ');
}

export function selectTodayWorkout(
  queuedWorkouts: ReadonlyArray<QueuedWorkout>,
  todayDate: string,
): QueuedWorkout | null {
  const exact = queuedWorkouts.find((item) => item.date === todayDate);
  if (exact) {
    return exact;
  }
  return queuedWorkouts.find((item) => item.status !== 'completed') ?? queuedWorkouts[0] ?? null;
}

export function parseConstraintsList(json: string): ReadonlyArray<string> {
  try {
    const parsed: unknown = JSON.parse(json);
    if (!globalThis.Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter((item): item is string => typeof item === 'string' && item.length > 0);
  } catch {
    return [];
  }
}

export type ExerciseBlockGroup = {
  readonly blockId: string;
  readonly blockTitle: string;
  readonly blockKind: BlockKind;
  readonly steps: ReadonlyArray<PlaybackStep>;
};

export function groupStepsByBlock(
  steps: ReadonlyArray<PlaybackStep>,
): ReadonlyArray<ExerciseBlockGroup> {
  const groups: {
    blockId: string;
    blockTitle: string;
    blockKind: BlockKind;
    steps: PlaybackStep[];
  }[] = [];
  for (const step of steps) {
    const last = groups.at(-1);
    if (last && last.blockId === step.blockId) {
      last.steps.push(step);
    } else {
      groups.push({
        blockId: step.blockId,
        blockTitle: step.blockTitle,
        blockKind: step.blockKind,
        steps: [step],
      });
    }
  }
  return groups;
}

export function buildGearDisplayList(
  records: ReadonlyArray<HouseholdEquipmentRecord>,
): ReadonlyArray<GearDisplayEntry> {
  const equipmentMap = equipmentFromRecords(records);
  const catalogItems = new Set(GEAR_CATALOG.map((g) => g.item));
  const base: GearDisplayEntry[] = GEAR_CATALOG.map((gear) => {
    const spec = equipmentMap[gear.item];
    const rawNote = spec?.note ?? gear.defaultNote;
    const parsed = parseGearStyleAndNote(rawNote, gear.styles);
    return {
      item: gear.item,
      label: gear.label,
      category: gear.category,
      rackKind: gear.rackKind,
      slotUnit: gear.slotUnit,
      rackSlots: gear.rackSlots,
      count: spec?.count ?? 0,
      defaultCount: gear.defaultCount,
      weightsLb: spec?.weightsLb ?? gear.defaultWeightsLb,
      style: parsed.style,
      styleOptions: gear.styles,
      detailNote: parsed.detail,
      note: formatGearNote(parsed.style, parsed.detail),
      weightPresets: gear.weightPresets ?? [],
      isCustom: false,
    };
  });
  for (const record of records) {
    if (catalogItems.has(record.item)) {
      continue;
    }
    const label = record.item
      .split('_')
      .filter((p) => p.length > 0)
      .map((p) => `${p.slice(0, 1).toUpperCase()}${p.slice(1)}`)
      .join(' ');
    const parsed = parseGearStyleAndNote(record.note, CUSTOM_GEAR_STYLES);
    const weights = parseWeightsJson(record.weightsJson);
    base.push({
      item: record.item,
      label: label || record.item,
      category: weights.length > 0 ? 'weights' : 'bands',
      rackKind: weights.length > 0 ? 'dumbbell' : 'accessory',
      slotUnit: 'lb',
      rackSlots: weights.length > 0 ? lbSlots([5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 60]) : [],
      count: Math.max(0, record.count),
      defaultCount: 1,
      weightsLb: weights,
      style: parsed.style,
      styleOptions: CUSTOM_GEAR_STYLES,
      detailNote: parsed.detail,
      note: formatGearNote(parsed.style, parsed.detail),
      weightPresets: [],
      isCustom: true,
    });
  }
  return base;
}

export function buildWeeklyRhythm(
  todayDate: string,
  scheduledWeekdays: ReadonlyArray<number>,
  completedDatesJson: string | undefined,
): ReadonlyArray<WeeklyRhythmDay> {
  const completedSet = new Set(StreakMath.parseCompletedDates(completedDatesJson ?? '[]'));
  const parts = (todayDate || '2026-04-15').split('-').map(Number);
  const year = parts[0] || 2026;
  const month = parts[1] || 1;
  const dayNum = parts[2] || 1;
  const anchorMs = Date.UTC(year, month - 1, dayNum);
  const anchorDay = new Date(anchorMs).getUTCDay();
  const mondayOffset = anchorDay === 0 ? -6 : 1 - anchorDay;
  const mondayMs = anchorMs + mondayOffset * 86_400_000;

  return WEEKDAY_ORDER.map((entry, idx) => {
    const dateKey = dateKeyFromMillis(mondayMs + idx * 86_400_000);
    return {
      day: entry.day,
      short: entry.short,
      dateKey,
      isScheduled: scheduledWeekdays.includes(entry.day),
      isCompleted: completedSet.has(dateKey),
      isToday: dateKey === todayDate,
    };
  });
}

function hasStepVisual(step: PlaybackStep): boolean {
  return step.rideTarget !== undefined || Boolean(step.motionId);
}

export function adjacentPreviewSteps(
  steps: ReadonlyArray<PlaybackStep>,
  index: number,
): ReadonlyArray<PlaybackStep> {
  if (steps.length <= 1) {
    return [];
  }
  const candidates = [
    (index + 1) % steps.length,
    (index + 2) % steps.length,
    (index - 1 + steps.length) % steps.length,
  ];
  const seen = new Set<number>([index]);
  const out: PlaybackStep[] = [];
  for (const idx of candidates) {
    if (seen.has(idx)) {
      continue;
    }
    seen.add(idx);
    const step = steps[idx];
    if (step && hasStepVisual(step)) {
      out.push(step);
    }
  }
  return out;
}

export function upcomingPlayerSteps(
  steps: ReadonlyArray<PlaybackStep>,
  currentIndex: number,
): ReadonlyArray<PlaybackStep> {
  const out: PlaybackStep[] = [];
  for (let i = currentIndex + 1; i < steps.length && out.length < 2; i += 1) {
    const step = steps[i];
    if (step && hasStepVisual(step)) {
      out.push(step);
    }
  }
  return out;
}
