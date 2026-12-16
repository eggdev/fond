export type DeliveryStage = {
  readonly title: string;
  readonly detail: string;
  readonly label: string;
  readonly eta: string;
  readonly window: string;
  readonly checked: string;
};

/** What the header says at each of the five steps. */
export const DELIVERY_STAGES: ReadonlyArray<DeliveryStage> = [
  {
    title: 'Order placed',
    detail: 'Waiting at the Lindengrove warehouse',
    label: 'Arriving by',
    eta: '4:30 pm',
    window: 'Thursday, 2:00 to 6:00 pm',
    checked: '9:12 am',
  },
  {
    title: 'Packed and labelled',
    detail: 'On the loading bay in Wakefield',
    label: 'Arriving by',
    eta: '3:50 pm',
    window: 'Thursday, 2:00 to 5:00 pm',
    checked: '4:47 pm',
  },
  {
    title: 'Out for delivery',
    detail: 'On the van, 14 stops away',
    label: 'Arriving by',
    eta: '2:40 pm',
    window: 'Today, 2:15 to 3:15 pm',
    checked: '8:05 am',
  },
  {
    title: 'Arriving soon',
    detail: 'Two streets away on Church Lane',
    label: 'Arriving by',
    eta: '2:22 pm',
    window: 'Today, 2:15 to 2:30 pm',
    checked: '2:09 pm',
  },
  {
    title: 'Delivered',
    detail: 'Signed for at the front desk by R. Ashby',
    label: 'Arrived at',
    eta: '2:18 pm',
    window: 'Today',
    checked: '2:18 pm',
  },
];

export const DELIVERY_STEPS = [
  'Ordered',
  'Packed',
  'Out for delivery',
  'Arriving',
  'Delivered',
] as const;

/** The order's history, oldest first: the first `stage + 1` entries show, newest on top. */
export const DELIVERY_UPDATES: ReadonlyArray<{ readonly text: string; readonly when: string }> = [
  { text: 'Lindengrove confirmed the order and took payment', when: 'Tue 9:12 am' },
  { text: 'Packed in two boxes and handed to Swiftway Couriers', when: 'Wed 4:47 pm' },
  { text: 'Loaded onto van 7 at the Whitby depot', when: 'Thu 8:05 am' },
  { text: 'The driver is two stops away', when: 'Thu 2:09 pm' },
  { text: 'Delivered to the front desk and signed for', when: 'Thu 2:18 pm' },
];

export type SupplyKind = 'gloves' | 'thermometer' | 'bandage';

export const DELIVERY_ITEMS: ReadonlyArray<{
  readonly name: string;
  readonly note: string;
  readonly kind: SupplyKind;
}> = [
  { name: 'Nitrile exam gloves', note: 'Medium, 4 boxes of 100', kind: 'gloves' },
  { name: 'Ear thermometer', note: '1 unit with 40 covers', kind: 'thermometer' },
  { name: 'Crepe bandage rolls', note: '7.5 cm, pack of 12', kind: 'bandage' },
];

export const DELIVERY_NOTES = [
  'Leave with the front desk',
  'Use the side door on Church Lane',
  'Call when outside',
] as const;

export const LAST_DELIVERY_STAGE = DELIVERY_STAGES.length - 1;

export const DELIVERY_GREEN = '#58b779';
export const DELIVERY_GREEN_BORDER = '#6ba97f';

export type SupplyPalette = {
  readonly base: string;
  readonly paler: string;
  readonly tile: string;
  readonly floor: string;
  readonly outline: string;
};

export const SUPPLY_PALETTES: Readonly<globalThis.Record<SupplyKind, SupplyPalette>> = {
  gloves: {
    base: '#5c9cf5',
    paler: '#a6c9fa',
    tile: '#edf4fc',
    floor: 'rgba(0, 0, 0, 0.08)',
    outline: 'rgba(52, 58, 72, 0.35)',
  },
  thermometer: {
    base: '#e47a4c',
    paler: '#f2b59a',
    tile: '#fbf0eb',
    floor: 'rgba(0, 0, 0, 0.08)',
    outline: 'rgba(52, 58, 72, 0.35)',
  },
  bandage: {
    base: '#d8be8a',
    paler: '#ece0c7',
    tile: '#f8f5ee',
    floor: 'rgba(0, 0, 0, 0.08)',
    outline: 'rgba(52, 58, 72, 0.35)',
  },
};
