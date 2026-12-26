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

type GearSlotTone = 'accent' | 'emerald' | 'sky' | 'amber' | 'coral';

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

export function lbSlots(values: ReadonlyArray<number>): ReadonlyArray<GearRackSlot> {
  return values.map((value) => ({
    value,
    label: `${value} lb`,
    shortLabel: `${value}`,
  }));
}

const BAND_TENSION_SLOTS: ReadonlyArray<GearRackSlot> = [
  { value: 10, label: 'X-Light', shortLabel: 'XS', tone: 'emerald' },
  { value: 20, label: 'Light', shortLabel: 'L', tone: 'sky' },
  { value: 35, label: 'Medium', shortLabel: 'M', tone: 'accent' },
  { value: 50, label: 'Heavy', shortLabel: 'H', tone: 'amber' },
  { value: 75, label: 'X-Heavy', shortLabel: 'XH', tone: 'coral' },
];

const BARBELL_PLATE_SLOTS: ReadonlyArray<GearRackSlot> = [
  { value: 10, label: '10 lb', shortLabel: '10', tone: 'emerald' },
  { value: 15, label: '15 lb', shortLabel: '15', tone: 'sky' },
  { value: 25, label: '25 lb', shortLabel: '25', tone: 'accent' },
  { value: 35, label: '35 lb', shortLabel: '35', tone: 'amber' },
  { value: 45, label: '45 lb', shortLabel: '45', tone: 'coral' },
];

const PLYO_HEIGHT_SLOTS: ReadonlyArray<GearRackSlot> = [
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
    item: 'pilates_board',
    label: 'Pilates reformer board',
    category: 'bands',
    rackKind: 'accessory',
    slotUnit: 'lb',
    rackSlots: [],
    defaultCount: 1,
    defaultEnabled: true,
    defaultWeightsLb: [],
    styles: ['Reformer board', 'Sliding carriage + bands', 'Board + push-up handles'],
    defaultNote: 'Reformer board',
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
